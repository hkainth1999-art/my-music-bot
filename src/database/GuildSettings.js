import { Defaults } from '../utils/constants.js';
import { GuildSettingsModel } from './models/index.js';
import Logger from '../utils/logger.js';

class GuildSettings {
    constructor(database) {
        this.database = database;
        this._cache = new Map();
    }

    /** Preload guild settings into memory cache */
    async init() {
        try {
            const docs = await GuildSettingsModel.find().lean();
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

        // Return default settings while triggering background fetch/upsert if missing
        const defaultSettings = this._formatDoc(guildId, null);
        this._cache.set(guildId, defaultSettings);

        // Async fetch/create in MongoDB
        GuildSettingsModel.findOne({ guildId }).lean().then((doc) => {
            if (doc) {
                this._cache.set(guildId, this._formatDoc(guildId, doc));
            }
        }).catch(() => {});

        return defaultSettings;
    }

    /**
     * Set a specific setting for a guild and save to MongoDB
     * @param {string} guildId
     * @param {string} key
     * @param {any} value
     */
    async set(guildId, key, value) {
        const current = this.get(guildId);
        current[key] = value;
        this._cache.set(guildId, current);

        const mongoUpdate = {
            prefix: current.prefix,
            idleTimeout: current.idle_timeout,
            mentionNotifications: current.mention_notifications,
            twentyFourSeven: current.twenty_four_seven,
            autoplay: current.autoplay,
            defaultVolume: current.default_volume,
        };

        try {
            await GuildSettingsModel.findOneAndUpdate(
                { guildId },
                { $set: mongoUpdate },
                { upsert: true, new: true }
            );
        } catch (err) {
            Logger.error(`Failed to update GuildSettings for ${guildId}: ${err.message}`);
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
