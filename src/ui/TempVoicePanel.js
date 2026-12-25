import {
    ContainerBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    ChannelSelectMenuBuilder,
    ChannelType,
    MessageFlags,
    AttachmentBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
} from 'discord.js';
import { Emoji, safeEmoji } from '../utils/constants.js';
import { generateTempVoiceCard } from './TempVoiceCard.js';

/**
 * Build the Join to Create Status & Setup Guide Panel (Components V2)
 * Displayed when user runs -jtc or -j2c command
 * @param {object} options
 * @param {import('discord.js').Guild} options.guild
 * @param {object|null} options.config
 * @returns {{ components: Array, flags: number }}
 */
export function buildTempVoiceStatusPanel({ guild, config }) {
    const container = new ContainerBuilder();

    const isSetup = Boolean(config?.channel_id && guild?.channels?.cache?.has(config.channel_id));
    const statusBadge = isSetup ? `${Emoji.TICK || '🟢'} **Configured & Active**` : `${Emoji.CROSS || '🔴'} **Not Configured**`;

    const triggerChannel = config?.channel_id ? `<#${config.channel_id}>` : '`Not Configured`';
    const category = config?.category_id ? `<#${config.category_id}>` : '`Same Category`';
    const controlChannel = config?.control_channel_id ? `<#${config.control_channel_id}>` : '`Not Configured`';
    const defaultLimit = !config?.default_limit || config?.default_limit === 0 ? '∞ Infinity' : `${config.default_limit} users`;

    const guildIcon = guild?.iconURL?.({ extension: 'png', size: 256 })
        || 'https://cdn.discordapp.com/embed/avatars/0.png';

    const headerSection = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `## ${Emoji.JTC_VOICE || '🔊'} **Join to Create System Status** ${Emoji.SPARKLE || '✨'}\n\n` +
                `System Status: ${statusBadge}`
            )
        )
        .setThumbnailAccessory(
            new ThumbnailBuilder().setURL(guildIcon)
        );

    container.addSectionComponents(headerSection);
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `### ${Emoji.JTC_SETTINGS || '⚙️'} **Current System Setup**\n` +
            `${Emoji.DOT || '•'} **Join to Create Channel:** ${triggerChannel}\n` +
            `${Emoji.DOT || '•'} **Temp Category:** ${category}\n` +
            `${Emoji.DOT || '•'} **Control Panel Channel:** ${controlChannel}\n` +
            `${Emoji.DOT || '•'} **Default User Limit:** \`${defaultLimit}\`\n\n` +
            `### 📖 **How to Setup & Use Join to Create:**\n` +
            `${Emoji.DOT || '•'} **Quick Setup:** Run \`-j2c setup auto\` to setup Join to Create instantly.\n` +
            `${Emoji.DOT || '•'} **Join Voice Channel:** Join the **➕ Join to Create** voice channel to get your private temp channel.\n` +
            `${Emoji.DOT || '•'} **Control Your VC:** Use the Master Control Panel in **💬-master-control** to rename, lock, or manage your channel!`
        )
    );

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

/**
 * Build the Master Join to Create Control Panel (Components V2)
 * Central global control panel used by all temporary voice channel owners
 * @param {object} options
 * @param {import('discord.js').Guild} [options.guild]
 * @param {import('discord.js').VoiceChannel} [options.channel]
 * @param {object} [options.channelData]
 * @param {import('discord.js').User|import('discord.js').GuildMember} [options.owner]
 * @param {boolean} [options.hasCanvas]
 * @returns {{ components: Array, flags: number }}
 */
export function buildTempVoiceControlPanel({ guild, channel, channelData, owner, hasCanvas = false } = {}) {
    const container = new ContainerBuilder();

    const guildIcon = guild?.iconURL?.({ extension: 'png', size: 256 })
        || channel?.guild?.iconURL?.({ extension: 'png', size: 256 })
        || 'https://cdn.discordapp.com/embed/avatars/0.png';

    const headerSection = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `## ${Emoji.JTC_VOICE || '🔊'} **Temp Voice Master Control Panel** ${Emoji.SPARKLE || '✨'}\n\n` +
                `Join your temporary voice channel and click any button below to manage your channel!`
            )
        )
        .setThumbnailAccessory(
            new ThumbnailBuilder().setURL(guildIcon)
        );

    container.addSectionComponents(headerSection);

    // Connected Channel Info (if member is connected to VC)
    if (channel) {
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `### ${Emoji.INFO || '📌'} **Connected Channel Info**\n` +
                `${Emoji.DOT || '•'} **Channel:** \`${channel.name}\` (<#${channel.id}>)\n` +
                `${Emoji.DOT || '•'} **Owner:** <@${owner?.id || channelData?.owner_id}>\n` +
                `${Emoji.DOT || '•'} **User Limit:** \`${channel.userLimit === 0 ? '∞ Infinity' : channel.userLimit}\``
            )
        );
    }

    // Embed Canvas Button Guide Card inside V2 Container Media Gallery AFTER header section
    if (hasCanvas) {
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
        const mediaGallery = new MediaGalleryBuilder().addItems(
            new MediaGalleryItemBuilder().setURL('attachment://tempvoice_master_guide.png')
        );
        container.addMediaGalleryComponents(mediaGallery);
    }

    // Helper for creating standard styled emoji-only buttons with safe emoji
    const createBtn = (id, style, emojiStr) => {
        const btn = new ButtonBuilder()
            .setCustomId(`jtc_btn_${id}`)
            .setStyle(style);
        const parsed = safeEmoji(emojiStr);
        if (parsed) btn.setEmoji(parsed);
        return btn;
    };

    // Row 1: Channel Setup & Privacy
    const row1 = new ActionRowBuilder().addComponents(
        createBtn('name', ButtonStyle.Secondary, Emoji.JTC_NAME || '✏️'),
        createBtn('limit', ButtonStyle.Secondary, Emoji.JTC_LIMIT || '👥'),
        createBtn('privacy', ButtonStyle.Success, Emoji.JTC_PRIVACY || '🔒'),
        createBtn('waitingroom', ButtonStyle.Secondary, Emoji.JTC_WAITINGROOM || '⏳'),
        createBtn('chat', ButtonStyle.Secondary, Emoji.JTC_CHAT || '💬')
    );

    // Row 2: Access & Moderation
    const row2 = new ActionRowBuilder().addComponents(
        createBtn('trust', ButtonStyle.Success, Emoji.JTC_TRUST || '🛡️'),
        createBtn('untrust', ButtonStyle.Secondary, Emoji.JTC_UNTRUST || '🚫'),
        createBtn('invite', ButtonStyle.Primary, Emoji.JTC_INVITE || '✉️'),
        createBtn('kick', ButtonStyle.Danger, Emoji.JTC_KICK || '👢'),
        createBtn('region', ButtonStyle.Secondary, Emoji.JTC_REGION || '🌐')
    );

    // Row 3: Security & Management
    const row3 = new ActionRowBuilder().addComponents(
        createBtn('block', ButtonStyle.Danger, Emoji.JTC_BLOCK || '⛔'),
        createBtn('unblock', ButtonStyle.Secondary, Emoji.JTC_UNBLOCK || '✅'),
        createBtn('claim', ButtonStyle.Primary, Emoji.JTC_CLAIM || '👑'),
        createBtn('transfer', ButtonStyle.Secondary, Emoji.JTC_TRANSFER || '🔄'),
        createBtn('delete', ButtonStyle.Danger, Emoji.JTC_DELETE || '🗑️')
    );

    // Master panel buttons rendered outside container
    return {
        components: [container, row1, row2, row3],
        flags: MessageFlags.IsComponentsV2,
    };
}

/**
 * Build Master Control Panel payload WITH generated HD Canvas button guide card attachment
 * @param {object} options
 * @returns {Promise<object>} Message payload with components & canvas attachment
 */
export async function buildTempVoiceControlPanelPayload(options = {}) {
    try {
        const cardBuffer = await generateTempVoiceCard({
            guildName: options.guild?.name || 'Discord Server',
            guildIcon: options.guild?.iconURL?.({ extension: 'png', size: 256 }),
        });
        const attachment = new AttachmentBuilder(cardBuffer, { name: 'tempvoice_master_guide.png' });
        const basePayload = buildTempVoiceControlPanel({ ...options, hasCanvas: true });
        return {
            ...basePayload,
            files: [attachment],
        };
    } catch (err) {
        console.error('Failed to generate Temp Voice Canvas card:', err);
        return buildTempVoiceControlPanel(options);
    }
}

/**
 * Build the Join to Create Setup & Config Panel (Components V2)
 * @param {object} options
 * @param {import('discord.js').Guild} options.guild
 * @param {object|null} options.config
 * @returns {{ components: Array, flags: number }}
 */
export function buildTempVoiceSetupPanel({ guild, config }) {
    const container = new ContainerBuilder();

    const isSetup = Boolean(config?.channel_id && guild?.channels?.cache?.has(config.channel_id));
    const triggerChannel = config?.channel_id ? `<#${config.channel_id}>` : '`Not Configured`';
    const category = config?.category_id ? `<#${config.category_id}>` : '`Same Category`';
    const controlChannel = config?.control_channel_id ? `<#${config.control_channel_id}>` : '`Not Configured`';
    const nameFormat = config?.name_format || "{user}'s Channel";
    const defaultLimit = !config?.default_limit || config?.default_limit === 0 ? '∞ Infinity' : `${config.default_limit} users`;

    const toggles = [
        `Hiding: ${config?.feature_hiding !== 0 ? (Emoji.TICK || '✅') : (Emoji.CROSS || '❌')}`,
        `Locking: ${config?.feature_locking !== 0 ? (Emoji.TICK || '✅') : (Emoji.CROSS || '❌')}`,
        `Claiming: ${config?.feature_claiming !== 0 ? (Emoji.TICK || '✅') : (Emoji.CROSS || '❌')}`,
        `Transfer: ${config?.feature_transfer !== 0 ? (Emoji.TICK || '✅') : (Emoji.CROSS || '❌')}`,
        `Auto-Delete: ${config?.feature_delete_empty !== 0 ? (Emoji.TICK || '✅') : (Emoji.CROSS || '❌')}`,
    ].join(' • ');

    const guildIcon = guild?.iconURL?.({ extension: 'png', size: 256 })
        || 'https://cdn.discordapp.com/embed/avatars/0.png';

    const headerSection = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `## ${Emoji.JTC_VOICE || '🔊'} **Join to Create System Setup** ${Emoji.JTC_SETTINGS || '⚙️'}\n\n` +
                `Choose **Automatic Setup** to instantly generate category, channels & control panel, or configure manually below.`
            )
        )
        .setThumbnailAccessory(
            new ThumbnailBuilder().setURL(guildIcon)
        );

    container.addSectionComponents(headerSection);
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `### ${Emoji.JTC_SETTINGS || '⚙️'} **Current Configuration**\n` +
            `${Emoji.DOT || '•'} **Join to Create Channel:** ${triggerChannel}\n` +
            `${Emoji.DOT || '•'} **Temp Category:** ${category}\n` +
            `${Emoji.DOT || '•'} **Control Panel Channel:** ${controlChannel}\n` +
            `${Emoji.DOT || '•'} **Name Format:** \`${nameFormat}\`\n` +
            `${Emoji.DOT || '•'} **Default User Limit:** \`${defaultLimit}\`\n` +
            `${Emoji.DOT || '•'} **Feature Toggles:** ${toggles}`
        )
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    // Setup Mode Row (Automatic vs Manual Setup & Reset)
    const setupModeRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('jtc_setup_btn_auto').setLabel('Automatic 1-Click Setup').setStyle(ButtonStyle.Success).setEmoji(safeEmoji(Emoji.JTC_SETTINGS || '⚙️')).setDisabled(isSetup),
        new ButtonBuilder().setCustomId('jtc_setup_btn_name').setLabel('Name Format').setStyle(ButtonStyle.Secondary).setEmoji(safeEmoji(Emoji.JTC_NAME || '✏️')),
        new ButtonBuilder().setCustomId('jtc_setup_btn_postpanel').setLabel('Send Master Control Panel').setStyle(ButtonStyle.Secondary).setEmoji(safeEmoji(Emoji.JTC_CHAT || '💬')),
        new ButtonBuilder().setCustomId('jtc_setup_btn_reset').setLabel('Reset Setup').setStyle(ButtonStyle.Danger).setEmoji(safeEmoji(Emoji.JTC_DELETE || '🗑️')).setDisabled(!isSetup)
    );

    // Interactive Channel Dropdown for JTC Trigger VC
    const channelSelectRow = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId('jtc_setup_select_channel')
            .setPlaceholder('Select Join to Create Trigger Voice Channel...')
            .setChannelTypes(ChannelType.GuildVoice)
            .setMaxValues(1)
    );

    // Interactive Category Dropdown for Temp Channels
    const categorySelectRow = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId('jtc_setup_select_category')
            .setPlaceholder('Select Temp Channel Destination Category...')
            .setChannelTypes(ChannelType.GuildCategory)
            .setMaxValues(1)
    );

    // Interactive Text Channel Dropdown for Master Control Panel
    const controlSelectRow = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId('jtc_setup_select_control_channel')
            .setPlaceholder('Select Master Control Panel Text Channel...')
            .setChannelTypes(ChannelType.GuildText)
            .setMaxValues(1)
    );

    container.addActionRowComponents(setupModeRow);
    container.addActionRowComponents(channelSelectRow);
    container.addActionRowComponents(categorySelectRow);
    container.addActionRowComponents(controlSelectRow);

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

/**
 * Build the Server-Specific Join to Create Settings Panel (Components V2)
 * Restricted to Server Owners, Manage Channels, Manage Server, or Administrators
 * @param {object} options
 * @param {import('discord.js').Guild} options.guild
 * @param {object|null} options.config
 * @returns {{ components: Array, flags: number }}
 */
export function buildTempVoiceSettingsPanel({ guild, config }) {
    const container = new ContainerBuilder();

    const triggerChannel = config?.channel_id ? `<#${config.channel_id}>` : '`Not Configured`';
    const category = config?.category_id ? `<#${config.category_id}>` : '`Same Category`';
    const controlChannel = config?.control_channel_id ? `<#${config.control_channel_id}>` : '`Not Configured`';
    const nameFormat = config?.name_format || "{user}'s Channel";
    const defaultLimit = (!config?.default_limit || config?.default_limit === 0) ? '0 (Unlimited)' : `${config.default_limit} Members`;

    const featureStatus = (enabled) => enabled !== 0 ? `${Emoji.TICK || '✅'} **Enabled**` : `${Emoji.CROSS || '❌'} **Disabled**`;

    const guildIcon = guild?.iconURL?.({ extension: 'png', size: 256 })
        || 'https://cdn.discordapp.com/embed/avatars/0.png';

    const headerSection = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `## ${Emoji.JTC_SETTINGS || '⚙️'} **Join to Create — Server Settings** ${Emoji.SPARKLE || '✨'}\n\n` +
                `Configure per-server Join to Create defaults and system feature permissions.\n` +
                `*Authorized to Server Owner & Managers (` +
                `${Emoji.JTC_OWNER || '👑'} Owner / Manage Channels / Manage Server / Admin)*`
            )
        )
        .setThumbnailAccessory(
            new ThumbnailBuilder().setURL(guildIcon)
        );

    container.addSectionComponents(headerSection);
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `### ${Emoji.INFO} **System Configuration**\n` +
            `${Emoji.DOT || '•'} **Trigger Voice Channel:** ${triggerChannel}\n` +
            `${Emoji.DOT || '•'} **Category Destination:** ${category}\n` +
            `${Emoji.DOT || '•'} **Master Control Channel:** ${controlChannel}\n` +
            `${Emoji.DOT || '•'} **Default Channel Name Format:** \`${nameFormat}\`\n` +
            `${Emoji.DOT || '•'} **Default User Limit:** \`${defaultLimit}\`\n\n` +
            `### ${Emoji.WARNING} **System Feature Toggles**\n` +
            `${Emoji.DOT || '•'} **Channel Hiding:** ${featureStatus(config?.feature_hiding)}\n` +
            `${Emoji.DOT || '•'} **Channel Locking:** ${featureStatus(config?.feature_locking)}\n` +
            `${Emoji.DOT || '•'} **Ownership Claiming:** ${featureStatus(config?.feature_claiming)}\n` +
            `${Emoji.DOT || '•'} **Ownership Transfer:** ${featureStatus(config?.feature_transfer)}\n` +
            `${Emoji.DOT || '•'} **Auto-Delete Empty Channels:** ${featureStatus(config?.feature_delete_empty)}`
        )
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    // Feature Toggle Select Menu (All features ON / OFF)
    const isHidingOn = config?.feature_hiding !== 0;
    const isLockingOn = config?.feature_locking !== 0;
    const isClaimingOn = config?.feature_claiming !== 0;
    const isTransferOn = config?.feature_transfer !== 0;
    const isDeleteEmptyOn = config?.feature_delete_empty !== 0;

    const featureToggleMenu = new StringSelectMenuBuilder()
        .setCustomId('jtc_settings_select_toggle_feature')
        .setPlaceholder('⚙️ Select a Feature to Toggle ON / OFF...')
        .addOptions(
            new StringSelectMenuOptionBuilder()
                .setLabel('Channel Hiding')
                .setValue('hiding')
                .setEmoji(safeEmoji(isHidingOn ? (Emoji.TICK || Emoji.CHECK || '✅') : (Emoji.CROSS || '❌')))
                .setDescription(`Status: ${isHidingOn ? 'Enabled (ON)' : 'Disabled (OFF)'}`),
            new StringSelectMenuOptionBuilder()
                .setLabel('Channel Locking')
                .setValue('locking')
                .setEmoji(safeEmoji(isLockingOn ? (Emoji.TICK || Emoji.CHECK || '✅') : (Emoji.CROSS || '❌')))
                .setDescription(`Status: ${isLockingOn ? 'Enabled (ON)' : 'Disabled (OFF)'}`),
            new StringSelectMenuOptionBuilder()
                .setLabel('Ownership Claiming')
                .setValue('claiming')
                .setEmoji(safeEmoji(isClaimingOn ? (Emoji.TICK || Emoji.CHECK || '✅') : (Emoji.CROSS || '❌')))
                .setDescription(`Status: ${isClaimingOn ? 'Enabled (ON)' : 'Disabled (OFF)'}`),
            new StringSelectMenuOptionBuilder()
                .setLabel('Ownership Transfer')
                .setValue('transfer')
                .setEmoji(safeEmoji(isTransferOn ? (Emoji.TICK || Emoji.CHECK || '✅') : (Emoji.CROSS || '❌')))
                .setDescription(`Status: ${isTransferOn ? 'Enabled (ON)' : 'Disabled (OFF)'}`),
            new StringSelectMenuOptionBuilder()
                .setLabel('Auto-Delete Empty Channels')
                .setValue('delete_empty')
                .setEmoji(safeEmoji(isDeleteEmptyOn ? (Emoji.TICK || Emoji.CHECK || '✅') : (Emoji.CROSS || '❌')))
                .setDescription(`Status: ${isDeleteEmptyOn ? 'Enabled (ON)' : 'Disabled (OFF)'}`)
        );

    container.addActionRowComponents(new ActionRowBuilder().addComponents(featureToggleMenu));

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

