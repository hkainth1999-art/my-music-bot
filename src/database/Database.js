import mongoose from 'mongoose';
import Logger from '../utils/logger.js';
import {
    GuildSettingsModel,
    PlayHistoryModel,
    SavedPlaylistModel,
    NoPrefixModel,
    TempVoiceConfigModel,
    TempVoiceChannelModel,
    PremiumGuildModel
} from './models/index.js';

class Database {
    constructor() {
        this.isConnected = false;
        this._listenersBound = false;
    }

    /**
     * Connect to MongoDB
     * @param {string} mongoUri
     */
    async connect(mongoUri) {
        if (this.isConnected && mongoose.connection.readyState === 1) return;

        try {
            const uri = mongoUri || process.env.MONGO_URI;
            if (!uri) {
                throw new Error('MONGO_URI is not defined in environment variables.');
            }

            if (!this._listenersBound) {
                this._listenersBound = true;
                mongoose.connection.on('disconnected', () => {
                    this.isConnected = false;
                    Logger.warn('MongoDB disconnected');
                });
                mongoose.connection.on('reconnected', () => {
                    this.isConnected = true;
                    Logger.success('MongoDB reconnected');
                });
                mongoose.connection.on('error', (err) => {
                    Logger.error(`MongoDB error: ${err?.message || err}`);
                });
            }

            await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
            this.isConnected = true;
            Logger.success('MongoDB connected successfully');
        } catch (err) {
            Logger.error(`MongoDB connection error: ${err.message}`);
            throw err;
        }
    }

    /**
     * Delete all data associated with a specific guild (when bot leaves or is removed)
     * @param {string} guildId
     */
    async deleteGuildData(guildId) {
        if (!guildId) return;

        try {
            Logger.info(`Purging all data for guild: ${guildId}`);

            await Promise.all([
                GuildSettingsModel.deleteOne({ guildId }),
                PlayHistoryModel.deleteMany({ guildId }),
                SavedPlaylistModel.deleteMany({ guildId }),
                TempVoiceConfigModel.deleteOne({ guildId }),
                TempVoiceChannelModel.deleteMany({ guildId }),
                PremiumGuildModel.deleteOne({ guildId }),
                NoPrefixModel.deleteMany({ targetId: guildId, type: 'guild' }),
            ]);

            Logger.success(`Successfully purged all database records for guild: ${guildId}`);
        } catch (err) {
            Logger.error(`Failed to delete data for guild ${guildId}: ${err.message}`);
        }
    }

    /**
     * Measure MongoDB ping latency in ms
     * @returns {Promise<number>}
     */
    async ping() {
        if (mongoose.connection.readyState !== 1 || !mongoose.connection?.db) return -1;
        const start = Date.now();
        try {
            await mongoose.connection.db.admin().ping();
            return Date.now() - start;
        } catch {
            return -1;
        }
    }

    /**
     * Disconnect MongoDB connection gracefully
     */
    async close() {
        if (this.isConnected || mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
            this.isConnected = false;
            Logger.info('MongoDB connection closed');
        }
    }
}

export default Database;
