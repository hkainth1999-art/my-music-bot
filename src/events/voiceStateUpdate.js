/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Voice State Update Event
 * Handles auto-disconnect when no one is in VC, 24/7 mode, stage channels
 * ═══════════════════════════════════════════════════════════════
 */

import { ChannelType } from 'discord.js';
import TempVoiceHandler from '../tempvoice/TempVoiceHandler.js';
import { Emoji, Colors } from '../utils/constants.js';
import { v2Reply } from '../utils/v2Reply.js';
import Logger from '../utils/logger.js';

export default {
    name: 'voiceStateUpdate',
    once: false,

    async execute(oldState, newState, client) {
        // ─── Process Join to Create / TempVoice Engine ────────────
        await TempVoiceHandler.handleVoiceStateUpdate(oldState, newState, client).catch((err) => {
            Logger.error('Error in TempVoice voiceStateUpdate handler', err);
        });

        const guildId = oldState.guild.id || newState.guild.id;
        const queue = client.music.getQueue(guildId);
        if (!queue) return;

        const botId = client.user.id;

        // ─── Bot was disconnected from voice ────────────────────
        if (oldState.id === botId && !newState.channelId) {
            Logger.music(`Bot disconnected from voice in guild ${guildId}`);
            await client.music.destroyPlayer(guildId);
            return;
        }

        // ─── Bot was moved to a different channel ───────────────
        if (oldState.id === botId && newState.channelId && oldState.channelId !== newState.channelId) {
            queue.voiceChannelId = newState.channelId;
            Logger.music(`Bot moved to channel ${newState.channelId} in guild ${guildId}`);

            // If moved to a stage channel, try to become speaker
            if (newState.channel?.type === ChannelType.GuildStageVoice) {
                try {
                    await newState.guild.members.me.voice.setSuppressed(false);
                } catch {
                    try {
                        await newState.guild.members.me.voice.setRequestToSpeak(true);
                    } catch {
                        Logger.warn(`Could not become speaker in stage channel in guild ${guildId}`);
                    }
                }
            }
            return;
        }

        // ─── Check if no non-bot users remain in the bot's voice channel ─────
        const voiceChannel = oldState.guild.channels.cache.get(queue.voiceChannelId)
            || newState.guild.channels.cache.get(queue.voiceChannelId);

        if (voiceChannel && voiceChannel.members) {
            const humanMembers = voiceChannel.members.filter(m => !m.user.bot).size;

            if (humanMembers === 0) {
                // 24/7 Mode check
                if (queue.twentyFourSeven) {
                    Logger.music(`Bot alone in VC in guild ${guildId}, staying connected (24/7 mode)`);
                    return;
                }

                // Disconnect immediately when no members are in VC
                Logger.music(`No members left in VC in guild ${guildId}, leaving channel.`);

                const textChannel = await client.channels.fetch(queue.textChannelId).catch(() => null);
                if (textChannel) {
                    await textChannel.send(v2Reply(`${Emoji.WARNING} Left the voice channel because everyone left!`, Colors.WARNING)).catch(() => {});
                }

                await queue.deleteNowPlayingMessage();
                await queue.stop();
                await client.music.destroyPlayer(guildId);
            }
        }
    }
};
