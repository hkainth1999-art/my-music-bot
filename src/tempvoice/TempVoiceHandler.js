import {
    ChannelType,
    PermissionFlagsBits,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ActionRowBuilder,
    UserSelectMenuBuilder,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
} from 'discord.js';
import { Emoji, Colors, safeEmoji } from '../utils/constants.js';
import { v2Reply, v2ReplyCtx } from '../utils/v2Reply.js';
import { buildTempVoiceControlPanelPayload } from '../ui/TempVoicePanel.js';
import Logger from '../utils/logger.js';

const _creatingUsers = new Set();

class TempVoiceHandler {
    /**
     * Handle voiceStateUpdate events for Join to Create
     * @param {import('discord.js').VoiceState} oldState
     * @param {import('discord.js').VoiceState} newState
     * @param {import('../client/LyricFlowClient.js').default} client
     */
    static async handleVoiceStateUpdate(oldState, newState, client) {
        const guildId = oldState.guild?.id || newState.guild?.id;
        if (!guildId) return;

        const config = client.tempVoice?.getConfig(guildId);

        // ─── 1. User Joined Trigger Voice Channel ───────────────────────
        if (config && config.channel_id && newState.channelId === config.channel_id && oldState.channelId !== config.channel_id) {
            await this._handleJoinTrigger(newState, config, client);
        }

        // ─── 2. User Left Temporary Voice Channel ───────────────────────
        if (oldState.channelId && oldState.channelId !== newState.channelId) {
            await this._handleLeaveTempChannel(oldState, config, client);
        }
    }

    /**
     * Create temporary channel and move member into it
     */
    static async _handleJoinTrigger(state, config, client) {
        const member = state.member;
        const guild = state.guild;

        if (!member || member.user.bot) return;

        const lockKey = `${guild.id}:${member.id}`;
        if (_creatingUsers.has(lockKey)) return;
        _creatingUsers.add(lockKey);

        try {
            const me = guild.members.me;
            if (!me?.permissions?.has([PermissionFlagsBits.ManageChannels, PermissionFlagsBits.MoveMembers])) {
                Logger.warn(`Missing ManageChannels/MoveMembers permissions for JTC in guild ${guild.id}`);
                return;
            }

            const rawFormat = config.name_format || "{user}'s Channel";
            const displayName = member.displayName || member.user.username;
            const channelName = (rawFormat.replaceAll('{user}', displayName).trim() || `${displayName}'s Channel`).slice(0, 100);

            const categoryId = config.category_id || state.channel?.parentId || null;
            const defaultLimit = config.default_limit || 0;

            // Create voice channel with permission overwrites
            const newChannel = await guild.channels.create({
                name: channelName,
                type: ChannelType.GuildVoice,
                parent: categoryId || undefined,
                userLimit: defaultLimit,
                permissionOverwrites: [
                    {
                        id: guild.id, // @everyone
                        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak],
                    },
                    {
                        id: member.id, // Channel Owner
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.Connect,
                            PermissionFlagsBits.Speak,
                            PermissionFlagsBits.ManageChannels,
                            PermissionFlagsBits.MoveMembers,
                            PermissionFlagsBits.MuteMembers,
                            PermissionFlagsBits.DeafenMembers,
                        ],
                    },
                    {
                        id: client.user.id, // Bot itself
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.Connect,
                            PermissionFlagsBits.Speak,
                            PermissionFlagsBits.ManageChannels,
                            PermissionFlagsBits.ManageRoles,
                            PermissionFlagsBits.MoveMembers,
                        ],
                    },
                ],
                reason: `Join to Create: Temp voice created for ${member.user.tag}`,
            });

            // Register before moving so rapid disconnect still finds channel in cache
            await client.tempVoice.registerChannel({
                channel_id: newChannel.id,
                guild_id: guild.id,
                owner_id: member.id,
                original_name: channelName,
                default_limit: defaultLimit,
            });

            // Move member to new channel; if failed/left, clean up immediately
            let moved = false;
            try {
                await state.setChannel(newChannel);
                moved = true;
            } catch (err) {
                Logger.warn(`Failed to move ${member.user.tag} to new temp VC: ${err.message}`);
            }

            if (!moved || !guild.voiceStates.cache.get(member.id)?.channelId) {
                await newChannel.delete('User left before entering new Temp VC').catch(() => {});
                await client.tempVoice.unregisterChannel(newChannel.id);
                return;
            }

            Logger.info(`Created temp voice channel ${newChannel.name} (${newChannel.id}) for ${member.user.tag}`);
        } catch (err) {
            Logger.error(`Error in JTC channel creation for ${member?.user?.tag}`, err);
        } finally {
            _creatingUsers.delete(lockKey);
        }
    }

    /**
     * Auto delete temporary voice channel if empty
     */
    static async _handleLeaveTempChannel(oldState, config, client) {
        const oldChannel = oldState.channel;
        const guild = oldState.guild;
        const oldChannelId = oldState.channelId;
        if (!oldChannelId || !guild) return;

        const channelData = client.tempVoice?.getChannel(oldChannelId);
        if (!channelData) return;

        // Use voiceStates.cache to avoid GuildMemberManager cache eviction drops
        const remainingHumans = guild.voiceStates.cache.filter(
            (vs) => vs.channelId === oldChannelId && !vs.member?.user?.bot
        ).size;

        if (remainingHumans === 0) {
            const shouldDelete = config?.feature_delete_empty !== 0;

            if (shouldDelete) {
                try {
                    if (oldChannel) {
                        await oldChannel.delete('Temp Voice Channel empty — auto deleted');
                    }
                    Logger.info(`Auto-deleted empty temp voice channel ${oldChannelId}`);
                } catch (err) {
                    Logger.warn(`Failed to auto-delete temp VC ${oldChannelId}: ${err.message}`);
                } finally {
                    await client.tempVoice.unregisterChannel(oldChannelId);
                }
            }
        }
    }

    /**
     * Verify if interaction user is channel owner or server admin
     */
    static isAuthorized(member, channelData) {
        if (!member || !channelData) return false;
        if (member.id === channelData.owner_id) return true;
        if (member.permissions.has(PermissionFlagsBits.Administrator) || member.permissions.has(PermissionFlagsBits.ManageChannels)) return true;
        return false;
    }

    /**
     * Process control panel button actions
     */
    static async handleButtonAction(interaction, client) {
        const customId = interaction.customId;
        const action = customId.replace('jtc_btn_', '');
        const member = interaction.member;
        const voiceChannel = member?.voice?.channel;

        if (!voiceChannel) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} You must be connected to your temporary voice channel to use the control panel.`, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            }).catch(() => {});
        }

        const channelData = client.tempVoice.getChannel(voiceChannel.id);
        if (!channelData) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} This channel is not registered as a temporary voice channel.`, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            }).catch(() => {});
        }

        // Special case: Claim button does not require user to be current owner
        if (action === 'claim') {
            return this.handleClaim(interaction, voiceChannel, channelData, client);
        }

        // Check ownership/permissions for other actions
        if (!this.isAuthorized(member, channelData)) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} Only the channel owner (<@${channelData.owner_id}>) or server managers can modify channel settings.`, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            }).catch(() => {});
        }

        switch (action) {
            case 'name': {
                const modal = new ModalBuilder()
                    .setCustomId('jtc_modal_name')
                    .setTitle('Rename Temporary Channel');
                const input = new TextInputBuilder()
                    .setCustomId('channel_name_input')
                    .setLabel('New Channel Name')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder(voiceChannel.name)
                    .setMaxLength(100)
                    .setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                return interaction.showModal(modal);
            }

            case 'limit': {
                const modal = new ModalBuilder()
                    .setCustomId('jtc_modal_limit')
                    .setTitle('Set Channel User Limit');
                const input = new TextInputBuilder()
                    .setCustomId('user_limit_input')
                    .setLabel('User Limit (0 = Unlimited, Max = 99)')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('0')
                    .setMaxLength(2)
                    .setRequired(true);
                modal.addComponents(new ActionRowBuilder().addComponents(input));
                return interaction.showModal(modal);
            }

            case 'privacy': {
                const config = client.tempVoice.getConfig(interaction.guildId);
                const opts = [];
                if (config?.feature_locking !== 0) {
                    const lockOpt = new StringSelectMenuOptionBuilder()
                        .setLabel('Lock Channel')
                        .setValue('lock')
                        .setDescription('Prevent non-trusted users from connecting');
                    const lockEmo = safeEmoji(Emoji.JTC_LOCK || '🔒');
                    if (lockEmo) lockOpt.setEmoji(lockEmo);

                    const unlockOpt = new StringSelectMenuOptionBuilder()
                        .setLabel('Unlock Channel')
                        .setValue('unlock')
                        .setDescription('Allow all members to connect');
                    const unlockEmo = safeEmoji(Emoji.JTC_UNLOCK || '🔓');
                    if (unlockEmo) unlockOpt.setEmoji(unlockEmo);
                    opts.push(lockOpt, unlockOpt);
                }
                if (config?.feature_hiding !== 0) {
                    const hideOpt = new StringSelectMenuOptionBuilder()
                        .setLabel('Hide Channel')
                        .setValue('hide')
                        .setDescription('Hide voice channel from the channel list');
                    const hideEmo = safeEmoji(Emoji.JTC_HIDE || '👁️‍🗨️');
                    if (hideEmo) hideOpt.setEmoji(hideEmo);

                    const unhideOpt = new StringSelectMenuOptionBuilder()
                        .setLabel('Unhide Channel')
                        .setValue('unhide')
                        .setDescription('Make voice channel visible to all members');
                    const unhideEmo = safeEmoji(Emoji.JTC_UNHIDE || '👁️');
                    if (unhideEmo) unhideOpt.setEmoji(unhideEmo);
                    opts.push(hideOpt, unhideOpt);
                }
                if (opts.length === 0) {
                    return interaction.reply({
                        ...v2Reply(`${Emoji.CROSS} Channel locking and hiding are disabled in server JTC settings.`, Colors.ERROR),
                        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                    }).catch(() => {});
                }
                const container = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${Emoji.JTC_PRIVACY || '🔒'} **Channel Privacy Settings**\nSelect a privacy setting to apply to your temporary voice channel:`)
                );
                const privacyMenu = new StringSelectMenuBuilder()
                    .setCustomId('jtc_select_privacy')
                    .setPlaceholder('Select Privacy Setting...')
                    .addOptions(...opts);
                container.addActionRowComponents(new ActionRowBuilder().addComponents(privacyMenu));
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'waitingroom': {
                const config = client.tempVoice.getConfig(interaction.guildId);
                if (config?.feature_locking === 0) {
                    return interaction.reply({
                        ...v2Reply(`${Emoji.CROSS} Channel locking is currently disabled in server JTC settings.`, Colors.ERROR),
                        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                    }).catch(() => {});
                }
                const newWRState = !channelData.is_waiting_room;
                await voiceChannel.permissionOverwrites.edit(interaction.guild.id, {
                    Connect: newWRState ? false : null,
                    Speak: newWRState ? false : null,
                });

                await client.tempVoice.updateChannel(voiceChannel.id, { is_waiting_room: newWRState, is_locked: newWRState });

                await this._updateControlPanel(voiceChannel, client);
                return interaction.reply({
                    ...v2Reply(`${newWRState ? Emoji.JTC_WAITINGROOM || '⏳' : Emoji.CHECK || '✅'} Waiting Room Mode is now **${newWRState ? 'Enabled (Users cannot connect/speak until moved in)' : 'Disabled'}**!`),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'chat': {
                const currentPerm = voiceChannel.permissionsFor(interaction.guild.id)?.has(PermissionFlagsBits.SendMessages);
                await voiceChannel.permissionOverwrites.edit(interaction.guild.id, {
                    SendMessages: !currentPerm ? true : false,
                });
                return interaction.reply({
                    ...v2Reply(`${!currentPerm ? '💬' : '🔇'} Text chat in VC is now **${!currentPerm ? 'Enabled' : 'Disabled'}** for members!`),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'trust': {
                const container = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${Emoji.JTC_TRUST || '🛡️'} **Trust User**\nSelect a user to grant full access to join and speak in your locked channel:`)
                );
                const userMenu = new UserSelectMenuBuilder()
                    .setCustomId('jtc_select_trust')
                    .setPlaceholder('Select user to trust...')
                    .setMaxValues(1);
                container.addActionRowComponents(new ActionRowBuilder().addComponents(userMenu));
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'untrust': {
                const container = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${Emoji.JTC_UNTRUST || '🚫'} **Untrust User**\nSelect a user to remove trusted access from:`)
                );
                const userMenu = new UserSelectMenuBuilder()
                    .setCustomId('jtc_select_untrust')
                    .setPlaceholder('Select user to untrust...')
                    .setMaxValues(1);
                container.addActionRowComponents(new ActionRowBuilder().addComponents(userMenu));
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'invite': {
                const container = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${Emoji.JTC_INVITE || '✉️'} **Invite User to VC**\nSelect a user to invite to your temporary channel:`)
                );
                const userMenu = new UserSelectMenuBuilder()
                    .setCustomId('jtc_select_invite')
                    .setPlaceholder('Select user to invite...')
                    .setMaxValues(1);
                container.addActionRowComponents(new ActionRowBuilder().addComponents(userMenu));
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'kick': {
                const container = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${Emoji.JTC_KICK || '👢'} **Kick Member from VC**\nSelect a user to disconnect from your channel:`)
                );
                const userMenu = new UserSelectMenuBuilder()
                    .setCustomId('jtc_select_kick')
                    .setPlaceholder('Select member to kick...')
                    .setMaxValues(1);
                container.addActionRowComponents(new ActionRowBuilder().addComponents(userMenu));
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'region': {
                const container = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${Emoji.JTC_REGION || '🌐'} **Select Voice Region / Bitrate**\nChoose RTC region setting:`)
                );
                const regionOpts = [
                    { label: 'Automatic', value: 'null', emo: safeEmoji(Emoji.JTC_REGION || '🌐') },
                    { label: 'US East', value: 'us-east', emo: safeEmoji('🇺🇸') },
                    { label: 'US Central', value: 'us-central', emo: safeEmoji('🇺🇸') },
                    { label: 'Rotterdam / Europe', value: 'rotterdam', emo: safeEmoji('🇪🇺') },
                    { label: 'Singapore / Asia', value: 'singapore', emo: safeEmoji('🇸🇬') },
                    { label: 'India', value: 'india', emo: safeEmoji('🇮🇳') },
                ].map(item => {
                    const opt = new StringSelectMenuOptionBuilder().setLabel(item.label).setValue(item.value);
                    if (item.emo) opt.setEmoji(item.emo);
                    return opt;
                });
                const regionMenu = new StringSelectMenuBuilder()
                    .setCustomId('jtc_select_region')
                    .setPlaceholder('Select Voice Region...')
                    .addOptions(...regionOpts);
                container.addActionRowComponents(new ActionRowBuilder().addComponents(regionMenu));
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'block': {
                const container = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${Emoji.JTC_BLOCK || '⛔'} **Block User**\nSelect a user to block from viewing and joining your channel:`)
                );
                const userMenu = new UserSelectMenuBuilder()
                    .setCustomId('jtc_select_block')
                    .setPlaceholder('Select user to block...')
                    .setMaxValues(1);
                container.addActionRowComponents(new ActionRowBuilder().addComponents(userMenu));
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'unblock': {
                const container = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${Emoji.JTC_UNBLOCK || '✅'} **Unblock User**\nSelect a user to unblock:`)
                );
                const userMenu = new UserSelectMenuBuilder()
                    .setCustomId('jtc_select_unblock')
                    .setPlaceholder('Select user to unblock...')
                    .setMaxValues(1);
                container.addActionRowComponents(new ActionRowBuilder().addComponents(userMenu));
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'transfer': {
                const config = client.tempVoice.getConfig(interaction.guildId);
                if (config?.feature_transfer === 0) {
                    return interaction.reply({
                        ...v2Reply(`${Emoji.CROSS} Channel ownership transfer is disabled in server JTC settings.`, Colors.ERROR),
                        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                    }).catch(() => {});
                }
                const container = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${Emoji.JTC_TRANSFER || '🔄'} **Transfer Channel Ownership**\nSelect a member to transfer ownership of this temporary voice channel to:`)
                );
                const userMenu = new UserSelectMenuBuilder()
                    .setCustomId('jtc_select_transfer')
                    .setPlaceholder('Select new owner...')
                    .setMaxValues(1);
                container.addActionRowComponents(new ActionRowBuilder().addComponents(userMenu));
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            case 'delete': {
                try {
                    await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
                    const deletedFromOwnChat = interaction.channelId === voiceChannel.id;
                    if (deletedFromOwnChat) {
                        await interaction.editReply(v2Reply(`${Emoji.CHECK || '✅'} Deleting temporary voice channel...`, Colors.SUCCESS)).catch(() => {});
                    }
                    await voiceChannel.delete('Temp Voice manually deleted by owner');
                    await client.tempVoice.unregisterChannel(voiceChannel.id);
                    if (!deletedFromOwnChat) {
                        return interaction.editReply(v2Reply(`${Emoji.CHECK || '✅'} Temporary Voice Channel successfully deleted.`, Colors.SUCCESS)).catch(() => {});
                    }
                    return;
                } catch (err) {
                    return interaction.editReply(v2Reply(`${Emoji.CROSS || '❌'} Failed to delete channel: ${err.message}`, Colors.ERROR)).catch(() => {});
                }
            }

            default:
                return interaction.reply({
                    ...v2Reply(`${Emoji.CROSS} Unknown Temp Voice action.`, Colors.ERROR),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                }).catch(() => {});
        }
    }

    /**
     * Handle Claim ownership request (works for both slash/button Interactions and prefix Messages)
     */
    static async handleClaim(ctx, voiceChannel, channelData, client) {
        const isInteraction = typeof ctx?.isRepliable === 'function' || ('deferred' in (ctx || {}));
        const config = client.tempVoice?.getConfig(voiceChannel.guild.id);
        if (config?.feature_claiming === 0) {
            return v2ReplyCtx(ctx, isInteraction, `${Emoji.CROSS} Claiming channels is disabled in server JTC settings.`, Colors.ERROR, true);
        }

        const member = ctx.member;
        const currentOwnerState = voiceChannel.guild.voiceStates.cache.get(channelData.owner_id);
        const currentOwnerInVc = currentOwnerState?.channelId === voiceChannel.id;

        if (currentOwnerInVc && member.id !== channelData.owner_id) {
            return v2ReplyCtx(ctx, isInteraction, `${Emoji.CROSS} You cannot claim ownership while the current channel owner (<@${channelData.owner_id}>) is connected in the voice channel.`, Colors.ERROR, true);
        }

        if (member.id === channelData.owner_id) {
            return v2ReplyCtx(ctx, isInteraction, `${Emoji.INFO || 'ℹ️'} You are already the owner of this temporary voice channel!`, Colors.PRIMARY, true);
        }

        if (isInteraction && !ctx.deferred && !ctx.replied) {
            await ctx.deferReply().catch(() => {});
        }

        const oldOwnerId = channelData.owner_id;
        await client.tempVoice.updateChannel(voiceChannel.id, { owner_id: member.id });

        // Revoke management overwrites from old owner and grant to new owner
        if (oldOwnerId && oldOwnerId !== member.id) {
            await voiceChannel.permissionOverwrites.delete(oldOwnerId).catch(() => {});
        }
        await voiceChannel.permissionOverwrites.edit(member.id, {
            ViewChannel: true,
            Connect: true,
            Speak: true,
            ManageChannels: true,
            MoveMembers: true,
            MuteMembers: true,
            DeafenMembers: true,
        }).catch(() => {});

        await this._updateControlPanel(voiceChannel, client);
        return v2ReplyCtx(
            ctx,
            isInteraction,
            `${Emoji.JTC_CLAIM || '👑'} **Ownership Claimed!** <@${member.id}> is now the new owner of this temporary voice channel.`,
            Colors.SUCCESS,
            false
        );
    }

    /**
     * Helper to re-render master control panel message if configured (preserves Canvas guide!)
     */
    static async _updateControlPanel(voiceChannel, client) {
        const config = client.tempVoice?.getConfig(voiceChannel.guild.id);
        if (!config || !config.control_channel_id) return;

        const controlChannel = voiceChannel.guild.channels.cache.get(config.control_channel_id)
            || await voiceChannel.guild.channels.fetch(config.control_channel_id).catch(() => null);
        if (!controlChannel) return;

        const messages = await controlChannel.messages?.fetch({ limit: 15 }).catch(() => null);
        const panelMessage = messages?.find((m) =>
            m.author.id === client.user.id &&
            JSON.stringify(m.components || []).includes('jtc_btn_name')
        );

        if (panelMessage) {
            const masterPayload = await buildTempVoiceControlPanelPayload({ guild: voiceChannel.guild });
            await panelMessage.edit({ ...masterPayload, attachments: [] }).catch(() => {});
        }
    }
}

export default TempVoiceHandler;
