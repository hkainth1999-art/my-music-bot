import {
    ContainerBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
} from 'discord.js';
import { Emoji } from '../utils/constants.js';
import { safeEmoji } from '../utils/emoji.js';

/**
 * Build the interactive 24/7 Control Panel
 * @param {object} options
 * @param {boolean} options.isEnabled - Current 24/7 state
 * @param {import('discord.js').Guild} [options.guild] - Discord Guild object
 * @param {import('discord.js').Client} [options.client] - Discord Client instance
 * @returns {{ components: Array, flags: number }}
 */
export function buildTwentyFourSevenPanel({ isEnabled, guild, client }) {
    const container = new ContainerBuilder();

    // ─── Header Section ───────────────────────────────────────
    const headerContent =
        `## ${Emoji.TWENTY_FOUR_SEVEN || '🔁'} 24/7 Mode Control Panel\n` +
        `Configure continuous voice channel connection for **${guild ? guild.name : 'this server'}**.`;

    if (client?.user) {
        const botAvatarUrl = client.user.displayAvatarURL({ extension: 'png', size: 256 });
        const headerSection = new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(headerContent))
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatarUrl));
        container.addSectionComponents(headerSection);
    } else {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(headerContent));
    }

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    // ─── Status Section ───────────────────────────────────────
    const statusEmoji = isEnabled ? (Emoji.ONLINE || Emoji.SUCCESS || '🟢') : (Emoji.OFFLINE || Emoji.ERROR || '🔴');
    const statusLabel = isEnabled ? 'ENABLED (ON)' : 'DISABLED (OFF)';
    const statusDetail = isEnabled
        ? `• **Voice Channel:** Bot stays connected continuously even when idle or queue is empty.\n• **Auto-Disconnect:** Disabled.`
        : `• **Voice Channel:** Bot automatically leaves when idle or playback completes.\n• **Auto-Disconnect:** Active.`;

    const statusContent =
        `### Status: ${statusEmoji} **${statusLabel}**\n` +
        `${statusDetail}`;

    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(statusContent));

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    // ─── Interactive Buttons Row ──────────────────────────────
    const enableBtn = new ButtonBuilder()
        .setCustomId('lyricflow_247_enable')
        .setLabel('Enable 24/7')
        .setStyle(isEnabled ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setDisabled(isEnabled);

    const enableEmo = safeEmoji(Emoji.CHECK || Emoji.SUCCESS);
    if (enableEmo) enableBtn.setEmoji(enableEmo);

    const disableBtn = new ButtonBuilder()
        .setCustomId('lyricflow_247_disable')
        .setLabel('Disable 24/7')
        .setStyle(!isEnabled ? ButtonStyle.Danger : ButtonStyle.Secondary)
        .setDisabled(!isEnabled);

    const disableEmo = safeEmoji(Emoji.CROSS || Emoji.ERROR);
    if (disableEmo) disableBtn.setEmoji(disableEmo);

    const buttonRow = new ActionRowBuilder().addComponents(enableBtn, disableBtn);
    container.addActionRowComponents(buttonRow);

    // ─── Footer ───────────────────────────────────────────────
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`-# Powered By LyricFlow Engine`)
    );

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}
