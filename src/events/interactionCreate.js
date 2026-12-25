import {
    MessageFlags,
    ContainerBuilder,
    TextDisplayBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    ChannelSelectMenuBuilder,
    ChannelType,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    PermissionsBitField,
} from 'discord.js';
import { checkSameChannel, checkPremium, checkProfileEditPermission, isOwner } from '../utils/validators.js';
import { ButtonIds, Emoji, LoopMode, Colors } from '../utils/constants.js';
import { buildNowPlayingPanel } from '../ui/NowPlayingPanel.js';
import { buildQueuePanel } from '../ui/QueuePanel.js';
import { buildNoPrefixPanel } from '../ui/NoPrefixPanel.js';
import { buildBotProfilePanel } from '../ui/BotProfilePanel.js';
import { buildBotPanel } from '../ui/BotPanel.js';
import { buildTempVoiceControlPanel, buildTempVoiceControlPanelPayload, buildTempVoiceSetupPanel, buildTempVoiceSettingsPanel } from '../ui/TempVoicePanel.js';
import { buildHelpPanel } from '../ui/HelpPanel.js';
import { buildLavalinkPanel } from '../ui/LavalinkPanel.js';
import { buildTwentyFourSevenPanel } from '../ui/TwentyFourSevenPanel.js';
import TempVoiceHandler from '../tempvoice/TempVoiceHandler.js';
import { updateBotGuildProfile } from '../utils/imageUtils.js';
import { generateMusicCard } from '../ui/MusicCard.js';
import AudioFilters from '../music/AudioFilters.js';
import { v2Reply } from '../utils/v2Reply.js';
import { safeEmoji } from '../utils/emoji.js';
import Logger from '../utils/logger.js';

export default {
    name: 'interactionCreate',
    once: false,

    async execute(interaction, client) {
        if (interaction.isChatInputCommand()) {
            return handleSlashCommand(interaction, client);
        }

        if (interaction.isButton()) {
            return handleButton(interaction, client);
        }

        if (interaction.isAnySelectMenu()) {
            return handleSelectMenu(interaction, client);
        }

        if (interaction.isModalSubmit()) {
            return handleModalSubmit(interaction, client);
        }
    }
};

async function handleSlashCommand(interaction, client) {
    if (client.errorHandler?.isDuplicate(interaction.id)) return;
    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    const spamCheck = client.antiSpam.checkSpam(interaction.user.id);
    if (spamCheck.isSpamming) {
        const cooldownSec = (spamCheck.remainingMs / 1000).toFixed(1);
        const icon = spamCheck.isLockedOut ? (Emoji.ERROR || '🚨') : (Emoji.WARNING || '⚠️');
        const title = spamCheck.isLockedOut ? '**Anti-Spam Security Lockdown!**' : '**Command Cooldown Active!**';
        return interaction.reply({
            ...v2Reply(`${icon} ${title}\n${spamCheck.reason}\n⏱️ **Cooldown:** \`${cooldownSec}s\``, Colors.ERROR),
            flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
        }).catch(() => {});
    }

    if (command.premium && interaction.guildId) {
        const premCheck = checkPremium(interaction.guildId, client.premium);
        if (!premCheck.valid) {
            return interaction.reply({
                ...v2Reply(premCheck.message, Colors.ERROR),
                flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
            }).catch(() => {});
        }
    }



    try {
        await command.execute(interaction, client);
    } catch (err) {
        if (err?.code === 10062) {
            Logger.warn(`[Slash Command] Interaction for /${interaction.commandName} expired (10062 Unknown interaction). Ignored safely.`);
            return;
        }
        Logger.error(`Slash command error: ${interaction.commandName}`, err);
        const errorPayload = {
            ...v2Reply(`${Emoji.CROSS} An error occurred while executing this command.`, Colors.ERROR),
            flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
        };
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp(errorPayload).catch(() => {});
        } else {
            await interaction.reply(errorPayload).catch(() => {});
        }
    }
}

async function handleButton(interaction, client) {
    if (client.errorHandler?.isDuplicate(interaction.id)) return;
    const customId = interaction.customId;

    if (customId === 'jtc_btn_open_setup' || customId.startsWith('jtc_setup_btn_') || customId.startsWith('jtc_setup_toggle_')) {
        const isServerOwner = interaction.guild?.ownerId === interaction.user.id;
        const isBotOwner = isOwner(interaction.user.id);
        const hasManagerPerms = interaction.member?.permissions.has('Administrator')
            || interaction.member?.permissions.has('ManageChannels')
            || interaction.member?.permissions.has('ManageGuild');

        if (!isServerOwner && !hasManagerPerms && !isBotOwner) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} **Oof! You cannot interact with this menu.**\nOnly the authorized user who executed the command can use these buttons!`, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            });
        }
    }

    if (customId === 'jtc_btn_open_setup') {
        const config = client.tempVoice.getConfig(interaction.guildId);
        const setupPanel = buildTempVoiceSetupPanel({ guild: interaction.guild, config });
        return interaction.reply({
            ...setupPanel,
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        });
    }

    if (customId.startsWith('jtc_btn_')) {
        return TempVoiceHandler.handleButtonAction(interaction, client);
    }

    if (customId.startsWith('jtc_setup_btn_')) {
        if (customId === 'jtc_setup_btn_auto') {
            const currentConfig = client.tempVoice.getConfig(interaction.guildId);
            if (currentConfig?.channel_id && interaction.guild.channels.cache.has(currentConfig.channel_id)) {
                return interaction.reply({
                    ...v2Reply(`${Emoji.CROSS} **Join to Create is Already Setup!**\nJoin to Create is already active in your server (<#${currentConfig.channel_id}>).\nTo reset or delete the existing setup, click **Reset Setup** below or run \`-j2c reset\`.`, Colors.ERROR),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
            }

            const me = interaction.guild.members.me;
            if (!me?.permissions?.has(PermissionsBitField.Flags.ManageChannels)) {
                return interaction.reply({
                    ...v2Reply(`${Emoji.CROSS} I need **Manage Channels** permission to auto-create Join to Create channels.`, Colors.ERROR),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                }).catch(() => {});
            }

            const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
            if (!deferred) return;
            const guild = interaction.guild;

            // 1. Create Category named "🔊 Temp Voice"
            const category = await guild.channels.create({
                name: '🔊 Temp Voice',
                type: ChannelType.GuildCategory,
            }).catch(() => null);

            // 2. Create Master Control Text Channel inside Category
            const controlChannel = await guild.channels.create({
                name: '💬-master-control',
                type: ChannelType.GuildText,
                parent: category?.id,
                topic: 'Join to Create Master Control Panel Interface',
            }).catch(() => null);

            // 3. Create Trigger Voice Channel inside Category (Unlimited member limit)
            const triggerChannel = await guild.channels.create({
                name: '➕ Join to Create',
                type: ChannelType.GuildVoice,
                parent: category?.id,
                userLimit: 0,
            }).catch(() => null);

            if (!triggerChannel) {
                if (controlChannel) await controlChannel.delete('JTC setup rollback').catch(() => {});
                if (category) await category.delete('JTC setup rollback').catch(() => {});
                return interaction.followUp({
                    ...v2Reply(`${Emoji.CROSS} Failed to create Join to Create voice channel. Check bot permissions.`, Colors.ERROR),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                }).catch(() => {});
            }

            // 4. Save Config in DB
            const savedConfig = await client.tempVoice.saveConfig(guild.id, {
                channel_id: triggerChannel.id,
                category_id: category?.id || null,
                control_channel_id: controlChannel?.id || null,
                default_limit: 0,
                name_format: "{user}'s Channel",
            });

            // 5. Post Master Control Panel in Text Channel
            if (controlChannel) {
                const masterPanel = await buildTempVoiceControlPanelPayload({ guild });
                await controlChannel.send(masterPanel).catch(() => {});
            }

            const setupPanel = buildTempVoiceSetupPanel({ guild, config: savedConfig });
            return interaction.editReply(setupPanel).catch(() => {});
        }

        if (customId === 'jtc_setup_btn_reset') {
            const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
            if (!deferred) return;
            const guild = interaction.guild;
            const config = client.tempVoice.getConfig(guild.id);

            if (config) {
                if (config.channel_id) {
                    const trigger = guild.channels.cache.get(config.channel_id);
                    if (trigger) await trigger.delete('JTC system reset').catch(() => {});
                }
                if (config.control_channel_id) {
                    const control = guild.channels.cache.get(config.control_channel_id);
                    if (control) await control.delete('JTC system reset').catch(() => {});
                }
                if (config.category_id) {
                    const cat = guild.channels.cache.get(config.category_id);
                    if (cat && cat.children?.cache?.size === 0) {
                        await cat.delete('JTC system reset').catch(() => {});
                    }
                }
                await client.tempVoice.deleteConfig(guild.id);
                client.tempVoice.clearGuildChannels(guild.id);
            }

            const freshConfig = client.tempVoice.getConfig(guild.id);
            const panel = buildTempVoiceSetupPanel({ guild, config: freshConfig });
            return interaction.editReply(panel).catch(() => {});
        }

        if (customId === 'jtc_setup_btn_channel') {
            const container = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${Emoji.JTC_VOICE || '🔊'} **Select Join to Create Trigger Channel**\nSelect the voice channel that members will join to automatically create temporary channels:`)
            );
            const channelMenu = new ChannelSelectMenuBuilder()
                .setCustomId('jtc_setup_select_channel')
                .setPlaceholder('Select Join to Create Voice Channel...')
                .setChannelTypes(ChannelType.GuildVoice)
                .setMaxValues(1);
            container.addActionRowComponents(new ActionRowBuilder().addComponents(channelMenu));
            return interaction.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            });
        }

        if (customId === 'jtc_setup_btn_category') {
            const container = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${Emoji.JTC_CATEGORY || '📁'} **Select Temp Channel Category**\nSelect the channel category where temporary voice channels will be created:`)
            );
            const categoryMenu = new ChannelSelectMenuBuilder()
                .setCustomId('jtc_setup_select_category')
                .setPlaceholder('Select Channel Category...')
                .setChannelTypes(ChannelType.GuildCategory)
                .setMaxValues(1);
            container.addActionRowComponents(new ActionRowBuilder().addComponents(categoryMenu));
            return interaction.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            });
        }

        if (customId === 'jtc_setup_btn_name') {
            const modal = new ModalBuilder()
                .setCustomId('jtc_modal_setup_name')
                .setTitle('Set JTC Default Name Format');
            const input = new TextInputBuilder()
                .setCustomId('format_input')
                .setLabel('Name Format (Use {user} as placeholder)')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder("{user}'s Channel")
                .setMaxLength(50)
                .setRequired(true);
            modal.addComponents(new ActionRowBuilder().addComponents(input));
            return interaction.showModal(modal);
        }

        if (customId === 'jtc_setup_btn_limit') {
            const modal = new ModalBuilder()
                .setCustomId('jtc_modal_setup_limit')
                .setTitle('Set Default JTC User Limit');
            const input = new TextInputBuilder()
                .setCustomId('limit_input')
                .setLabel('Default User Limit (0 = Unlimited, Max = 99)')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('0')
                .setMaxLength(2)
                .setRequired(true);
            modal.addComponents(new ActionRowBuilder().addComponents(input));
            return interaction.showModal(modal);
        }

        if (customId === 'jtc_setup_btn_postpanel') {
            const deferred = await interaction.deferReply({ flags: MessageFlags.Ephemeral }).then(() => true).catch(() => false);
            if (!deferred) return;
            const config = client.tempVoice.getConfig(interaction.guildId);
            const targetChannel = config?.control_channel_id
                ? (interaction.guild.channels.cache.get(config.control_channel_id) || interaction.channel)
                : interaction.channel;

            const messages = await targetChannel.messages?.fetch({ limit: 20 }).catch(() => null);
            const existingPanel = messages?.find((m) =>
                m.author.id === client.user.id &&
                JSON.stringify(m.components || []).includes('jtc_btn_name')
            );

            if (existingPanel) {
                return interaction.editReply({
                    ...v2Reply(`${Emoji.INFO || 'ℹ️'} **Master Control Panel Already Sent & Active!**\nThe Master Control Panel is already posted and working in <#${targetChannel.id}>.`),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                }).catch(() => {});
            }

            const masterPanel = await buildTempVoiceControlPanelPayload({ guild: interaction.guild });
            const sent = await targetChannel.send(masterPanel).catch(() => null);
            if (!sent) {
                return interaction.editReply(v2Reply(`${Emoji.CROSS} Failed to send Master Control Panel to <#${targetChannel.id}>. Check channel permissions.`, Colors.ERROR)).catch(() => {});
            }
            return interaction.editReply({
                ...v2Reply(`${Emoji.CHECK || '✅'} **Master Control Panel Sent!** Posted in <#${targetChannel.id}>.`, Colors.SUCCESS),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            }).catch(() => {});
        }
    }

    if (customId.startsWith('jtc_setup_toggle_')) {
        const feature = customId.replace('jtc_setup_toggle_', '');
        const currentConfig = client.tempVoice.getConfig(interaction.guildId) || {};
        const keyMap = {
            locking: 'feature_locking',
            hiding: 'feature_hiding',
            claiming: 'feature_claiming',
            transfer: 'feature_transfer',
        };
        const dbKey = keyMap[feature];
        if (dbKey) {
            if (!currentConfig.channel_id) {
                return interaction.reply({
                    ...v2Reply(`${Emoji.CROSS} Please configure a Join to Create trigger channel first.`, Colors.ERROR),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                }).catch(() => {});
            }
            const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
            if (!deferred) return;
            const currentVal = currentConfig[dbKey] ?? 1;
            const newVal = currentVal === 0 ? 1 : 0;
            const updatedConfig = await client.tempVoice.saveConfig(interaction.guildId, { [dbKey]: newVal });
            const panel = buildTempVoiceSettingsPanel({ guild: interaction.guild, config: updatedConfig });
            return interaction.editReply(panel).catch(() => {});
        }
    }

    if (!customId.startsWith('lyricflow_')) return;

    if (customId === 'lyricflow_247_enable' || customId === 'lyricflow_247_disable') {
        const premCheck = checkPremium(interaction.guildId, client.premium);
        if (!premCheck.valid && !isOwner(interaction.user.id)) {
            return interaction.reply({
                ...v2Reply(premCheck.message, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            }).catch(() => {});
        }

        const voiceCheck = checkSameChannel(interaction.member, interaction.guild);
        if (!voiceCheck.valid) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} ${voiceCheck.message}`, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            }).catch(() => {});
        }

        const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
        if (!deferred) return;

        const isEnable = customId === 'lyricflow_247_enable';
        const queue = client.music.getQueue(interaction.guildId);

        if (queue) {
            queue.twentyFourSeven = isEnable;
            if (isEnable) {
                queue._clearIdleTimeout();
            }
        }

        await client.guildSettings.set(interaction.guildId, 'twenty_four_seven', isEnable ? 1 : 0);

        const updatedPanel = buildTwentyFourSevenPanel({
            isEnabled: isEnable,
            guild: interaction.guild,
            client,
        });

        return interaction.editReply(updatedPanel).catch(() => {});
    }

    if (customId.startsWith('lyricflow_noprefix_')) {
        if (!isOwner(interaction.user.id)) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} You do not have sufficient permissions to use this control panel.`, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            }).catch(() => {});
        }
        if (customId === 'lyricflow_noprefix_refresh') {
            const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
            if (!deferred) return;
            const guilds = await client.noPrefix.getByType('guild');
            const users = await client.noPrefix.getByType('user');
            const panel = buildNoPrefixPanel({ guilds, users, client });
            await interaction.editReply(panel).catch(() => {});
            return;
        }
    }

    if (customId.startsWith('lyricflow_bp_btn_')) {
        const isBotOwner = isOwner(interaction.user.id);
        const isGuildPremium = client.premium ? client.premium.isPremium(interaction.guildId) : false;

        if (!isBotOwner) {
            const permCheck = checkProfileEditPermission(interaction.member, interaction.guild);
            if (!permCheck.valid) {
                return interaction.reply({
                    ...v2Reply(`${Emoji.CROSS} ${permCheck.message}`, Colors.ERROR),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                }).catch(() => {});
            }
        }

        if (!isGuildPremium && !isBotOwner) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} Customizing bot profile requires **LyricFlow Premium**. Contact the bot owner to activate premium!`, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            }).catch(() => {});
        }

        if (customId === 'lyricflow_bp_btn_avatar') {
            const modal = new ModalBuilder()
                .setCustomId('lyricflow_bp_modal_avatar')
                .setTitle('Set Server Bot Avatar');
            const urlInput = new TextInputBuilder()
                .setCustomId('url_input')
                .setLabel('Avatar Image Direct URL')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('https://example.com/avatar.png')
                .setRequired(true);
            modal.addComponents(new ActionRowBuilder().addComponents(urlInput));
            return interaction.showModal(modal);
        }

        if (customId === 'lyricflow_bp_btn_banner') {
            const modal = new ModalBuilder()
                .setCustomId('lyricflow_bp_modal_banner')
                .setTitle('Set Server Bot Banner');
            const urlInput = new TextInputBuilder()
                .setCustomId('url_input')
                .setLabel('Banner Image Direct URL')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('https://example.com/banner.png')
                .setRequired(true);
            modal.addComponents(new ActionRowBuilder().addComponents(urlInput));
            return interaction.showModal(modal);
        }

        if (customId === 'lyricflow_bp_btn_bio') {
            const modal = new ModalBuilder()
                .setCustomId('lyricflow_bp_modal_bio')
                .setTitle('Set Server Bot Bio');
            const bioInput = new TextInputBuilder()
                .setCustomId('bio_input')
                .setLabel('Bot Server Bio Text (max 190 chars)')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Enter bot bio text for this server...')
                .setMaxLength(190)
                .setRequired(true);
            modal.addComponents(new ActionRowBuilder().addComponents(bioInput));
            return interaction.showModal(modal);
        }

        if (customId === 'lyricflow_bp_btn_reset') {
            const deferred = await interaction.deferReply({ flags: [MessageFlags.Ephemeral] }).then(() => true).catch(() => false);
            if (!deferred) return;
            await updateBotGuildProfile(client, interaction.guildId, { avatarUrl: null, bannerUrl: null, bio: null });
            const panel = await buildBotProfilePanel({
                guild: interaction.guild,
                client,
                isPremium: isGuildPremium,
                isOwner: isBotOwner,
            });
            await interaction.message?.edit(panel).catch(() => {});
            return interaction.editReply(v2Reply(`${Emoji.CHECK} Reset bot server profile to defaults.`, Colors.SUCCESS)).catch(() => {});
        }
    }

    if (customId.startsWith('lyricflow_botpanel_')) {
        const targetTab = customId.replace('lyricflow_botpanel_', '');
        const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
        if (!deferred) return;
        const panel = await buildBotPanel({
            client,
            activeTab: targetTab,
            guild: interaction.guild,
        });
        await interaction.editReply({
            ...panel,
            attachments: [],
        }).catch(async () => {
            const fallback = await buildBotPanel({
                client,
                activeTab: targetTab,
                guild: interaction.guild,
                includeCanvas: false,
            });
            await interaction.editReply({
                ...fallback,
                attachments: [],
            }).catch(() => {});
        });
        return;
    }

    if (customId.startsWith('lyricflow_node_tab_')) {
        const targetTab = customId.replace('lyricflow_node_tab_', '');
        const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
        if (!deferred) return;
        const panel = await buildLavalinkPanel({ client, activeTab: targetTab });
        await interaction.editReply({
            ...panel,
            attachments: [],
        }).catch(async () => {
            const fallback = await buildLavalinkPanel({ client, activeTab: targetTab, includeCanvas: false });
            await interaction.editReply({
                ...fallback,
                attachments: [],
            }).catch(() => {});
        });
        return;
    }

    const isQueueViewAction = customId === ButtonIds.QUEUE
        || customId.startsWith(ButtonIds.QUEUE_PREV)
        || customId.startsWith(ButtonIds.QUEUE_NEXT);

    if (interaction.guild && !isQueueViewAction) {
        const voiceCheck = checkSameChannel(interaction.member, interaction.guild);
        if (!voiceCheck.valid) {
            return interaction.reply({
                ...v2Reply(voiceCheck.message, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            }).catch(() => {});
        }
    }

    const queue = client.music.getQueue(interaction.guildId);
    if (!queue || (!queue.current && !isQueueViewAction)) {
        return interaction.reply({
            ...v2Reply(`${Emoji.CROSS} Nothing is playing right now.`, Colors.ERROR),
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        }).catch(() => {});
    }

    try {
        switch (customId) {
            case ButtonIds.PAUSE_RESUME: {
                const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
                if (!deferred) return;
                if (queue.paused) {
                    await queue.resume();
                } else {
                    await queue.pause();
                }
                break;
            }

            case ButtonIds.PAUSE: {
                const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
                if (!deferred) return;
                await queue.pause();
                break;
            }

            case ButtonIds.RESUME: {
                const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
                if (!deferred) return;
                await queue.resume();
                break;
            }

            case ButtonIds.SKIP: {
                const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
                if (!deferred) return;
                await queue.skip();
                break;
            }

            case ButtonIds.PREVIOUS: {
                const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
                if (!deferred) return;
                if (queue.previous) {
                    await queue.previousTrack();
                } else if (queue.current) {
                    await queue.seek(0);
                }
                break;
            }

            case ButtonIds.STOP: {
                const deferred = await interaction.deferReply().then(() => true).catch(() => false);
                if (!deferred) return;
                await queue.deleteNowPlayingMessage();
                await queue.stop();
                await client.music.destroyPlayer(interaction.guildId);
                const stopMsgPayload = v2Reply(
                    `${Emoji.STOPPED} **Playback Stopped**\n` +
                    `Stopped music playback, cleared the queue, and disconnected from voice.\n` +
                    `-# Use \`-play <song>\` or \`/play\` to start playing music again!`
                );
                await interaction.editReply(stopMsgPayload).catch(() => {});
                break;
            }

            case ButtonIds.LOOP: {
                const loopContainer = new ContainerBuilder();
                loopContainer.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 🔁 Loop Mode Selection\nSelect a loop mode for the player:`)
                );
                const loopOpts = [
                    { label: 'Loop Off', value: 'off', emo: safeEmoji(Emoji.LOOP_OFF), desc: 'Disable looping', def: queue.loop === 'off' },
                    { label: 'Loop Current Track', value: 'track', emo: safeEmoji(Emoji.LOOP_TRACK), desc: 'Repeatedly play current track', def: queue.loop === 'track' },
                    { label: 'Loop Entire Queue', value: 'queue', emo: safeEmoji(Emoji.LOOP_QUEUE), desc: 'Loop the entire track queue', def: queue.loop === 'queue' },
                ].map(item => {
                    const opt = new StringSelectMenuOptionBuilder()
                        .setLabel(item.label)
                        .setValue(item.value)
                        .setDescription(item.desc)
                        .setDefault(item.def);
                    if (item.emo) opt.setEmoji(item.emo);
                    return opt;
                });
                const loopSelect = new StringSelectMenuBuilder()
                    .setCustomId(ButtonIds.LOOP_SELECT)
                    .setPlaceholder('🔁 Select Loop Mode...')
                    .addOptions(...loopOpts);
                loopContainer.addActionRowComponents(new ActionRowBuilder().addComponents(loopSelect));
                await interaction.reply({
                    components: [loopContainer],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
                break;
            }

            case ButtonIds.SHUFFLE:
                queue.shuffle();
                await interaction.reply({
                    ...v2Reply(`${Emoji.SHUFFLE} Queue shuffled! (${queue.size} tracks)`),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                });
                break;

            case ButtonIds.VOL_UP: {
                const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
                if (!deferred) return;
                await queue.setVolume(Math.min(queue.volume + 10, 150));
                break;
            }

            case ButtonIds.VOL_DOWN: {
                const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
                if (!deferred) return;
                await queue.setVolume(Math.max(queue.volume - 10, 0));
                break;
            }

            case ButtonIds.AUTOPLAY: {
                const deferred = await interaction.deferReply({ flags: MessageFlags.Ephemeral }).then(() => true).catch(() => false);
                if (!deferred) return;
                const state = queue.toggleAutoplay();
                await client.guildSettings.set(interaction.guildId, 'autoplay', state ? 1 : 0);
                await interaction.editReply(v2Reply(`${state ? Emoji.CHECK : Emoji.CROSS} Autoplay is now **${state ? 'enabled' : 'disabled'}**.`, state ? Colors.SUCCESS : Colors.PRIMARY)).catch(() => {});
                break;
            }

            case ButtonIds.QUEUE: {
                const deferred = await interaction.deferReply({ flags: MessageFlags.Ephemeral }).then(() => true).catch(() => false);
                if (!deferred) return;
                const queuePanel = await buildQueuePanel(queue);
                await interaction.editReply({
                    ...queuePanel,
                    attachments: [],
                }).catch(() => {});
                break;
            }

            default:
                if (customId.startsWith(ButtonIds.QUEUE_PREV)) {
                    const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
                    if (!deferred) return;
                    const currentPage = parseInt(customId.split('_').pop()) || 1;
                    const panel = await buildQueuePanel(queue, Math.max(1, currentPage - 1));
                    await interaction.editReply({ ...panel, attachments: [] }).catch(() => {});
                } else if (customId.startsWith(ButtonIds.QUEUE_NEXT)) {
                    const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
                    if (!deferred) return;
                    const currentPage = parseInt(customId.split('_').pop()) || 1;
                    const panel = await buildQueuePanel(queue, currentPage + 1);
                    await interaction.editReply({ ...panel, attachments: [] }).catch(() => {});
                } else {
                    await interaction.deferUpdate().catch(() => {});
                }
                break;
        }
    } catch (err) {
        Logger.error(`Button interaction error: ${customId}`, err);
        if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({
                ...v2Reply(`${Emoji.CROSS} An error occurred.`, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            }).catch(() => {});
        }
    }
}

async function handleSelectMenu(interaction, client) {
    if (client.errorHandler?.isDuplicate(interaction.id)) return;

    if (interaction.customId === 'jtc_settings_select_toggle_feature') {
        const isServerOwner = interaction.guild?.ownerId === interaction.user.id;
        const isBotOwner = isOwner(interaction.user.id);
        const hasManagerPerms = interaction.member?.permissions.has('Administrator')
            || interaction.member?.permissions.has('ManageChannels')
            || interaction.member?.permissions.has('ManageGuild');

        if (!isServerOwner && !hasManagerPerms && !isBotOwner) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} **Oof! You cannot interact with this menu.**\nOnly the authorized user who executed the command can use this menu!`, Colors.ERROR),
                flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
            });
        }

        const feature = interaction.values[0];
        const currentConfig = client.tempVoice.getConfig(interaction.guildId) || {};
        if (!currentConfig.channel_id) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} Please configure a Join to Create trigger channel first.`, Colors.ERROR),
                flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
            }).catch(() => {});
        }
        const keyMap = {
            hiding: 'feature_hiding',
            locking: 'feature_locking',
            claiming: 'feature_claiming',
            transfer: 'feature_transfer',
            delete_empty: 'feature_delete_empty',
        };
        const dbKey = keyMap[feature];
        if (dbKey) {
            const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
            if (!deferred) return;
            const currentVal = currentConfig[dbKey] ?? 1;
            const newVal = currentVal === 0 ? 1 : 0;
            const updatedConfig = await client.tempVoice.saveConfig(interaction.guildId, { [dbKey]: newVal });
            const panel = buildTempVoiceSettingsPanel({ guild: interaction.guild, config: updatedConfig });
            return interaction.editReply(panel).catch(() => {});
        }
    }

    if (interaction.customId === 'help_select_category') {
        const category = interaction.values[0];
        const prefix = client.guildSettings?.get(interaction.guildId)?.prefix || process.env.DEFAULT_PREFIX || '-';
        const panel = buildHelpPanel({
            client,
            guild: interaction.guild,
            prefix,
            activeCategory: category,
        });
        return interaction.update(panel).catch(() => {});
    }

    if (interaction.customId.startsWith('jtc_setup_select_')) {
        const isServerOwner = interaction.guild?.ownerId === interaction.user.id;
        const isBotOwner = isOwner(interaction.user.id);
        const hasManagerPerms = interaction.member?.permissions.has('Administrator')
            || interaction.member?.permissions.has('ManageChannels')
            || interaction.member?.permissions.has('ManageGuild');

        if (!isServerOwner && !hasManagerPerms && !isBotOwner) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} **Insufficient Permissions!**\nYou need **Server Owner**, **Administrator**, **Manage Server**, or **Manage Channels** permission to modify setup options.`, Colors.ERROR),
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
            });
        }
        const selectedId = interaction.values[0];
        if (interaction.customId === 'jtc_setup_select_channel') {
            const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
            if (!deferred) return;
            const config = await client.tempVoice.saveConfig(interaction.guildId, { channel_id: selectedId });
            const panel = buildTempVoiceSetupPanel({ guild: interaction.guild, config });
            return interaction.editReply(panel).catch(() => {});
        }
        if (interaction.customId === 'jtc_setup_select_category') {
            const current = client.tempVoice.getConfig(interaction.guildId);
            if (!current?.channel_id) {
                return interaction.reply({
                    ...v2Reply(`${Emoji.CROSS} Please select a Join to Create trigger channel first.`, Colors.ERROR),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                }).catch(() => {});
            }
            const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
            if (!deferred) return;
            const config = await client.tempVoice.saveConfig(interaction.guildId, { category_id: selectedId });
            const panel = buildTempVoiceSetupPanel({ guild: interaction.guild, config });
            return interaction.editReply(panel).catch(() => {});
        }
        if (interaction.customId === 'jtc_setup_select_control_channel') {
            const current = client.tempVoice.getConfig(interaction.guildId);
            if (!current?.channel_id) {
                return interaction.reply({
                    ...v2Reply(`${Emoji.CROSS} Please select a Join to Create trigger channel first.`, Colors.ERROR),
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
                }).catch(() => {});
            }
            const deferred = await interaction.deferUpdate().then(() => true).catch(() => false);
            if (!deferred) return;
            const config = await client.tempVoice.saveConfig(interaction.guildId, { control_channel_id: selectedId });

            const targetTextChannel = interaction.guild.channels.cache.get(selectedId);
            if (targetTextChannel) {
                const masterPanel = await buildTempVoiceControlPanelPayload({ guild: interaction.guild });
                await targetTextChannel.send(masterPanel).catch(() => {});
            }

            const panel = buildTempVoiceSetupPanel({ guild: interaction.guild, config });
            return interaction.editReply(panel).catch(() => {});
        }
    }

    if (interaction.customId.startsWith('jtc_select_')) {
        const member = interaction.member;
        const voiceChannel = member?.voice?.channel;
        if (!voiceChannel) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} You must be in your temporary voice channel to manage users.`, Colors.ERROR),
                flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
            });
        }
        const channelData = client.tempVoice.getChannel(voiceChannel.id);
        if (!channelData) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} This channel is not a registered temporary voice channel.`, Colors.ERROR),
                flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
            });
        }
        if (!TempVoiceHandler.isAuthorized(member, channelData)) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} Only the channel owner or server managers can perform this action.`, Colors.ERROR),
                flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
            });
        }

        const deferred = await interaction.deferReply({ flags: MessageFlags.Ephemeral }).then(() => true).catch(() => false);
        if (!deferred) return;

        const action = interaction.customId.replace('jtc_select_', '');
        const targetId = interaction.values[0];
        const jtcConfig = client.tempVoice.getConfig(interaction.guildId);

        try {
            switch (action) {
                case 'privacy': {
                    if (targetId === 'lock') {
                        if (jtcConfig?.feature_locking === 0) return interaction.editReply(v2Reply(`${Emoji.CROSS} Locking is disabled in server JTC settings.`, Colors.ERROR));
                        await voiceChannel.permissionOverwrites.edit(interaction.guild.id, { Connect: false });
                        await client.tempVoice.updateChannel(voiceChannel.id, { is_locked: true });
                        await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                        return interaction.editReply(v2Reply(`${Emoji.JTC_LOCK || '🔒'} Channel is now **Locked**!`, Colors.SUCCESS));
                    }
                    if (targetId === 'unlock') {
                        if (jtcConfig?.feature_locking === 0) return interaction.editReply(v2Reply(`${Emoji.CROSS} Locking is disabled in server JTC settings.`, Colors.ERROR));
                        await voiceChannel.permissionOverwrites.edit(interaction.guild.id, { Connect: null });
                        await client.tempVoice.updateChannel(voiceChannel.id, { is_locked: false });
                        await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                        return interaction.editReply(v2Reply(`${Emoji.JTC_UNLOCK || '🔓'} Channel is now **Unlocked**!`, Colors.SUCCESS));
                    }
                    if (targetId === 'hide') {
                        if (jtcConfig?.feature_hiding === 0) return interaction.editReply(v2Reply(`${Emoji.CROSS} Hiding is disabled in server JTC settings.`, Colors.ERROR));
                        await voiceChannel.permissionOverwrites.edit(interaction.guild.id, { ViewChannel: false });
                        await client.tempVoice.updateChannel(voiceChannel.id, { is_hidden: true });
                        await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                        return interaction.editReply(v2Reply(`${Emoji.JTC_HIDE || '👁️‍🗨️'} Channel is now **Hidden**!`, Colors.SUCCESS));
                    }
                    if (targetId === 'unhide') {
                        if (jtcConfig?.feature_hiding === 0) return interaction.editReply(v2Reply(`${Emoji.CROSS} Hiding is disabled in server JTC settings.`, Colors.ERROR));
                        await voiceChannel.permissionOverwrites.edit(interaction.guild.id, { ViewChannel: null });
                        await client.tempVoice.updateChannel(voiceChannel.id, { is_hidden: false });
                        await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                        return interaction.editReply(v2Reply(`${Emoji.JTC_UNHIDE || '👁️'} Channel is now **Visible**!`, Colors.SUCCESS));
                    }
                    break;
                }
                case 'trust': {
                    await voiceChannel.permissionOverwrites.edit(targetId, { Connect: true, Speak: true, ViewChannel: true });
                    const trusted = new Set(channelData.trusted_users || []);
                    trusted.add(targetId);
                    await client.tempVoice.updateChannel(voiceChannel.id, { trusted_users: Array.from(trusted) });
                    await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                    return interaction.editReply(v2Reply(`${Emoji.JTC_TRUST || '🛡️'} Granted trusted access to <@${targetId}>!`, Colors.SUCCESS));
                }

                case 'untrust': {
                    await voiceChannel.permissionOverwrites.edit(targetId, { Connect: null, Speak: null }).catch(() => {});
                    const trusted = new Set(channelData.trusted_users || []);
                    trusted.delete(targetId);
                    await client.tempVoice.updateChannel(voiceChannel.id, { trusted_users: Array.from(trusted) });
                    await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                    return interaction.editReply(v2Reply(`${Emoji.JTC_UNTRUST || '🚫'} Revoked trusted status from <@${targetId}>.`));
                }

                case 'invite': {
                    const targetUser = await client.users.fetch(targetId).catch(() => null);
                    if (!targetUser || targetUser.bot) {
                        return interaction.editReply(v2Reply(`${Emoji.CROSS} Cannot invite bots or unknown users.`, Colors.ERROR));
                    }
                    const invite = await voiceChannel.createInvite({ maxAge: 3600, maxUses: 1 }).catch(() => null);
                    if (!invite) {
                        return interaction.editReply(v2Reply(`${Emoji.CROSS} Could not create channel invite (check permissions).`, Colors.ERROR));
                    }
                    const sent = await targetUser.send(v2Reply(`✉️ **Voice Channel Invite**\n${member.user.tag} invited you to join their temporary voice channel: ${invite.url}`)).catch(() => null);
                    if (!sent) {
                        return interaction.editReply(v2Reply(`${Emoji.WARNING} Could not DM <@${targetId}> (DMs disabled). Share this invite link: ${invite.url}`, Colors.WARNING));
                    }
                    return interaction.editReply(v2Reply(`${Emoji.JTC_INVITE || '✉️'} Invite sent to <@${targetId}>!`, Colors.SUCCESS));
                }

                case 'kick': {
                    if (targetId === member.id || targetId === channelData.owner_id) {
                        return interaction.editReply(v2Reply(`${Emoji.CROSS} You cannot kick yourself or the channel owner.`, Colors.ERROR));
                    }
                    const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);
                    if (!targetMember || targetMember.voice?.channelId !== voiceChannel.id) {
                        return interaction.editReply(v2Reply(`${Emoji.CROSS} That member is not currently in your voice channel.`, Colors.ERROR));
                    }
                    await targetMember.voice.disconnect('Kicked by channel owner');
                    return interaction.editReply(v2Reply(`${Emoji.JTC_KICK || '👢'} Kicked <@${targetId}> from the voice channel.`));
                }

                case 'region': {
                    const rtcRegion = targetId === 'null' ? null : targetId;
                    await voiceChannel.setRTCRegion(rtcRegion);
                    return interaction.editReply(v2Reply(`${Emoji.JTC_REGION || '🌐'} Set Voice Region to **${rtcRegion || 'Automatic'}**!`, Colors.SUCCESS));
                }

                case 'block': {
                    if (targetId === member.id || targetId === channelData.owner_id) {
                        return interaction.editReply(v2Reply(`${Emoji.CROSS} You cannot block yourself or the channel owner.`, Colors.ERROR));
                    }
                    await voiceChannel.permissionOverwrites.edit(targetId, { Connect: false, ViewChannel: false });
                    const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);
                    if (targetMember?.voice?.channelId === voiceChannel.id) {
                        await targetMember.voice.disconnect('Blocked by channel owner').catch(() => {});
                    }
                    const blocked = new Set(channelData.blocked_users || []);
                    blocked.add(targetId);
                    await client.tempVoice.updateChannel(voiceChannel.id, { blocked_users: Array.from(blocked) });
                    await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                    return interaction.editReply(v2Reply(`${Emoji.JTC_BLOCK || '⛔'} Blocked <@${targetId}> from accessing this voice channel!`, Colors.ERROR));
                }

                case 'unblock': {
                    await voiceChannel.permissionOverwrites.edit(targetId, { Connect: null, ViewChannel: null }).catch(() => {});
                    const blocked = new Set(channelData.blocked_users || []);
                    blocked.delete(targetId);
                    await client.tempVoice.updateChannel(voiceChannel.id, { blocked_users: Array.from(blocked) });
                    await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                    return interaction.editReply(v2Reply(`${Emoji.JTC_UNBLOCK || '✅'} Unblocked <@${targetId}>.`, Colors.SUCCESS));
                }

                case 'transfer': {
                    if (jtcConfig?.feature_transfer === 0) return interaction.editReply(v2Reply(`${Emoji.CROSS} Transfer is disabled in server JTC settings.`, Colors.ERROR));
                    const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);
                    if (!targetMember || targetMember.user.bot) {
                        return interaction.editReply(v2Reply(`${Emoji.CROSS} Cannot transfer channel ownership to a bot or invalid member.`, Colors.ERROR));
                    }
                    if (channelData.owner_id && channelData.owner_id !== targetId) {
                        await voiceChannel.permissionOverwrites.delete(channelData.owner_id).catch(() => {});
                    }
                    await client.tempVoice.updateChannel(voiceChannel.id, { owner_id: targetId });
                    await voiceChannel.permissionOverwrites.edit(targetId, {
                        ViewChannel: true, Connect: true, Speak: true, ManageChannels: true, MoveMembers: true, MuteMembers: true, DeafenMembers: true,
                    });
                    await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                    return interaction.editReply(v2Reply(`${Emoji.JTC_TRANSFER || '🔄'} **Ownership Transferred!** <@${targetId}> is now the owner of this temporary voice channel.`, Colors.SUCCESS));
                }
            }
        } catch (err) {
            Logger.error(`Error in JTC select menu ${action}`, err);
            return interaction.editReply(v2Reply(`${Emoji.CROSS} Failed to execute menu action: ${err.message}`, Colors.ERROR)).catch(() => {});
        }
    }

    if (!interaction.customId.startsWith('lyricflow_')) return;

    if (interaction.customId === 'lyricflow_noprefix_remove_select') {
        if (!isOwner(interaction.user.id)) {
            return interaction.reply({
                ...v2Reply(`${Emoji.CROSS} You do not have sufficient permissions to use this control panel.`, Colors.ERROR),
                flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral],
            }).catch(() => {});
        }
        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] }).catch(() => {});
        const targetId = interaction.values[0];
        const removed = await client.noPrefix.removeNoPrefix(targetId);
        const guilds = await client.noPrefix.getByType('guild');
        const users = await client.noPrefix.getByType('user');
        const panel = buildNoPrefixPanel({ guilds, users, client });
        await interaction.message.edit(panel).catch(() => {});
        return interaction.editReply(v2Reply(
            removed
                ? `${Emoji.CHECK} Revoked No-Prefix status from \`${targetId}\`.`
                : `${Emoji.CROSS} Target \`${targetId}\` was not found.`,
            removed ? Colors.SUCCESS : Colors.ERROR
        )).catch(() => {});
    }

    // Defer reply immediately to prevent Discord interaction 3-second timeout (Error 10062)
    const deferred = await interaction.deferReply({ flags: [MessageFlags.Ephemeral] }).then(() => true).catch(() => false);
    if (!deferred) return;

    const isQueuePageSelect = interaction.customId === 'lyricflow_queue_page_select';

    if (interaction.guild && !isQueuePageSelect) {
        const voiceCheck = checkSameChannel(interaction.member, interaction.guild);
        if (!voiceCheck.valid) {
            return interaction.editReply(v2Reply(voiceCheck.message, Colors.ERROR)).catch(() => {});
        }
    }

    const queue = client.music.getQueue(interaction.guildId);
    if (!queue || (!queue.current && !isQueuePageSelect)) {
        return interaction.editReply(v2Reply(`${Emoji.CROSS} Nothing is playing right now.`, Colors.ERROR)).catch(() => {});
    }

    const selectedValue = interaction.values[0];

    try {
        if (interaction.customId === ButtonIds.LOOP_SELECT) {
            queue.setLoop(selectedValue);
            await interaction.editReply(v2Reply(`${Emoji.CHECK} Loop mode set to **${selectedValue}**`)).catch(() => {});
            return;
        }

        if (interaction.customId === ButtonIds.AUTOPLAY_SELECT) {
            const enabled = queue.setAutoplay(selectedValue === 'on');
            await client.guildSettings.set(interaction.guildId, 'autoplay', enabled ? 1 : 0);
            await interaction.editReply(v2Reply(`${enabled ? Emoji.CHECK : Emoji.CROSS} Autoplay is now **${enabled ? 'enabled' : 'disabled'}**`)).catch(() => {});
            return;
        }

        if (interaction.customId === ButtonIds.FILTER_SELECT) {
            if (selectedValue === 'reset') {
                await AudioFilters.reset(queue.player);
                queue.activeFilter = null;
                await interaction.editReply(v2Reply(`${Emoji.CHECK} All audio filters have been reset.`, Colors.SUCCESS)).catch(() => {});
            } else {
                const preset = AudioFilters.getPreset(selectedValue);
                if (!preset) {
                    return interaction.editReply(v2Reply(`${Emoji.CROSS} Unknown filter.`, Colors.ERROR)).catch(() => {});
                }

                const applied = await AudioFilters.apply(queue.player, selectedValue);
                if (!applied) {
                    return interaction.editReply(v2Reply(`${Emoji.CROSS} Failed to apply filter.`, Colors.ERROR)).catch(() => {});
                }
                queue.activeFilter = selectedValue;
                await interaction.editReply(v2Reply(`${Emoji.FILTER} Applied **${preset.name}** ${preset.emoji} filter!`, Colors.SUCCESS)).catch(() => {});
            }
            await updateNowPlayingPanel(interaction, queue, client);
            return;
        }

        if (isQueuePageSelect) {
            const targetPage = parseInt(selectedValue.split('_').pop()) || 1;
            const panel = await buildQueuePanel(queue, targetPage);
            await interaction.message?.edit({ ...panel, attachments: [] }).catch(() => {});
            await interaction.editReply(v2Reply(`${Emoji.CHECK} Jumped to Queue Page **${targetPage}**`)).catch(() => {});
            return;
        }
    } catch (err) {
        Logger.error(`Select menu error: ${interaction.customId}`, err);
        await interaction.editReply(v2Reply(`${Emoji.CROSS} Failed to process selection.`, Colors.ERROR)).catch(() => {});
    }
}

function hasAttachmentPermissions(channel, client) {
    if (!channel || !channel.guild) return true;
    try {
        const userId = client?.user?.id;
        if (!userId) return true;
        const perms = channel.permissionsFor(userId);
        if (!perms) return false;
        return perms.has(PermissionsBitField.Flags.AttachFiles) && perms.has(PermissionsBitField.Flags.EmbedLinks);
    } catch {
        return false;
    }
}

async function updateNowPlayingPanel(interaction, queue, client) {
    if (!queue.current) return;

    if (!queue.nowPlayingMessage && interaction?.message?.author?.id === client?.user?.id) {
        queue.nowPlayingMessage = interaction.message;
    }

    await queue.updateNowPlayingPanel();
}

async function handleModalSubmit(interaction, client) {
    if (client.errorHandler?.isDuplicate(interaction.id)) return;
    const customId = interaction.customId;

    if (customId.startsWith('jtc_modal_')) {
        const deferred = await interaction.deferReply({ flags: [MessageFlags.Ephemeral] }).then(() => true).catch(() => false);
        if (!deferred) return;
        const member = interaction.member;

        if (customId === 'jtc_modal_setup_name' || customId === 'jtc_modal_setup_limit') {
            const isServerOwner = interaction.guild?.ownerId === interaction.user.id;
            const isBotOwner = isOwner(interaction.user.id);
            const hasManagerPerms = interaction.member?.permissions.has('Administrator')
                || interaction.member?.permissions.has('ManageChannels')
                || interaction.member?.permissions.has('ManageGuild');

            if (!isServerOwner && !hasManagerPerms && !isBotOwner) {
                return interaction.editReply(v2Reply(`${Emoji.CROSS} Insufficient permissions to update Join to Create setup.`, Colors.ERROR)).catch(() => {});
            }

            const existingConfig = client.tempVoice.getConfig(interaction.guildId);
            if (!existingConfig?.channel_id) {
                return interaction.editReply(v2Reply(`${Emoji.CROSS} Please select a Join to Create trigger channel first.`, Colors.ERROR)).catch(() => {});
            }

            if (customId === 'jtc_modal_setup_name') {
                const newFormat = interaction.fields.getTextInputValue('format_input')?.trim();
                if (!newFormat) {
                    return interaction.editReply(v2Reply(`${Emoji.CROSS} Name format cannot be empty.`, Colors.ERROR)).catch(() => {});
                }
                const config = await client.tempVoice.saveConfig(interaction.guildId, { name_format: newFormat });
                const setupPanel = buildTempVoiceSetupPanel({ guild: interaction.guild, config });
                await interaction.message?.edit(setupPanel).catch(() => {});
                return interaction.editReply(v2Reply(`${Emoji.CHECK || '✅'} Updated JTC default name format to: \`${newFormat}\``, Colors.SUCCESS));
            }

            const limitStr = interaction.fields.getTextInputValue('limit_input')?.trim();
            if (!/^\d+$/.test(limitStr || '')) {
                return interaction.editReply(v2Reply(`${Emoji.CROSS} Please enter a valid number between 0 and 99.`, Colors.ERROR));
            }
            const limit = parseInt(limitStr, 10);
            if (limit < 0 || limit > 99) {
                return interaction.editReply(v2Reply(`${Emoji.CROSS} Please enter a valid number between 0 and 99.`, Colors.ERROR));
            }
            const config = await client.tempVoice.saveConfig(interaction.guildId, { default_limit: limit });
            const setupPanel = buildTempVoiceSetupPanel({ guild: interaction.guild, config });
            await interaction.message?.edit(setupPanel).catch(() => {});
            return interaction.editReply(v2Reply(`${Emoji.CHECK || '✅'} Set default user limit to: **${limit === 0 ? 'Unlimited (0)' : limit}**`, Colors.SUCCESS));
        }

        const voiceChannel = member?.voice?.channel;
        if (!voiceChannel) {
            return interaction.editReply(v2Reply(`${Emoji.CROSS} You must be in your temporary voice channel to use this modal.`, Colors.ERROR));
        }
        const channelData = client.tempVoice.getChannel(voiceChannel.id);
        if (!channelData) {
            return interaction.editReply(v2Reply(`${Emoji.CROSS} Channel is not a registered temporary voice channel.`, Colors.ERROR));
        }
        if (!TempVoiceHandler.isAuthorized(member, channelData)) {
            return interaction.editReply(v2Reply(`${Emoji.CROSS} Only the channel owner or server managers can change channel settings.`, Colors.ERROR));
        }

        if (customId === 'jtc_modal_name') {
            const newName = interaction.fields.getTextInputValue('channel_name_input')?.trim();
            if (!newName) {
                return interaction.editReply(v2Reply(`${Emoji.CROSS} Channel name cannot be empty.`, Colors.ERROR));
            }
            try {
                await voiceChannel.setName(newName.slice(0, 100));
            } catch (err) {
                return interaction.editReply(v2Reply(`${Emoji.CROSS} Failed to rename channel: ${err?.message || 'Rate limited or missing permissions'}`, Colors.ERROR));
            }
            await TempVoiceHandler._updateControlPanel(voiceChannel, client);
            return interaction.editReply(v2Reply(`${Emoji.JTC_NAME || '✏️'} Renamed voice channel to: **${newName}**`, Colors.SUCCESS));
        }

        if (customId === 'jtc_modal_limit') {
            const limitStr = interaction.fields.getTextInputValue('user_limit_input')?.trim();
            if (!/^\d+$/.test(limitStr || '')) {
                return interaction.editReply(v2Reply(`${Emoji.CROSS} Please enter a valid number between 0 and 99.`, Colors.ERROR));
            }
            const limit = parseInt(limitStr, 10);
            if (limit < 0 || limit > 99) {
                return interaction.editReply(v2Reply(`${Emoji.CROSS} Please enter a valid number between 0 and 99.`, Colors.ERROR));
            }
            try {
                await voiceChannel.setUserLimit(limit);
            } catch (err) {
                return interaction.editReply(v2Reply(`${Emoji.CROSS} Failed to set user limit: ${err?.message || 'Missing permissions'}`, Colors.ERROR));
            }
            await TempVoiceHandler._updateControlPanel(voiceChannel, client);
            return interaction.editReply(v2Reply(`${Emoji.JTC_LIMIT || '👥'} Set user limit to: **${limit === 0 ? 'Unlimited' : limit}**`, Colors.SUCCESS));
        }
    }

    if (!customId.startsWith('lyricflow_bp_modal_')) return;

    const deferred = await interaction.deferReply({ flags: [MessageFlags.Ephemeral] }).then(() => true).catch(() => false);
    if (!deferred) return;

    const isBotOwner = isOwner(interaction.user.id);
    const isGuildPremium = client.premium ? client.premium.isPremium(interaction.guildId) : false;

    if (!isBotOwner) {
        const permCheck = checkProfileEditPermission(interaction.member, interaction.guild);
        if (!permCheck.valid) {
            return interaction.editReply(v2Reply(`${Emoji.CROSS} ${permCheck.message}`, Colors.ERROR)).catch(() => {});
        }
        if (!isGuildPremium) {
            return interaction.editReply(v2Reply(`${Emoji.CROSS} Customizing bot profile requires **LyricFlow Premium**.`, Colors.ERROR)).catch(() => {});
        }
    }

    try {
        if (customId === 'lyricflow_bp_modal_avatar') {
            const url = interaction.fields.getTextInputValue('url_input');
            await updateBotGuildProfile(client, interaction.guildId, { avatarUrl: url });
            const panel = await buildBotProfilePanel({ guild: interaction.guild, client, isPremium: isGuildPremium, isOwner: isBotOwner });
            await interaction.message?.edit(panel).catch(() => {});
            return interaction.editReply(v2Reply(`${Emoji.CHECK} **Server Avatar Updated!** Bot avatar successfully updated for this server.`, Colors.SUCCESS)).catch(() => {});
        }

        if (customId === 'lyricflow_bp_modal_banner') {
            const url = interaction.fields.getTextInputValue('url_input');
            await updateBotGuildProfile(client, interaction.guildId, { bannerUrl: url });
            const panel = await buildBotProfilePanel({ guild: interaction.guild, client, isPremium: isGuildPremium, isOwner: isBotOwner });
            await interaction.message?.edit(panel).catch(() => {});
            return interaction.editReply(v2Reply(`${Emoji.CHECK} **Server Banner Updated!** Bot banner successfully updated for this server.`, Colors.SUCCESS)).catch(() => {});
        }

        if (customId === 'lyricflow_bp_modal_bio') {
            const bioText = interaction.fields.getTextInputValue('bio_input');
            await updateBotGuildProfile(client, interaction.guildId, { bio: bioText });
            const panel = await buildBotProfilePanel({ guild: interaction.guild, client, isPremium: isGuildPremium, isOwner: isBotOwner });
            await interaction.message?.edit(panel).catch(() => {});
            return interaction.editReply(v2Reply(`${Emoji.CHECK} **Server Bio Updated!**\n> ${bioText}`, Colors.SUCCESS)).catch(() => {});
        }
    } catch (err) {
        Logger.error(`Modal submit error: ${customId}`, err);
        return interaction.editReply(v2Reply(`${Emoji.CROSS} Failed to update bot profile: ${err.message}`, Colors.ERROR)).catch(() => {});
    }
}

