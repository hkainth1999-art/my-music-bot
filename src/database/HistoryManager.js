import { Defaults } from '../utils/constants.js';
import { PlayHistoryModel } from './models/index.js';
import Logger from '../utils/logger.js';

class HistoryManager {
    constructor(database) {
        this.database = database;
    }

    /**
     * Add a track to the play history and enforce maximum 10 history items per guild
     * @param {string} guildId
     * @param {object} trackInfo - Lavalink track.info object
     * @param {string} requesterId
     * @param {string} requesterTag
     */
    async addEntry(guildId, trackInfo, requesterId, requesterTag) {
        if (!guildId || !trackInfo) return;

        try {
            await PlayHistoryModel.create({
                guildId,
                trackTitle: trackInfo.title || 'Unknown',
                trackAuthor: trackInfo.author || 'Unknown',
                trackUri: trackInfo.uri || '',
                trackThumbnail: trackInfo.artworkUrl || '',
                trackDuration: trackInfo.length || 0,
                requesterId: requesterId || '',
                requesterTag: requesterTag || 'Unknown',
                playedAt: new Date(),
            });

            // Enforce max songs limit per server
            const maxAllowed = Defaults.MAX_HISTORY || 10;
            const historyDocs = await PlayHistoryModel.find({ guildId })
                .sort({ playedAt: -1 })
                .select('_id')
                .lean();

            if (historyDocs.length > maxAllowed) {
                const idsToDelete = historyDocs.slice(maxAllowed).map(doc => doc._id);
                await PlayHistoryModel.deleteMany({ _id: { $in: idsToDelete } });
            }
        } catch (err) {
            Logger.error(`Failed to add history entry for guild ${guildId}: ${err.message}`);
        }
    }

    /**
     * Get recent play history for a guild
     * @param {string} guildId
     * @param {number} limit
     * @returns {Promise<Array>}
     */
    async getHistory(guildId, limit = 10) {
        if (!guildId) return [];
        const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(limit) || 10)));
        try {
            const docs = await PlayHistoryModel.find({ guildId })
                .sort({ playedAt: -1 })
                .limit(safeLimit)
                .lean();

            return docs.map(doc => ({
                id: doc._id.toString(),
                guild_id: doc.guildId,
                track_title: doc.trackTitle,
                track_author: doc.trackAuthor,
                track_uri: doc.trackUri,
                track_thumbnail: doc.trackThumbnail,
                track_duration: doc.trackDuration,
                requester_id: doc.requesterId,
                requester_tag: doc.requesterTag,
                played_at: doc.playedAt ? Math.floor(new Date(doc.playedAt).getTime() / 1000) : null,
            }));
        } catch (err) {
            Logger.error(`Failed to fetch play history for guild ${guildId}: ${err.message}`);
            return [];
        }
    }

    /**
     * Clear all history for a guild
     * @param {string} guildId
     */
    async clearHistory(guildId) {
        if (!guildId) return;
        try {
            await PlayHistoryModel.deleteMany({ guildId });
        } catch (err) {
            Logger.error(`Failed to clear history for guild ${guildId}: ${err.message}`);
        }
    }

    /**
     * Get total history count for a guild
     * @param {string} guildId
     * @returns {Promise<number>}
     */
    async getCount(guildId) {
        if (!guildId) return 0;
        try {
            return await PlayHistoryModel.countDocuments({ guildId });
        } catch (err) {
            Logger.error(`Failed to get history count for guild ${guildId}: ${err.message}`);
            return 0;
        }
    }
}

export default HistoryManager;
