import {
    ContainerBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
} from 'discord.js';
import { Emoji, safeEmoji } from '../utils/constants.js';

/**
 * Build the No-Prefix management panel
 * @param {object} options
 * @param {Array} options.guilds - Array of active No-Prefix guild objects
 * @param {Array} options.users - Array of active No-Prefix user objects
 * @param {import('discord.js').Client} [options.client] - Optional client instance for thumbnail
 * @returns {{ components: Array, flags: Array }}
 */
export function buildNoPrefixPanel({ guilds = [], users = [], client = null }) {
    const safeGuilds = Array.isArray(guilds) ? guilds : [];
    const safeUsers = Array.isArray(users) ? users : [];

    const container = new ContainerBuilder();

    // ─── Header ───────────────────────────────────────────────
    const headerContent =
        `## ${Emoji.NOPREFIX} No-Prefix Control Panel\n` +
        `Manage prefix-less command privileges for Servers and Users.\n` +
        `-# **Bot Owner Only Command** • Requests execute without standard prefix.`;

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

    // ─── Active Guilds Section ─────────────────────────────────
    const guildCount = safeGuilds.length;
    let guildListText = `### ${Emoji.SERVER} No-Prefix Servers (${guildCount})\n`;
    if (guildCount === 0) {
        guildListText += `_No servers currently have No-Prefix status._\n`;
    } else {
        const displayGuilds = safeGuilds.slice(0, 10);
        guildListText += displayGuilds
            .map((g, i) => `\`${i + 1}.\` Server ID: \`${g.target_id}\`${g.added_at ? ` • Added: <t:${g.added_at}:R>` : ''}`)
            .join('\n');
        if (guildCount > 10) {
            guildListText += `\n_...and ${guildCount - 10} more server(s)_`;
        }
        guildListText += '\n';
    }
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(guildListText));

    // ─── Active Users Section ──────────────────────────────────
    const userCount = safeUsers.length;
    let userListText = `### ${Emoji.USER_ICON || '👤'} No-Prefix Users (${userCount})\n`;
    if (userCount === 0) {
        userListText += `_No users currently have No-Prefix status._\n`;
    } else {
        const displayUsers = safeUsers.slice(0, 10);
        userListText += displayUsers
            .map((u, i) => `\`${i + 1}.\` <@${u.target_id}> (\`${u.target_id}\`)${u.added_at ? ` • Added: <t:${u.added_at}:R>` : ''}`)
            .join('\n');
        if (userCount > 10) {
            userListText += `\n_...and ${userCount - 10} more user(s)_`;
        }
        userListText += '\n';
    }
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(userListText));

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    // ─── Direct Command Usage Guide ───────────────────────────
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `### ${Emoji.INFO} Command Usages\n` +
            `• \`-np add guild <guild_id>\` — Grant NP to a server\n` +
            `• \`-np add user <user_id|@user>\` — Grant NP to a user\n` +
            `• \`-np remove <target_id|@user>\` — Revoke NP status\n` +
            `• \`-np show\` / \`-np list\` — Refresh & display panel\n\n` +
            `-# Powered By LyricsFlow Devs`
        )
    );

    // ─── Interactive Controls (Only Active NP Targets) ─────────
    const allTargets = [...safeGuilds, ...safeUsers];
    if (allTargets.length > 0) {
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('lyricflow_noprefix_remove_select')
            .setPlaceholder('🗑️ Select an active NP target to remove...');

        const options = allTargets.slice(0, 25).map(t => {
            const isGuild = t.type === 'guild';
            const option = new StringSelectMenuOptionBuilder()
                .setLabel(`${isGuild ? 'Server' : 'User'}: ${t.target_id}`)
                .setValue(t.target_id)
                .setDescription(`Remove No-Prefix from this ${t.type}`);
            const emojiObj = safeEmoji(isGuild ? Emoji.SERVER : Emoji.USER_ICON);
            if (emojiObj) option.setEmoji(emojiObj);
            return option;
        });

        selectMenu.addOptions(options);

        container.addActionRowComponents(
            new ActionRowBuilder().addComponents(selectMenu)
        );
    }

    const refreshBtn = new ButtonBuilder()
        .setCustomId('lyricflow_noprefix_refresh')
        .setLabel('Refresh Panel')
        .setStyle(ButtonStyle.Secondary);

    const refreshEmoji = safeEmoji(Emoji.REFRESH);
    if (refreshEmoji) refreshBtn.setEmoji(refreshEmoji);

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(refreshBtn)
    );

    return {
        components: [container],
        flags: [MessageFlags.IsComponentsV2],
    };
}
