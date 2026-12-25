/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Voice State Update Event
 * Handles auto-disconnect when no one is in VC, 24/7 mode, stage channels
 * ═══════════════════════════════════════════════════════════════
 */

import { ChannelType } from 'discord.js';
import TempVoiceHandler from '../tempvoice/TempVoiceHandler.js';
import { updateVoiceChannelStatus } from '../music/PlayerEvents.js';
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

        const guild = newState.guild || oldState.guild;
        const guildId = guild?.id;
        if (!guildId) return;

        const queue = client.music?.getQueue(guildId);
        if (!queue || queue._isDestroyed) return;

        const botId = client.user?.id;
        if (!botId) return;

        // ─── Bot was disconnected from voice ────────────────────
        if (oldState.id === botId && !newState.channelId) {
            Logger.music(`Bot disconnected from voice in guild ${guildId}`);
            await client.music.destroyPlayer(guildId);
            return;
        }

        // ─── Bot joined or moved to a voice/stage channel ───────
        if (oldState.id === botId && newState.channelId) {
            if (oldState.channelId !== newState.channelId) {
                queue.voiceChannelId = newState.channelId;
                Logger.music(`Bot connected/moved to channel ${newState.channelId} in guild ${guildId}`);
            }

            if (newState.channel?.type === ChannelType.GuildStageVoice) {
                try {
                    await guild.members.me?.voice?.setSuppressed(false);
                } catch {
                    try {
                        await guild.members.me?.voice?.setRequestToSpeak(true);
                    } catch {
                        Logger.warn(`Could not become speaker in stage channel in guild ${guildId}`);
                    }
                }
            }

            // Don't check for empty channel on the bot's own initial join event
            if (!oldState.channelId || oldState.channelId === newState.channelId) return;
        }

        // Only evaluate empty-channel disconnect when someone actually left the bot's channel
        if (oldState.channelId !== queue.voiceChannelId || newState.channelId === queue.voiceChannelId) {
            return;
        }

        // Count remaining human members using guild.voiceStates.cache (avoids GuildMemberManager cache eviction)
        const humanStates = guild.voiceStates.cache.filter(
            (vs) => vs.channelId === queue.voiceChannelId && vs.id !== botId && !vs.member?.user?.bot
        );

        if (humanStates.size === 0) {
            if (queue.twentyFourSeven) {
                Logger.music(`Bot alone in VC in guild ${guildId}, staying connected (24/7 mode)`);
                return;
            }

            if (queue._leavingEmptyVc) return;
            queue._leavingEmptyVc = true;

            Logger.music(`No members left in VC in guild ${guildId}, leaving channel.`);

            const textChannel = client.channels.cache.get(queue.textChannelId)
                || await client.channels.fetch(queue.textChannelId).catch(() => null);
            if (textChannel) {
                await textChannel.send(v2Reply(`${Emoji.WARNING} Left the voice channel because everyone left!`, Colors.WARNING)).catch(() => {});
            }

            await updateVoiceChannelStatus(client, queue.voiceChannelId, '').catch(() => {});
            await queue.deleteNowPlayingMessage();
            await queue.stop();
            await client.music.destroyPlayer(guildId);
        }
    }
};
