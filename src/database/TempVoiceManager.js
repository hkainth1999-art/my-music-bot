import Logger from '../utils/logger.js';
import { TempVoiceConfigModel, TempVoiceChannelModel } from './models/index.js';

class TempVoiceManager {
    constructor(database) {
        this.database = database;
        this._configCache = new Map();
        this._channelCache = new Map();
    }

    /** Preload configs and active channels into memory */
    async init() {
        try {
            const [configs, channels] = await Promise.all([
                TempVoiceConfigModel.find().lean(),
                TempVoiceChannelModel.find().lean(),
            ]);

            this._configCache.clear();
            this._channelCache.clear();

            for (const doc of configs) {
                this._configCache.set(doc.guildId, this._formatConfig(doc));
            }
            for (const doc of channels) {
                this._channelCache.set(doc.channelId, this._formatChannel(doc));
            }

            Logger.info(`TempVoiceManager loaded ${this._configCache.size} config(s) and ${this._channelCache.size} active channel(s) into cache.`);
        } catch (err) {
            Logger.error(`Failed to preload TempVoice cache: ${err.message}`);
        }
    }

    _formatConfig(doc) {
        return {
            guild_id: doc.guildId,
            channel_id: doc.channelId,
            category_id: doc.categoryId || null,
            control_channel_id: doc.controlChannelId || null,
            name_format: doc.nameFormat || "{user}'s Channel",
            default_limit: doc.defaultLimit ?? 0,
            feature_hiding: doc.featureHiding ?? 1,
            feature_locking: doc.featureLocking ?? 1,
            feature_claiming: doc.featureClaiming ?? 1,
            feature_transfer: doc.featureTransfer ?? 1,
            feature_delete_empty: doc.featureDeleteEmpty ?? 1,
        };
    }

    _formatChannel(doc) {
        return {
            channel_id: doc.channelId,
            guild_id: doc.guildId,
            owner_id: doc.ownerId,
            original_name: doc.originalName || 'Temp Channel',
            is_locked: Boolean(doc.isLocked),
            is_hidden: Boolean(doc.isHidden),
            is_waiting_room: Boolean(doc.isWaitingRoom),
            text_channel_id: doc.textChannelId || null,
            trusted_users: doc.trustedUsers || [],
            blocked_users: doc.blockedUsers || [],
        };
    }

    /**
     * Get JTC configuration for a guild synchronously from cache
     * @param {string} guildId
     * @returns {object|null}
     */
    getConfig(guildId) {
        if (!guildId) return null;
        return this._configCache.get(guildId) || null;
    }

    /**
     * Save or update JTC configuration for a guild
     * @param {string} guildId
     * @param {object} data
     */
    async saveConfig(guildId, data) {
        if (!guildId) return null;
        const current = this.getConfig(guildId) || {};
        const channelId = 'channel_id' in data ? data.channel_id : current.channel_id;
        if (!channelId) {
            Logger.warn(`Skipped saving JTC config for guild ${guildId}: missing trigger channel_id.`);
            return null;
        }

        const config = {
            guild_id: guildId,
            channel_id: channelId,
            category_id: 'category_id' in data ? data.category_id : (current.category_id ?? null),
            control_channel_id: 'control_channel_id' in data ? data.control_channel_id : (current.control_channel_id ?? null),
            name_format: data.name_format ?? current.name_format ?? "{user}'s Channel",
            default_limit: data.default_limit ?? current.default_limit ?? 0,
            feature_hiding: data.feature_hiding ?? current.feature_hiding ?? 1,
            feature_locking: data.feature_locking ?? current.feature_locking ?? 1,
            feature_claiming: data.feature_claiming ?? current.feature_claiming ?? 1,
            feature_transfer: data.feature_transfer ?? current.feature_transfer ?? 1,
            feature_delete_empty: data.feature_delete_empty ?? current.feature_delete_empty ?? 1,
        };

        this._configCache.set(guildId, config);

        try {
            await TempVoiceConfigModel.findOneAndUpdate(
                { guildId },
                {
                    $set: {
                        channelId: config.channel_id,
                        categoryId: config.category_id,
                        controlChannelId: config.control_channel_id,
                        nameFormat: config.name_format,
                        defaultLimit: config.default_limit,
                        featureHiding: config.feature_hiding,
                        featureLocking: config.feature_locking,
                        featureClaiming: config.feature_claiming,
                        featureTransfer: config.feature_transfer,
                        featureDeleteEmpty: config.feature_delete_empty,
                    }
                },
                { upsert: true, new: true, runValidators: true }
            );
        } catch (err) {
            Logger.error(`Failed to save JTC config for guild ${guildId}: ${err.message}`);
        }

        return config;
    }

    /**
     * Remove JTC config for a guild
     * @param {string} guildId
     */
    async deleteConfig(guildId) {
        if (!guildId) return;
        this._configCache.delete(guildId);
        try {
            await TempVoiceConfigModel.deleteOne({ guildId });
        } catch (err) {
            Logger.error(`Failed to delete JTC config for guild ${guildId}: ${err.message}`);
        }
    }

    /**
     * Clear all cached temp voice channels belonging to a guild
     * @param {string} guildId
     */
    clearGuildChannels(guildId) {
        if (!guildId) return;
        for (const [chId, ch] of this._channelCache.entries()) {
            if (ch.guild_id === guildId) {
                this._channelCache.delete(chId);
            }
        }
    }

    /**
     * Get metadata of a temporary channel synchronously from cache
     * @param {string} channelId
     * @returns {object|null}
     */
    getChannel(channelId) {
        if (!channelId) return null;
        return this._channelCache.get(channelId) || null;
    }

    /**
     * Store new active temporary channel record
     * @param {object} data
     */
    async registerChannel(data) {
        const memoryData = {
            channel_id: data.channel_id,
            guild_id: data.guild_id,
            owner_id: data.owner_id,
            original_name: data.original_name || 'Temp Channel',
            is_locked: Boolean(data.is_locked),
            is_hidden: Boolean(data.is_hidden),
            is_waiting_room: Boolean(data.is_waiting_room),
            text_channel_id: data.text_channel_id || null,
            trusted_users: data.trusted_users || [],
            blocked_users: data.blocked_users || [],
        };

        this._channelCache.set(data.channel_id, memoryData);

        try {
            await TempVoiceChannelModel.findOneAndUpdate(
                { channelId: data.channel_id },
                {
                    $set: {
                        channelId: data.channel_id,
                        guildId: data.guild_id,
                        ownerId: data.owner_id,
                        originalName: data.original_name || 'Temp Channel',
                        isLocked: Boolean(data.is_locked),
                        isHidden: Boolean(data.is_hidden),
                        isWaitingRoom: Boolean(data.is_waiting_room),
                        textChannelId: data.text_channel_id || null,
                        trustedUsers: data.trusted_users || [],
                        blockedUsers: data.blocked_users || [],
                    }
                },
                { upsert: true, new: true }
            );
        } catch (err) {
            Logger.error(`Failed to register temp channel ${data.channel_id}: ${err.message}`);
        }

        return memoryData;
    }

    /**
     * Update temporary channel record
     * @param {string} channelId
     * @param {object} updates
     */
    async updateChannel(channelId, updates) {
        const current = this.getChannel(channelId);
        if (!current) return null;

        const updated = { ...current, ...updates };
        this._channelCache.set(channelId, updated);

        try {
            await TempVoiceChannelModel.updateOne(
                { channelId },
                {
                    $set: {
                        ownerId: updated.owner_id,
                        originalName: updated.original_name,
                        isLocked: updated.is_locked,
                        isHidden: updated.is_hidden,
                        isWaitingRoom: updated.is_waiting_room,
                        textChannelId: updated.text_channel_id,
                        trustedUsers: updated.trusted_users,
                        blockedUsers: updated.blocked_users,
                    }
                }
            );
        } catch (err) {
            Logger.error(`Failed to update temp channel ${channelId}: ${err.message}`);
        }

        return updated;
    }

    /**
     * Delete active channel record
     * @param {string} channelId
     */
    async unregisterChannel(channelId) {
        this._channelCache.delete(channelId);
        try {
            await TempVoiceChannelModel.deleteOne({ channelId });
        } catch (err) {
            Logger.error(`Failed to unregister temp channel ${channelId}: ${err.message}`);
        }
    }
}

export default TempVoiceManager;
