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

/**
 * Build the bot mention panel payload with bot avatar picture
 * @param {object} options
 * @param {import('discord.js').GuildMember} options.member - Member who mentioned the bot
 * @param {import('discord.js').Guild} options.guild - Guild object
 * @param {import('discord.js').Client} options.client - Discord Client
 * @param {string} options.prefix - Guild prefix
 * @param {boolean} options.isPremium - Premium status of guild
 * @returns {{ components: Array, flags: Array }}
 */
export function buildMentionPanel({ member, guild, client, prefix, isPremium }) {
    const container = new ContainerBuilder();

    const botId = client?.user?.id || '0';
    const botName = client?.user?.username || 'LyricFlow';
    const inviteUrl = `https://discord.com/api/oauth2/authorize?client_id=${botId}&permissions=8&scope=bot%20applications.commands`;
    const supportUrl = process.env.SUPPORT_URL || 'https://discord.gg/support';
    const websiteUrl = process.env.WEBSITE_URL || 'https://lyricflow.app';

    const premiumText = isPremium
        ? `${Emoji.SUCCESS || '✨'} **Active**`
        : `${Emoji.OFFLINE || '❌'} **Inactive**`;

    const botAvatarUrl = client?.user?.displayAvatarURL?.({ extension: 'png', size: 256 })
        || 'https://cdn.discordapp.com/embed/avatars/0.png';

    // Section with Header + About Me and Bot Avatar Thumbnail Accessory
    const headerSection = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `## Hey <@${member?.id || '0'}>, I'm **${botName}** ${Emoji.LOGO || '🎶'}\n\n` +
                `### __About Me__\n` +
                `| Next-Gen High-Quality Music Bot with Audio Filters, Spotify Support, Canvas Cards & 24/7 Playback.`
            )
        )
        .setThumbnailAccessory(
            new ThumbnailBuilder().setURL(botAvatarUrl)
        );

    container.addSectionComponents(headerSection);

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `### __Server Info__\n` +
            `» **My Prefix for this server is:** \`${prefix}\`\n` +
            `» **Server Id:** \`${guild?.id || 'Unknown'}\`\n` +
            `» **Premium Status:** ${premiumText}\n` +
            `» **Type** \`${prefix}help\` **or** \`/help\` **To Get The Command List.**`
        )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    container.addTextDisplayComponents(
        new TextDisplayBuilder()
            .setContent(`-# Powered By LyricsFlow Devs`)
    );

    const buttonRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setLabel('Invite Me')
            .setStyle(ButtonStyle.Link)
            .setURL(inviteUrl),
        new ButtonBuilder()
            .setLabel('Support')
            .setStyle(ButtonStyle.Link)
            .setURL(supportUrl),
        new ButtonBuilder()
            .setLabel('Website')
            .setStyle(ButtonStyle.Link)
            .setURL(websiteUrl)
    );

    container.addActionRowComponents(buttonRow);

    return {
        components: [container],
        flags: [MessageFlags.IsComponentsV2],
    };
}
