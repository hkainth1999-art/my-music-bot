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
import { Emoji, safeEmoji } from '../utils/constants.js';

/**
 * Build the Server Bot Profile interactive panel
 * @param {object} options
 * @param {Guild} options.guild - Discord Guild instance
 * @param {object} options.client - LyricFlowClient instance
 * @param {boolean} options.isPremium - Whether the server has premium status
 * @param {boolean} options.isOwner - Whether the requester is the bot owner
 * @returns {{ components: Array, flags: Array }}
 */
export async function buildBotProfilePanel({ guild, client, isPremium, isOwner }) {
    const container = new ContainerBuilder();
    const premiumData = client.premium ? await client.premium.getPremium(guild.id) : null;
    const botAvatarUrl = client?.user?.displayAvatarURL?.({ extension: 'png', size: 256 })
        || 'https://cdn.discordapp.com/embed/avatars/0.png';

    // ─── Header Section with Thumbnail ───────────────────────
    const headerSection = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `## ${Emoji.BOTPROFILE} Bot Profile Customization\n` +
                `Customize the bot's server avatar, banner, and bio for **${guild.name}**.\n` +
                `-# ${isPremium ? `${Emoji.PREMIUM} Server Premium Active` : isOwner ? `${Emoji.WARNING} Bot Owner Override Active` : `${Emoji.CROSS} Requires Server Premium`}`
            )
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatarUrl));

    container.addSectionComponents(headerSection);

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    // ─── Current Profile Status ───────────────────────────────
    const avatarStatus = premiumData?.avatar_url
        ? `${Emoji.CHECK} Custom Avatar Set`
        : `○ Default Bot Avatar`;
    const bannerStatus = premiumData?.banner_url
        ? `${Emoji.CHECK} Custom Banner Set`
        : `○ Default Bot Banner`;
    const bioStatus = premiumData?.bio
        ? `${Emoji.CHECK} "${premiumData.bio}"`
        : `○ Default Bio`;

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `### ⚙️ Current Server Profile\n` +
            `• **Avatar:** ${avatarStatus}\n` +
            `• **Banner:** ${bannerStatus}\n` +
            `• **Bio:** ${bioStatus}`
        )
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`-# Powered By LyricsFlow Devs`)
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    // ─── Action Buttons ───────────────────────────────────────
    const btnAvatar = new ButtonBuilder()
        .setCustomId('lyricflow_bp_btn_avatar')
        .setLabel('Set Avatar')
        .setStyle(ButtonStyle.Primary);
    const emojiAvatar = safeEmoji(Emoji.AVATAR);
    if (emojiAvatar) btnAvatar.setEmoji(emojiAvatar);

    const btnBanner = new ButtonBuilder()
        .setCustomId('lyricflow_bp_btn_banner')
        .setLabel('Set Banner')
        .setStyle(ButtonStyle.Primary);
    const emojiBanner = safeEmoji(Emoji.BANNER);
    if (emojiBanner) btnBanner.setEmoji(emojiBanner);

    const btnBio = new ButtonBuilder()
        .setCustomId('lyricflow_bp_btn_bio')
        .setLabel('Set Bio')
        .setStyle(ButtonStyle.Primary);
    const emojiBio = safeEmoji(Emoji.BIO);
    if (emojiBio) btnBio.setEmoji(emojiBio);

    const row1 = new ActionRowBuilder().addComponents(btnAvatar, btnBanner, btnBio);

    const btnReset = new ButtonBuilder()
        .setCustomId('lyricflow_bp_btn_reset')
        .setLabel('Reset Profile')
        .setStyle(ButtonStyle.Danger);
    const emojiReset = safeEmoji(Emoji.REFRESH);
    if (emojiReset) btnReset.setEmoji(emojiReset);

    const row2 = new ActionRowBuilder().addComponents(btnReset);

    container.addActionRowComponents(row1);
    container.addActionRowComponents(row2);

    return {
        components: [container],
        flags: [MessageFlags.IsComponentsV2],
    };
}
