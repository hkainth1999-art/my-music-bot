import {
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    MessageFlags,
} from 'discord.js';
import { Colors, Emoji } from '../utils/constants.js';

/**
 * Build the premium info panel
 * @param {object} options
 * @param {boolean} options.isPremium - Whether the guild has premium
 * @param {object|null} options.premiumData - Premium data from DB
 * @param {boolean} options.isOwner - Whether the requester is the bot owner
 * @returns {{ components: Array, flags: Array }}
 */
export function buildPremiumPanel({ isPremium, premiumData, isOwner }) {
    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
        new TextDisplayBuilder()
            .setContent(
                `## ${Emoji.PREMIUM} LyricFlow Premium\n` +
                (isPremium
                    ? `${Emoji.CHECK} This server has **Premium** active!`
                    : `${Emoji.CROSS} This server does **not** have Premium.`)
            )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    container.addTextDisplayComponents(
        new TextDisplayBuilder()
            .setContent(
                `### ${Emoji.SPARKLE} Premium Features\n` +
                `${isPremium ? Emoji.CHECK : '○'} Custom bot avatar per server\n` +
                `${isPremium ? Emoji.CHECK : '○'} Custom bot banner per server\n` +
                `${isPremium ? Emoji.CHECK : '○'} Custom bot bio/status per server\n` +
                `${isPremium ? Emoji.CHECK : '○'} Enhanced music cards & UI themes\n` +
                `${isPremium ? Emoji.CHECK : '○'} Advanced audio filters\n` +
                `${isPremium ? Emoji.CHECK : '○'} Priority support & custom branding\n` +
                `${isPremium ? Emoji.CHECK : '○'} Unlimited saved playlists`
            )
    );

    if (isPremium && premiumData) {
        container.addSeparatorComponents(
            new SeparatorBuilder().setDivider(true)
        );

        const addedTimestamp = premiumData.added_at || premiumData.addedAt || (premiumData.createdAt ? Math.floor(new Date(premiumData.createdAt).getTime() / 1000) : null);
        const addedDateStr = addedTimestamp ? `<t:${Math.floor(addedTimestamp)}:F>` : 'Permanent / Active';
        const addedByUser = premiumData.added_by || premiumData.addedBy || premiumData.userId || 'System / Owner';

        container.addTextDisplayComponents(
            new TextDisplayBuilder()
                .setContent(
                    `### ${Emoji.SETTINGS} Premium Details\n` +
                    `**Activated:** ${addedDateStr}\n` +
                    `**Added by:** ${addedByUser !== 'System / Owner' ? `<@${addedByUser}>` : 'System / Owner'}\n` +
                    (premiumData.avatar_url ? `**Custom Avatar:** Set\n` : '') +
                    (premiumData.banner_url ? `**Custom Banner:** Set\n` : '') +
                    (premiumData.bio ? `**Custom Bio:** ${premiumData.bio}\n` : '')
                )
        );
    }

    if (isOwner) {
        container.addSeparatorComponents(
            new SeparatorBuilder().setDivider(true)
        );

        container.addTextDisplayComponents(
            new TextDisplayBuilder()
                .setContent(
                    `### ${Emoji.SETTINGS} Owner Controls\n` +
                    `-# Use \`/premium add <guild_id>\` or \`-premium add <guild_id>\` to manage premium.`
                )
        );
    }

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`-# Powered By LyricsFlow Devs`)
    );

    return {
        components: [container],
        flags: [MessageFlags.IsComponentsV2],
    };
}
