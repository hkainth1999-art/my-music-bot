import Logger from '../utils/logger.js';
import { PremiumGuildModel } from './models/index.js';

class PremiumManager {
    constructor(database) {
        this.database = database;
        /** @type {Set<string>} Fast memory cache of premium guild IDs */
        this.cache = new Set();
    }

    /** Preload active premium guilds into cache */
    async init() {
        try {
            const docs = await PremiumGuildModel.find().lean();
            this.cache.clear();
            for (const doc of docs) {
                this.cache.add(doc.guildId);
            }
            Logger.info(`PremiumManager loaded ${this.cache.size} premium guild(s) into cache.`);
        } catch (err) {
            Logger.error(`Failed to preload Premium cache: ${err.message}`);
        }
    }

    /**
     * Add a guild to premium
     * @param {string} guildId - Guild ID
     * @param {string} ownerId - Owner who added it
     * @returns {Promise<boolean>} Success
     */
    async addPremium(guildId, ownerId) {
        try {
            await PremiumGuildModel.findOneAndUpdate(
                { guildId },
                { $set: { guildId, addedBy: ownerId, addedAt: new Date(), features: {} } },
                { upsert: true, new: true }
            );
            this.cache.add(guildId);
            Logger.info(`Premium added for guild: ${guildId}`);
            return true;
        } catch (err) {
            Logger.error(`Failed to add premium: ${err.message}`);
            return false;
        }
    }

    /**
     * Remove a guild from premium
     * @param {string} guildId
     * @returns {Promise<boolean>} Success
     */
    async removePremium(guildId) {
        try {
            const res = await PremiumGuildModel.deleteOne({ guildId });
            this.cache.delete(guildId);
            Logger.info(`Premium removed for guild: ${guildId}`);
            return res.deletedCount > 0;
        } catch (err) {
            Logger.error(`Failed to remove premium: ${err.message}`);
            return false;
        }
    }

    /**
     * Synchronously check if a guild has premium
     * @param {string} guildId
     * @returns {boolean}
     */
    isPremium(guildId) {
        if (!guildId) return false;
        return this.cache.has(guildId);
    }

    /**
     * Get premium data for a guild
     * @param {string} guildId
     * @returns {Promise<object|null>}
     */
    async getPremium(guildId) {
        if (!guildId) return null;
        try {
            const doc = await PremiumGuildModel.findOne({ guildId }).lean();
            if (!doc) return null;
            return {
                guild_id: doc.guildId,
                added_by: doc.addedBy,
                added_at: Math.floor(doc.addedAt.getTime() / 1000),
                features: doc.features || {},
                avatar_url: doc.avatarUrl || null,
                banner_url: doc.bannerUrl || null,
                bio: doc.bio || null,
            };
        } catch (err) {
            Logger.error(`Failed to get premium for guild ${guildId}: ${err.message}`);
            return null;
        }
    }

    /**
     * Get all premium guilds
     * @returns {Promise<Array>}
     */
    async getAllPremium() {
        try {
            const docs = await PremiumGuildModel.find().sort({ addedAt: -1 }).lean();
            return docs.map(doc => ({
                guild_id: doc.guildId,
                added_by: doc.addedBy,
                added_at: Math.floor(doc.addedAt.getTime() / 1000),
                features: doc.features || {},
                avatar_url: doc.avatarUrl || null,
                banner_url: doc.bannerUrl || null,
                bio: doc.bio || null,
            }));
        } catch (err) {
            Logger.error(`Failed to fetch all premium guilds: ${err.message}`);
            return [];
        }
    }

    /**
     * Update premium features for a guild
     * @param {string} guildId
     * @param {object} features
     */
    async updateFeatures(guildId, features) {
        try {
            await PremiumGuildModel.updateOne({ guildId }, { $set: { features } });
        } catch (err) {
            Logger.error(`Failed to update features for guild ${guildId}: ${err.message}`);
        }
    }

    /**
     * Set custom avatar URL for a premium guild
     */
    async setAvatar(guildId, url) {
        try {
            await PremiumGuildModel.updateOne({ guildId }, { $set: { avatarUrl: url } });
        } catch (err) {
            Logger.error(`Failed to set avatar for guild ${guildId}: ${err.message}`);
        }
    }

    /**
     * Set custom banner URL for a premium guild
     */
    async setBanner(guildId, url) {
        try {
            await PremiumGuildModel.updateOne({ guildId }, { $set: { bannerUrl: url } });
        } catch (err) {
            Logger.error(`Failed to set banner for guild ${guildId}: ${err.message}`);
        }
    }

    /**
     * Set custom bio for a premium guild
     */
    async setBio(guildId, bio) {
        try {
            await PremiumGuildModel.updateOne({ guildId }, { $set: { bio } });
        } catch (err) {
            Logger.error(`Failed to set bio for guild ${guildId}: ${err.message}`);
        }
    }
}

export default PremiumManager;
