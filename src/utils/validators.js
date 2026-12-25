/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Validator Utilities
 * Voice channel checks, DJ role checks, premium checks, owner checks
 * ═══════════════════════════════════════════════════════════════
 */

import { ChannelType } from 'discord.js';
import { Emoji } from './constants.js';

/**
 * Check if a song query or title is restricted
 * @param {string} query
 * @returns {{ restricted: boolean, message?: string }}
 */
export function checkRestrictedSong(query) {
    if (!query) return { restricted: false };
    const str = String(query).trim().toLowerCase().replace(/ı/g, 'i').replace(/İ/g, 'i');
    const clean = str.replace(/[^a-z0-9\s]/g, '').trim();

    // Do NOT restrict if query contains 'baggah' or 'smg'
    if (clean.includes('baggah') || clean.includes('smg')) {
        return { restricted: false };
    }

    // Only restrict exact 'ex files'
    if (clean === 'ex files' || clean === 'exfiles' || /^ex[\s\-_]*files$/i.test(clean)) {
        return {
            restricted: true,
            message: `${Emoji.CROSS || '❌'} This music was restricted cant play`,
        };
    }

    return { restricted: false };
}


/**
 * Check if a member is in a voice channel
 * @param {GuildMember} member
 * @returns {{ valid: boolean, message?: string, channel?: VoiceChannel }}
 */
export function checkVoiceChannel(member) {
    const channel = member?.voice?.channel;
    if (!channel) {
        return { valid: false, message: 'You need to be in a voice channel to use this command.' };
    }
    return { valid: true, channel };
}

/**
 * Check if a member is in the same voice channel as the bot
 * @param {GuildMember} member
 * @param {Guild} guild
 * @returns {{ valid: boolean, message?: string }}
 */
export function checkSameChannel(member, guild) {
    const voiceCheck = checkVoiceChannel(member);
    if (!voiceCheck.valid) return voiceCheck;

    const botVoice = guild?.members?.me?.voice?.channel;
    if (botVoice && botVoice.id !== voiceCheck.channel.id) {
        return { valid: false, message: `I'm already playing in <#${botVoice.id}>. Join that channel to use commands.` };
    }
    return { valid: true, channel: voiceCheck.channel };
}

/**
 * Check if a guild has premium status
 * @param {string} guildId
 * @param {PremiumManager} premiumManager
 * @returns {{ valid: boolean, message?: string }}
 */
export function checkPremium(guildId, premiumManager) {
    if (premiumManager?.isPremium?.(guildId)) return { valid: true };
    return {
        valid: false,
        message: '👑 This feature requires **LyricFlow Premium**. Contact the bot owner to activate premium for this server.'
    };
}

/**
 * Check if a user is a bot owner
 * @param {string} userId
 * @returns {boolean}
 */
export function isOwner(userId) {
    if (!userId) return false;
    const ownerIds = process.env.OWNER_IDS?.split(',').map(id => id.trim()).filter(Boolean) || [];
    return ownerIds.includes(userId);
}

/**
 * Check if a channel is a stage channel
 * @param {Channel} channel
 * @returns {boolean}
 */
export function isStageChannel(channel) {
    return channel?.type === ChannelType.GuildStageVoice;
}

/**
 * Validate a volume value
 * @param {number} vol
 * @returns {{ valid: boolean, message?: string }}
 */
export function validateVolume(vol) {
    if (typeof vol !== 'number' || !Number.isFinite(vol) || vol < 0 || vol > 150) {
        return { valid: false, message: 'Volume must be between **0** and **150**.' };
    }
    return { valid: true };
}

/**
 * Check if a member can edit the bot's server profile
 * Only the server owner OR a member with both Manage Server (ManageGuild) AND Manage Roles can edit
 * @param {GuildMember} member
 * @param {Guild} guild
 * @returns {{ valid: boolean, message?: string }}
 */
export function checkProfileEditPermission(member, guild) {
    if (!member || !guild) {
        return { valid: false, message: 'This command can only be used inside a server.' };
    }
    const isServerOwner = guild.ownerId === member.id;
    const hasPerms = Boolean(member.permissions?.has('ManageGuild') && member.permissions?.has('ManageRoles'));

    if (isServerOwner || hasPerms) {
        return { valid: true };
    }

    return {
        valid: false,
        message: 'Only the **Server Owner** or members with both **Manage Server** and **Manage Roles** permissions can customize the bot profile.'
    };
}
