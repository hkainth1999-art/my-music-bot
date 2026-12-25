/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Guild Delete Event
 * Automatically purges all database data when bot leaves a server
 * ═══════════════════════════════════════════════════════════════
 */

import Logger from '../utils/logger.js';

export default {
    name: 'guildDelete',
    once: false,
    async execute(guild, client) {
        if (!guild?.id) return;
        Logger.info(`Bot left or was removed from guild: ${guild.name || guild.id} (${guild.id}). Purging all guild data...`);

        // Purge memory caches
        client.guildSettings?.clearCache(guild.id);
        client.tempVoice?.deleteConfig(guild.id);

        // Delete all database records for this guild
        await client.database.deleteGuildData(guild.id);
    }
};
