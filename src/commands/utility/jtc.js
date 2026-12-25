import {
    SlashCommandBuilder,
    ChannelType,
    PermissionFlagsBits,
    MessageFlags,
} from 'discord.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply, v2ReplyCtx } from '../../utils/v2Reply.js';
import { isOwner } from '../../utils/validators.js';
import {
    buildTempVoiceControlPanel,
    buildTempVoiceControlPanelPayload,
    buildTempVoiceSetupPanel,
    buildTempVoiceStatusPanel,
    buildTempVoiceSettingsPanel,
} from '../../ui/TempVoicePanel.js';
import TempVoiceHandler from '../../tempvoice/TempVoiceHandler.js';

export default {
    data: new SlashCommandBuilder()
        .setName('jtc')
        .setDescription('Manage Join to Create temporary voice channel system')
        .addSubcommand((sub) =>
            sub
                .setName('settings')
                .setDescription('Configure per-server Join to Create settings (Server Owner / Managers only)')
                .addIntegerOption((opt) =>
                    opt
                        .setName('limit')
                        .setDescription('Default user limit for newly created channels (0 = unlimited)')
                        .setMinValue(0)
                        .setMaxValue(99)
                        .setRequired(false)
                )
                .addStringOption((opt) =>
                    opt
                        .setName('name')
                        .setDescription("Default name format (e.g. {user}'s Channel)")
                        .setRequired(false)
                )
                .addChannelOption((opt) =>
                    opt
                        .setName('channel')
                        .setDescription('Main Join to Create trigger voice channel')
                        .addChannelTypes(ChannelType.GuildVoice)
                        .setRequired(false)
                )
                .addChannelOption((opt) =>
                    opt
                        .setName('category')
                        .setDescription('Category to create temporary voice channels under')
                        .addChannelTypes(ChannelType.GuildCategory)
                        .setRequired(false)
                )
                .addBooleanOption((opt) =>
                    opt
                        .setName('locking')
                        .setDescription('Enable or disable channel locking feature')
                        .setRequired(false)
                )
                .addBooleanOption((opt) =>
                    opt
                        .setName('hiding')
                        .setDescription('Enable or disable channel hiding feature')
                        .setRequired(false)
                )
                .addBooleanOption((opt) =>
                    opt
                        .setName('claiming')
                        .setDescription('Enable or disable channel ownership claiming feature')
                        .setRequired(false)
                )
                .addBooleanOption((opt) =>
                    opt
                        .setName('transfer')
                        .setDescription('Enable or disable channel ownership transfer feature')
                        .setRequired(false)
                )
        )
        .addSubcommand((sub) =>
            sub
                .setName('setup')
                .setDescription('Configure Join to Create main channel, category, and defaults')
                .addChannelOption((opt) =>
                    opt
                        .setName('channel')
                        .setDescription('The main trigger Join to Create voice channel')
                        .addChannelTypes(ChannelType.GuildVoice)
                        .setRequired(true)
                )
                .addChannelOption((opt) =>
                    opt
                        .setName('category')
                        .setDescription('Category to create temporary voice channels under')
                        .addChannelTypes(ChannelType.GuildCategory)
                        .setRequired(false)
                )
                .addStringOption((opt) =>
                    opt
                        .setName('name')
                        .setDescription("Default name format (e.g. {user}'s Channel)")
                        .setRequired(false)
                )
                .addIntegerOption((opt) =>
                    opt
                        .setName('limit')
                        .setDescription('Default user limit (0 = unlimited)')
                        .setMinValue(0)
                        .setMaxValue(99)
                        .setRequired(false)
                )
        )
        .addSubcommand((sub) =>
            sub
                .setName('name')
                .setDescription('Rename your temporary voice channel')
                .addStringOption((opt) => opt.setName('name').setDescription('New channel name').setRequired(true))
        )
        .addSubcommand((sub) =>
            sub
                .setName('limit')
                .setDescription('Set user limit for your channel')
                .addIntegerOption((opt) => opt.setName('limit').setDescription('User limit (0-99)').setMinValue(0).setMaxValue(99).setRequired(true))
        )
        .addSubcommand((sub) => sub.setName('lock').setDescription('Lock your channel'))
        .addSubcommand((sub) => sub.setName('unlock').setDescription('Unlock your channel'))
        .addSubcommand((sub) => sub.setName('hide').setDescription('Hide your temporary voice channel'))
        .addSubcommand((sub) => sub.setName('unhide').setDescription('Make your temporary voice channel visible'))
        .addSubcommand((sub) => sub.setName('reset').setDescription('Reset and remove all Join to Create channels and configuration'))
        .addSubcommand((sub) => sub.setName('remove').setDescription('Remove all Join to Create channels and configuration'))
        .addSubcommand((sub) => sub.setName('claim').setDescription('Claim ownership of an unowned temporary voice channel'))
        .addSubcommand((sub) =>
            sub
                .setName('transfer')
                .setDescription('Transfer channel ownership to another user')
                .addUserOption((opt) => opt.setName('user').setDescription('Target user').setRequired(true))
        )
        .addSubcommand((sub) => sub.setName('delete').setDescription('Delete your temporary voice channel'))
        .addSubcommand((sub) =>
            sub
                .setName('trust')
                .setDescription('Trust a user to access your locked channel')
                .addUserOption((opt) => opt.setName('user').setDescription('User to trust').setRequired(true))
        )
        .addSubcommand((sub) =>
            sub
                .setName('untrust')
                .setDescription('Remove trusted status from a user')
                .addUserOption((opt) => opt.setName('user').setDescription('User to untrust').setRequired(true))
        )
        .addSubcommand((sub) =>
            sub
                .setName('block')
                .setDescription('Block a user from your channel')
                .addUserOption((opt) => opt.setName('user').setDescription('User to block').setRequired(true))
        )
        .addSubcommand((sub) =>
            sub
                .setName('unblock')
                .setDescription('Unblock a user from your channel')
                .addUserOption((opt) => opt.setName('user').setDescription('User to unblock').setRequired(true))
        )
        .addSubcommand((sub) =>
            sub
                .setName('kick')
                .setDescription('Kick a member from your temporary voice channel')
                .addUserOption((opt) => opt.setName('user').setDescription('Member to kick').setRequired(true))
        ),

    aliases: ['tempvoice', 'setup-jtc', 'jtcsetup', 'j2c', 'j2csetup', 'jtc-settings', 'jtcsettings', 'j2csettings'],
    category: 'utility',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const subcommand = interaction.options.getSubcommand();
        return this.processCommand(interaction, subcommand, client, true);
    },

    async prefixExecute(message, args, client) {
        const firstArg = args[0]?.toLowerCase() || 'status';
        return this.processCommand(message, firstArg, client, false, args);
    },

    async processCommand(ctx, subcommand, client, isSlash, rawArgs = []) {
        const guild = ctx.guild;
        const member = ctx.member;

        const isServerOwner = guild.ownerId === member.id;
        const isBotOwner = isOwner(member.id);
        const hasManagerPerms = member.permissions.has(PermissionFlagsBits.ManageChannels)
            || member.permissions.has(PermissionFlagsBits.ManageGuild)
            || member.permissions.has(PermissionFlagsBits.Administrator);

        const canManageJtc = isServerOwner || hasManagerPerms || isBotOwner;

        // ─── SUBCOMMAND: SETTINGS / CONFIG ──────────────────────────────────
        if (subcommand === 'settings' || subcommand === 'config' || subcommand === 'jtc-settings' || subcommand === 'jtcsettings') {
            if (!canManageJtc) {
                return v2ReplyCtx(
                    ctx,
                    isSlash,
                    `${Emoji.CROSS} **Insufficient Permissions!**\nOnly the **Server Owner** (<@${guild.ownerId}>) or members with **Manage Channels**, **Manage Server**, or **Administrator** permissions can configure Join to Create settings.`,
                    Colors.ERROR,
                    true
                );
            }

            let limit, name, category, channel, locking, hiding, claiming, transfer;

            if (isSlash) {
                limit = ctx.options.getInteger('limit');
                name = ctx.options.getString('name');
                category = ctx.options.getChannel('category');
                channel = ctx.options.getChannel('channel');
                locking = ctx.options.getBoolean('locking');
                hiding = ctx.options.getBoolean('hiding');
                claiming = ctx.options.getBoolean('claiming');
                transfer = ctx.options.getBoolean('transfer');
            } else {
                if (rawArgs[1]?.toLowerCase() === 'limit' && rawArgs[2]) {
                    const parsedLimit = parseInt(rawArgs[2], 10);
                    if (!isNaN(parsedLimit) && parsedLimit >= 0 && parsedLimit <= 99) {
                        limit = parsedLimit;
                    }
                } else if (rawArgs[1]?.toLowerCase() === 'name' && rawArgs[2]) {
                    name = rawArgs.slice(2).join(' ');
                }
            }

            const current = client.tempVoice.getConfig(guild.id) || {};
            const updates = {};

            if (limit !== null && limit !== undefined) updates.default_limit = limit;
            if (name) updates.name_format = name;
            if (category) updates.category_id = category.id;
            if (channel) updates.channel_id = channel.id;
            if (locking !== null && locking !== undefined) updates.feature_locking = locking ? 1 : 0;
            if (hiding !== null && hiding !== undefined) updates.feature_hiding = hiding ? 1 : 0;
            if (claiming !== null && claiming !== undefined) updates.feature_claiming = claiming ? 1 : 0;
            if (transfer !== null && transfer !== undefined) updates.feature_transfer = transfer ? 1 : 0;

            let savedConfig = current;
            if (Object.keys(updates).length > 0) {
                savedConfig = client.tempVoice.saveConfig(guild.id, updates);
            }

            const settingsPanel = buildTempVoiceSettingsPanel({ guild, config: savedConfig });
            return ctx.reply(settingsPanel);
        }

        // ─── SUBCOMMAND: SETUP ───────────────────────────────────────────────
        if (subcommand === 'setup') {
            if (!canManageJtc) {
                return v2ReplyCtx(
                    ctx,
                    isSlash,
                    `${Emoji.CROSS} **Insufficient Permissions!**\nYou need **Server Owner**, **Manage Channels**, **Manage Server**, or **Administrator** permissions to configure Join to Create.`,
                    Colors.ERROR,
                    true
                );
            }

            // Automatic 1-Click Setup option via prefix: -jtc setup auto
            if (!isSlash && rawArgs[1]?.toLowerCase() === 'auto') {
                const currentConfig = client.tempVoice.getConfig(guild.id);
                if (currentConfig?.channel_id && guild.channels.cache.has(currentConfig.channel_id)) {
                    return v2ReplyCtx(
                        ctx,
                        isSlash,
                        `${Emoji.CROSS} **Join to Create is Already Setup!**\nJoin to Create is already active in your server (<#${currentConfig.channel_id}>).\nTo reset or delete the existing setup, click **Reset Setup** or run \`-j2c reset\`.`,
                        Colors.ERROR,
                        true
                    );
                }

                const category = await guild.channels.create({ name: '🔊 Temp Voice', type: ChannelType.GuildCategory }).catch(() => null);
                const controlChannel = await guild.channels.create({ name: '💬-master-control', type: ChannelType.GuildText, parent: category?.id, topic: 'Join to Create Master Control Panel' }).catch(() => null);
                const triggerChannel = await guild.channels.create({ name: '➕ Join to Create', type: ChannelType.GuildVoice, parent: category?.id, userLimit: 0 }).catch(() => null);

                const savedConfig = client.tempVoice.saveConfig(guild.id, {
                    channel_id: triggerChannel?.id || null,
                    category_id: category?.id || null,
                    control_channel_id: controlChannel?.id || null,
                    default_limit: 0,
                    name_format: "{user}'s Channel",
                });

                if (controlChannel) {
                    const masterPanel = await buildTempVoiceControlPanelPayload({ guild });
                    await controlChannel.send(masterPanel).catch(() => {});
                }

                const setupPanel = buildTempVoiceSetupPanel({ guild, config: savedConfig });
                return ctx.reply(setupPanel);
            }

            let triggerChannel, categoryChannel, nameFormat, userLimit;

            if (isSlash) {
                triggerChannel = ctx.options.getChannel('channel');
                categoryChannel = ctx.options.getChannel('category');
                nameFormat = ctx.options.getString('name');
                userLimit = ctx.options.getInteger('limit');
            } else {
                // Prefix parsing: -jtc setup <#channel> [category_id]
                const channelMention = rawArgs[1];
                const channelId = channelMention?.replace(/[<#@!>]/g, '');
                triggerChannel = guild.channels.cache.get(channelId);

                if (!triggerChannel || triggerChannel.type !== ChannelType.GuildVoice) {
                    const currentConfig = client.tempVoice.getConfig(guild.id);
                    const panel = buildTempVoiceSetupPanel({ guild, config: currentConfig });
                    return ctx.reply(panel);
                }
            }

            const savedConfig = client.tempVoice.saveConfig(guild.id, {
                channel_id: triggerChannel.id,
                category_id: categoryChannel?.id || triggerChannel.parentId || null,
                name_format: nameFormat || "{user}'s Channel",
                default_limit: userLimit ?? 5,
            });

            const setupPanel = buildTempVoiceSetupPanel({ guild, config: savedConfig });
            return ctx.reply(setupPanel);
        }

        // ─── SUBCOMMAND: RESET / REMOVE ────────────────────────────────────
        if (subcommand === 'reset' || subcommand === 'remove' || subcommand === 'resetsetup') {
            if (!canManageJtc) {
                return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} You need **Server Owner**, **Manage Channels**, **Manage Server**, or **Administrator** permission to reset Join to Create setup.`, Colors.ERROR, true);
            }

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
                    if (cat) await cat.delete('JTC system reset').catch(() => {});
                }
                client.tempVoice.deleteConfig(guild.id);
            }

            return v2ReplyCtx(ctx, isSlash, `${Emoji.CHECK || '✅'} **Join to Create System Reset Successfully!**\nAll Join to Create channels and database configurations have been removed from your server.`, Colors.SUCCESS);
        }

        // ─── SUBCOMMAND: STATUS / DEFAULT / CHECK ─────────────────────────
        if (subcommand === 'status' || subcommand === 'check' || subcommand === 'info' || !subcommand) {
            if (!canManageJtc) {
                return v2ReplyCtx(
                    ctx,
                    isSlash,
                    `${Emoji.CROSS} **Insufficient Permissions!**\nYou need **Server Owner**, **Administrator**, **Manage Server**, or **Manage Channels** permission to check Join to Create setup status.`,
                    Colors.ERROR,
                    true
                );
            }
            const config = client.tempVoice.getConfig(guild.id);
            const statusPanel = buildTempVoiceStatusPanel({ guild, config });
            return ctx.reply(statusPanel);
        }
        const voiceChannel = member.voice?.channel;
        if (!voiceChannel) {
            return v2ReplyCtx(
                ctx,
                isSlash,
                `${Emoji.CROSS} **You are not connected to a voice channel!**\nPlease join your temporary voice channel to use the control panel.`,
                Colors.ERROR,
                true
            );
        }

        const channelData = client.tempVoice.getChannel(voiceChannel.id);
        if (!channelData) {
            return v2ReplyCtx(
                ctx,
                isSlash,
                `${Emoji.CROSS} **Invalid Voice Channel!**\n<#${voiceChannel.id}> is not a registered temporary voice channel.`,
                Colors.ERROR,
                true
            );
        }

        if (subcommand === 'claim') {
            return TempVoiceHandler.handleClaim(ctx, voiceChannel, channelData, client);
        }

        if (!TempVoiceHandler.isAuthorized(member, channelData)) {
            return v2ReplyCtx(
                ctx,
                isSlash,
                `${Emoji.CROSS} **Insufficient Permissions!**\nOnly the channel owner (<@${channelData.owner_id}>) or server managers can use this control panel.`,
                Colors.ERROR,
                true
            );
        }

        switch (subcommand) {
            case 'name': {
                const newName = isSlash ? ctx.options.getString('name') : rawArgs.slice(1).join(' ');
                if (!newName) return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} Please specify a new channel name.`, Colors.ERROR, true);
                await voiceChannel.setName(newName).catch(() => {});
                await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_NAME || '✏️'} Renamed channel to: **${newName}**`);
            }

            case 'limit': {
                const limitVal = isSlash ? ctx.options.getInteger('limit') : parseInt(rawArgs[1], 10);
                if (isNaN(limitVal) || limitVal < 0 || limitVal > 99) return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} Please specify a valid limit between 0 and 99.`, Colors.ERROR, true);
                await voiceChannel.setUserLimit(limitVal).catch(() => {});
                await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_LIMIT || '👥'} Set user limit to: **${limitVal === 0 ? 'Unlimited' : limitVal}**`);
            }

            case 'lock': {
                await voiceChannel.permissionOverwrites.edit(guild.id, { Connect: false });
                client.tempVoice.updateChannel(voiceChannel.id, { is_locked: true });
                await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_LOCK || '🔒'} Channel is now **Locked**.`);
            }

            case 'unlock': {
                await voiceChannel.permissionOverwrites.edit(guild.id, { Connect: true });
                client.tempVoice.updateChannel(voiceChannel.id, { is_locked: false });
                await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_UNLOCK || '🔓'} Channel is now **Unlocked**.`);
            }

            case 'hide': {
                await voiceChannel.permissionOverwrites.edit(guild.id, { ViewChannel: false });
                client.tempVoice.updateChannel(voiceChannel.id, { is_hidden: true });
                await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_HIDE || '👁️‍🗨️'} Channel is now **Hidden**.`);
            }

            case 'unhide': {
                await voiceChannel.permissionOverwrites.edit(guild.id, { ViewChannel: true });
                client.tempVoice.updateChannel(voiceChannel.id, { is_hidden: false });
                await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_UNHIDE || '👁️'} Channel is now **Visible**.`);
            }

            case 'delete': {
                client.tempVoice.unregisterChannel(voiceChannel.id);
                await voiceChannel.delete('Temp voice manually deleted').catch(() => {});
                return v2ReplyCtx(ctx, isSlash, `${Emoji.CHECK || '✅'} Temporary voice channel deleted.`);
            }

            case 'trust':
            case 'untrust':
            case 'block':
            case 'unblock':
            case 'kick':
            case 'transfer': {
                const targetUser = isSlash ? ctx.options.getUser('user') : ctx.mentions?.users?.first();
                if (!targetUser) return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} Please mention or select a target user.`, Colors.ERROR, true);

                if (subcommand === 'trust') {
                    await voiceChannel.permissionOverwrites.edit(targetUser.id, { Connect: true, Speak: true, ViewChannel: true });
                    return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_TRUST || '🛡️'} Granted trusted access to <@${targetUser.id}>.`);
                }
                if (subcommand === 'untrust') {
                    await voiceChannel.permissionOverwrites.delete(targetUser.id).catch(() => {});
                    return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_UNTRUST || '🚫'} Removed trusted status from <@${targetUser.id}>.`);
                }
                if (subcommand === 'block') {
                    await voiceChannel.permissionOverwrites.edit(targetUser.id, { Connect: false, ViewChannel: false });
                    const targetMem = voiceChannel.members.get(targetUser.id);
                    if (targetMem) await targetMem.voice.disconnect('Blocked').catch(() => {});
                    return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_BLOCK || '⛔'} Blocked <@${targetUser.id}> from this channel.`);
                }
                if (subcommand === 'unblock') {
                    await voiceChannel.permissionOverwrites.delete(targetUser.id).catch(() => {});
                    return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_UNBLOCK || '✅'} Unblocked <@${targetUser.id}>.`);
                }
                if (subcommand === 'kick') {
                    const targetMem = voiceChannel.members.get(targetUser.id);
                    if (!targetMem) return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} User is not in your voice channel.`, Colors.ERROR, true);
                    await targetMem.voice.disconnect('Kicked by owner').catch(() => {});
                    return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_KICK || '👢'} Kicked <@${targetUser.id}> from the channel.`);
                }
                if (subcommand === 'transfer') {
                    client.tempVoice.updateChannel(voiceChannel.id, { owner_id: targetUser.id });
                    await voiceChannel.permissionOverwrites.edit(targetUser.id, {
                        ViewChannel: true, Connect: true, Speak: true, ManageChannels: true, MoveMembers: true, MuteMembers: true, DeafenMembers: true,
                    });
                    await TempVoiceHandler._updateControlPanel(voiceChannel, client);
                    return v2ReplyCtx(ctx, isSlash, `${Emoji.JTC_TRANSFER || '🔄'} Transferred channel ownership to <@${targetUser.id}>.`);
                }
                break;
            }
        }
    }
};
