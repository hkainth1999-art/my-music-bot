import { Defaults } from '../utils/constants.js';
import { GuildSettingsModel } from './models/index.js';
import Logger from '../utils/logger.js';

const ALLOWED_SETTING_KEYS = new Set([
    'prefix',
    'idle_timeout',
    'mention_notifications',
    'twenty_four_seven',
    'autoplay',
    'default_volume',
]);

class GuildSettings {
    constructor(database) {
        this.database = database;
        this._cache = new Map();
        this._pendingFetches = new Set();
        this._dirtyGuilds = new Set();
    }

    /** Preload guild settings into memory cache */
    async init() {
        try {
            const docs = await GuildSettingsModel.find().lean();
            this._cache.clear();
            for (const doc of docs) {
                this._cache.set(doc.guildId, this._formatDoc(doc.guildId, doc));
            }
            Logger.info(`GuildSettings loaded ${this._cache.size} guild setting(s) into cache.`);
        } catch (err) {
            Logger.error(`Failed to preload GuildSettings: ${err.message}`);
        }
    }

    _formatDoc(guildId, doc) {
        return {
            guild_id: guildId,
            prefix: doc?.prefix || process.env.DEFAULT_PREFIX || Defaults.PREFIX,
            idle_timeout: doc?.idleTimeout ?? (parseInt(process.env.IDLE_TIMEOUT) || Defaults.IDLE_TIMEOUT),
            mention_notifications: doc?.mentionNotifications ?? 1,
            twenty_four_seven: doc?.twentyFourSeven ?? 0,
            autoplay: doc?.autoplay ?? 0,
            default_volume: doc?.defaultVolume ?? (parseInt(process.env.DEFAULT_VOLUME) || Defaults.VOLUME),
        };
    }

    /**
     * Get settings for a guild synchronously from cache (with default fallbacks)
     * @param {string} guildId
     * @returns {object}
     */
    get(guildId) {
        if (!guildId) return this._formatDoc('default', null);

        if (this._cache.has(guildId)) {
            return this._cache.get(guildId);
        }

        // Return default settings while triggering background fetch if missing
        const defaultSettings = this._formatDoc(guildId, null);
        this._cache.set(guildId, defaultSettings);

        if (!this._pendingFetches.has(guildId)) {
            this._pendingFetches.add(guildId);
            GuildSettingsModel.findOne({ guildId }).lean().then((doc) => {
                if (doc && !this._dirtyGuilds.has(guildId)) {
                    this._cache.set(guildId, this._formatDoc(guildId, doc));
                }
            }).catch(() => {}).finally(() => {
                this._pendingFetches.delete(guildId);
            });
        }

        return defaultSettings;
    }

    /**
     * Set a specific setting for a guild and save to MongoDB
     * @param {string} guildId
     * @param {string} key
     * @param {any} value
     * @returns {Promise<boolean>}
     */
    async set(guildId, key, value) {
        if (!guildId || !ALLOWED_SETTING_KEYS.has(key)) return false;

        const previous = { ...this.get(guildId) };
        const updated = { ...previous, [key]: value };
        this._dirtyGuilds.add(guildId);
        this._cache.set(guildId, updated);

        const mongoUpdate = {
            prefix: updated.prefix,
            idleTimeout: updated.idle_timeout,
            mentionNotifications: updated.mention_notifications,
            twentyFourSeven: updated.twenty_four_seven,
            autoplay: updated.autoplay,
            defaultVolume: updated.default_volume,
        };

        try {
            await GuildSettingsModel.findOneAndUpdate(
                { guildId },
                { $set: mongoUpdate },
                { upsert: true, new: true }
            );
            return true;
        } catch (err) {
            // Rollback cache on DB failure
            this._cache.set(guildId, previous);
            Logger.error(`Failed to update GuildSettings for ${guildId}: ${err.message}`);
            return false;
        }
    }

    /**
     * Get the prefix for a guild
     * @param {string} guildId
     * @returns {string}
     */
    getPrefix(guildId) {
        return this.get(guildId).prefix;
    }

    /**
     * Clear the cache for a guild
     * @param {string} guildId
     */
    clearCache(guildId) {
        this._cache.delete(guildId);
    }
}

export default GuildSettings;
