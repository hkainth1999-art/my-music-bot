import Logger from '../utils/logger.js';
import { NoPrefixModel } from './models/index.js';

class NoPrefixManager {
    constructor(database) {
        this.database = database;
        /** @type {Set<string>} In-memory fast cache of target IDs (guild/user) with no-prefix privilege */
        this.cache = new Set();
    }

    /** Load active target IDs into memory for instant lookup */
    async init() {
        try {
            const docs = await NoPrefixModel.find().lean();
            this.cache.clear();
            for (const doc of docs) {
                this.cache.add(doc.targetId);
            }
            Logger.info(`NoPrefixManager loaded ${this.cache.size} target(s) into cache.`);
        } catch (err) {
            Logger.error(`Failed to load NoPrefix cache: ${err.message}`);
        }
    }

    /**
     * Add No-Prefix status for a target (guild or user)
     * @param {string} targetId - Guild ID or User ID
     * @param {'guild'|'user'} type - Target type
     * @param {string} addedBy - ID of the bot owner who granted NP
     * @returns {Promise<boolean>} Success status
     */
    async addNoPrefix(targetId, type, addedBy) {
        try {
            await NoPrefixModel.findOneAndUpdate(
                { targetId },
                { $set: { targetId, type, addedBy, addedAt: new Date() } },
                { upsert: true, new: true }
            );
            this.cache.add(targetId);
            Logger.info(`No-Prefix added for ${type}: ${targetId}`);
            return true;
        } catch (err) {
            Logger.error(`Failed to add No-Prefix for ${targetId}: ${err.message}`);
            return false;
        }
    }

    /**
     * Remove No-Prefix status for a target (guild or user)
     * @param {string} targetId - Guild ID or User ID
     * @returns {Promise<boolean>} Success status
     */
    async removeNoPrefix(targetId) {
        try {
            const res = await NoPrefixModel.deleteOne({ targetId });
            this.cache.delete(targetId);
            Logger.info(`No-Prefix removed for target: ${targetId}`);
            return res.deletedCount > 0;
        } catch (err) {
            Logger.error(`Failed to remove No-Prefix for ${targetId}: ${err.message}`);
            return false;
        }
    }

    /**
     * Clear cached no-prefix entry for a target
     * @param {string} targetId
     */
    clearCache(targetId) {
        if (targetId) this.cache.delete(targetId);
    }

    /**
     * Synchronously check if a guild or user has No-Prefix status
     * @param {string} [guildId] - Guild ID
     * @param {string} [userId] - User ID
     * @returns {boolean}
     */
    hasNoPrefix(guildId, userId) {
        if (guildId && this.cache.has(guildId)) return true;
        if (userId && this.cache.has(userId)) return true;
        return false;
    }

    /**
     * Get detail record for a target
     * @param {string} targetId
     * @returns {Promise<object|null>}
     */
    async getNoPrefix(targetId) {
        try {
            const doc = await NoPrefixModel.findOne({ targetId }).lean();
            if (!doc) return null;
            return {
                target_id: doc.targetId,
                type: doc.type,
                added_by: doc.addedBy,
                added_at: doc.addedAt ? Math.floor(new Date(doc.addedAt).getTime() / 1000) : null,
            };
        } catch (err) {
            Logger.error(`Failed to get No-Prefix record for ${targetId}: ${err.message}`);
            return null;
        }
    }

    /**
     * Get all No-Prefix records
     * @returns {Promise<Array>}
     */
    async getAllNoPrefix() {
        try {
            const docs = await NoPrefixModel.find().sort({ addedAt: -1 }).lean();
            return docs.map(doc => ({
                target_id: doc.targetId,
                type: doc.type,
                added_by: doc.addedBy,
                added_at: doc.addedAt ? Math.floor(new Date(doc.addedAt).getTime() / 1000) : null,
            }));
        } catch (err) {
            Logger.error(`Failed to fetch all No-Prefix records: ${err.message}`);
            return [];
        }
    }

    /**
     * Get No-Prefix records by type
     * @param {'guild'|'user'} type
     * @returns {Promise<Array>}
     */
    async getByType(type) {
        try {
            const docs = await NoPrefixModel.find({ type }).sort({ addedAt: -1 }).lean();
            return docs.map(doc => ({
                target_id: doc.targetId,
                type: doc.type,
                added_by: doc.addedBy,
                added_at: doc.addedAt ? Math.floor(new Date(doc.addedAt).getTime() / 1000) : null,
            }));
        } catch (err) {
            Logger.error(`Failed to fetch No-Prefix records by type ${type}: ${err.message}`);
            return [];
        }
    }
}

export default NoPrefixManager;
