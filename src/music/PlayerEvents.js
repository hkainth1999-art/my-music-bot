import { PermissionsBitField } from 'discord.js';
import Logger from '../utils/logger.js';
import { buildNowPlayingPanel } from '../ui/NowPlayingPanel.js';
import { generateMusicCard } from '../ui/MusicCard.js';
import { Emoji, Colors } from '../utils/constants.js';
import { truncate, parseLavalinkResult } from '../utils/formatters.js';
import { v2Reply } from '../utils/v2Reply.js';

/**
 * Safely update or clear Discord Voice Channel status
 * @param {LyricFlowClient} client
 * @param {string} voiceChannelId
 * @param {string} statusText
 */
export async function updateVoiceChannelStatus(client, voiceChannelId, statusText = '') {
    if (!voiceChannelId) return;
    try {
        const channel = await client.channels.fetch(voiceChannelId).catch(() => null);
        if (channel && typeof channel.setVoiceChannelStatus === 'function') {
            await channel.setVoiceChannelStatus(statusText).catch(() => {});
        } else if (channel) {
            await client.rest.put(`/channels/${voiceChannelId}/voice-status`, {
                body: { status: statusText }
            }).catch(() => {});
        }
    } catch {
        // Silently handle missing permissions
    }
}

/**
 * Safely check if bot has AttachFiles and EmbedLinks permissions in a text or voice channel
 * @param {import('discord.js').Channel} channel
 * @param {LyricFlowClient} client
 * @returns {boolean}
 */
function hasAttachmentPermissions(channel, client) {
    if (!channel || !channel.guild) return true;
    try {
        const userId = client?.user?.id;
        if (!userId) return true;
        const perms = channel.permissionsFor(userId);
        if (!perms) return false;
        return perms.has(PermissionsBitField.Flags.AttachFiles) && perms.has(PermissionsBitField.Flags.EmbedLinks);
    } catch {
        return false;
    }
}

/**
 * Update the active Now Playing panel UI message with current queue state (paused, volume, loop, filter, etc.)
 * @param {QueueManager} queue
 * @param {LyricFlowClient} client
 */
export async function updateNowPlayingPanel(queue, client) {
    if (!queue || !queue.current || queue._isDestroyed) return;

    if (!queue.nowPlayingMessage && queue.textChannelId) {
        try {
            const channel = client.channels.cache.get(queue.textChannelId) || await client.channels.fetch(queue.textChannelId).catch(() => null);
            if (channel) {
                const messages = await channel.messages.fetch({ limit: 10 }).catch(() => null);
                // Match specifically a Now Playing panel (avoid hijacking Queue/Help/Stats/JTC panels)
                const botMsg = messages?.find(m =>
                    m.author.id === client.user?.id &&
                    JSON.stringify(m.components || []).includes('lyricflow_pause_resume')
                );
                if (botMsg) queue.nowPlayingMessage = botMsg;
            }
        } catch {
            // Ignore fetch error
        }
    }

    if (!queue.nowPlayingMessage) return;

    try {
        const channel = client.channels.cache.get(queue.textChannelId)
            || await client.channels.fetch(queue.textChannelId).catch(() => null);

        const canAttach = hasAttachmentPermissions(channel, client);

        if (!canAttach) {
            const simplePanel = buildNowPlayingPanel({
                track: queue.current,
                queue,
                cardBuffer: null,
            });
            if (queue.nowPlayingMessage && typeof queue.nowPlayingMessage.edit === 'function') {
                await queue.nowPlayingMessage.edit({
                    components: simplePanel.components,
                    flags: simplePanel.flags,
                }).catch((err) => {
                    Logger.error(`Failed to edit fallback now playing panel: ${err?.message || err}`);
                });
            }
            return;
        }

        const cardBuffer = await generateMusicCard({
            title: queue.current?.info?.title || 'Unknown Title',
            author: queue.current?.info?.author || 'Unknown Artist',
            duration: queue.current?.info?.length || 0,
            thumbnail: queue.current?.info?.artworkUrl || null,
            requester: queue.current?.requester?.tag || 'Unknown',
            volume: queue.volume,
            loop: queue.loop,
            position: queue.player?.position || 0,
            queuePosition: queue.tracks.length > 0 ? 1 : 0,
            queueSize: queue.tracks.length,
        }).catch(() => null);

        if (!queue.nowPlayingMessage || typeof queue.nowPlayingMessage.edit !== 'function') return;

        const panelData = buildNowPlayingPanel({
            track: queue.current,
            queue,
            cardBuffer,
        });

        await queue.nowPlayingMessage.edit({
            ...panelData,
            attachments: [],
        }).catch(async (err) => {
            if (!queue.nowPlayingMessage || typeof queue.nowPlayingMessage.edit !== 'function') return;
            Logger.warn(`Failed to edit now playing panel with image card (${err?.message || err}). Falling back to simple panel...`);
            const simplePanel = buildNowPlayingPanel({
                track: queue.current,
                queue,
                cardBuffer: null,
            });
            if (queue.nowPlayingMessage && typeof queue.nowPlayingMessage.edit === 'function') {
                await queue.nowPlayingMessage.edit({
                    components: simplePanel.components,
                    flags: simplePanel.flags,
                }).catch(() => {});
            }
        });

    } catch (err) {
        Logger.error(`Error updating now playing panel in guild ${queue.guildId}`, err);
    }
}

/**
 * Setup all player event listeners (Kazagumo & Shoukaku) exactly once per player
 * @param {object} player - Kazagumo or Shoukaku player instance
 * @param {QueueManager} queue - Queue manager for this guild
 * @param {LyricFlowClient} client - Bot client
 */
export function setupPlayerEvents(player, queue, client) {
    if (!player || player._eventsBound) return;
    player._eventsBound = true;

    // Track Start — Fast Execution
    const handleStart = async (data) => {
        try {
            if (queue._isDestroyed) return;
            if (!queue.current && data) {
                queue.current = data;
            }
            const trackRef = queue.current;
            if (!trackRef) return;

            const trackKey = `${queue.guildId}_${trackRef?.info?.identifier || trackRef?.info?.uri || trackRef?.info?.title}`;
            const now = Date.now();
            if (queue._lastTrackStartKey === trackKey && (now - (queue._lastTrackStartAt || 0)) < 1500) {
                Logger.warn(`Duplicate handleStart event suppressed for track "${trackRef?.info?.title}" in guild ${queue.guildId}`);
                return;
            }
            queue._lastTrackStartKey = trackKey;
            queue._lastTrackStartAt = now;
            queue._isRecoveringTrack = false;

            Logger.music(`Now playing: ${trackRef?.info?.title || 'Unknown'} in guild ${queue.guildId}`);

            queue._clearIdleTimeout();

            // 1. Fire non-blocking background tasks immediately
            if (trackRef?.info) {
                client.history.addEntry(
                    queue.guildId,
                    trackRef.info,
                    trackRef.requester?.id,
                    trackRef.requester?.tag
                );

                const songTitle = truncate(trackRef.info.title || 'Music', 100);
                updateVoiceChannelStatus(client, queue.voiceChannelId, `${Emoji.PLAYING} Playing: ${songTitle}`).catch(() => {});
            }

            // 2. Fetch channel and verify effective permissions (Voice Channel vs Text Channel)
            const channel = client.channels.cache.get(queue.textChannelId)
                || await client.channels.fetch(queue.textChannelId).catch(() => null);

            if (queue._isDestroyed || queue.current !== trackRef) return;

            const canAttach = hasAttachmentPermissions(channel, client);

            // Parallel Card Generation & Message Deletion
            const [cardBuffer] = await Promise.all([
                canAttach
                    ? generateMusicCard({
                        title: trackRef?.info?.title || 'Unknown Title',
                        author: trackRef?.info?.author || 'Unknown Artist',
                        duration: trackRef?.info?.length || 0,
                        thumbnail: trackRef?.info?.artworkUrl || null,
                        requester: trackRef?.requester?.tag || 'Unknown',
                        volume: queue.volume,
                        loop: queue.loop,
                        position: queue.lastPosition || 0,
                        queuePosition: queue.tracks.length > 0 ? 1 : 0,
                        queueSize: queue.tracks.length,
                    }).catch(() => null)
                    : Promise.resolve(null),
                queue.deleteNowPlayingMessage().catch(() => {}),
            ]);

            // Abort sending stale NP card if track changed or queue was destroyed while rendering
            if (queue._isDestroyed || queue.current !== trackRef) return;

            const panelData = buildNowPlayingPanel({
                track: trackRef,
                queue,
                cardBuffer,
            });

            if (channel) {
                let msg = await channel.send(panelData).catch(async (err) => {
                    Logger.warn(`Could not send full now-playing panel (${err?.message || err}). Sending text component panel...`);
                    const simplePanel = buildNowPlayingPanel({
                        track: trackRef,
                        queue,
                        cardBuffer: null,
                    });
                    return await channel.send(simplePanel).catch((fallbackErr) => {
                        Logger.error(`Failed to send fallback panel: ${fallbackErr?.message || fallbackErr}`);
                        return null;
                    });
                });
                if (queue._isDestroyed || queue.current !== trackRef) {
                    if (msg && !msg.deleted) msg.delete().catch(() => {});
                    return;
                }
                queue.nowPlayingMessage = msg;
            }

            // Schedule smart autoplay pre-queue check & continuous natural transition
            if (typeof queue._scheduleAutoplayPrequeue === 'function') {
                queue._scheduleAutoplayPrequeue(queue.lastPosition || 0);
            }
            if (typeof queue._scheduleContinuousTransition === 'function') {
                queue._scheduleContinuousTransition(queue.lastPosition || 0);
            }

        } catch (err) {
            Logger.error(`Error in trackStart handler for guild ${queue.guildId}`, err);
        }
    };

    // Track End
    const handleEnd = async (data) => {
        try {
            if (queue._isRecoveringTrack) {
                queue._isRecoveringTrack = false;
                return;
            }
            const reason = typeof data === 'string' ? data : data?.reason || 'finished';

            Logger.music(`Track ended in guild ${queue.guildId} (reason: ${reason})`);

            // Clear Voice Channel Status or set idle prompt when queue becomes empty
            if (queue.tracks.length === 0 && !queue._isSkipping && reason !== 'replaced' && reason !== 'cleanup') {
                await updateVoiceChannelStatus(client, queue.voiceChannelId, `${Emoji.STOPPED || Emoji.STOP} Use -play to listen again`);
            }

            await queue.handleTrackEnd(reason);
        } catch (err) {
            Logger.error(`Error in trackEnd handler for guild ${queue.guildId}`, err);
        }
    };

    // Track Stuck
    const handleStuck = async (data) => {
        Logger.warn(`Track stuck in guild ${queue.guildId}: ${queue.current?.info?.title || 'Unknown'}`);
        queue._isRecoveringTrack = true;

        try {
            const channel = await client.channels.fetch(queue.textChannelId).catch(() => null);
            if (channel) {
                await channel.send(v2Reply(`${Emoji.WARNING} Track got stuck, skipping to next...`, Colors.WARNING)).catch(() => {});
            }

            queue.previous = queue.current;
            queue.current = null;
            if (queue.tracks.length > 0) {
                await queue.play();
            } else {
                await updateVoiceChannelStatus(client, queue.voiceChannelId, '');
                await queue._handleEmpty();
            }
        } catch (err) {
            Logger.error(`Error in trackStuck handler for guild ${queue.guildId}`, err);
        }
    };

    // Track Exception / Error
    const handleException = async (data) => {
        const errMsg = data?.exception?.message || data?.error || (typeof data === 'string' ? data : 'Unknown error');
        Logger.error(`Track exception in guild ${queue.guildId}: ${errMsg}`);
        queue._isRecoveringTrack = true;

        const currentTrack = queue.current;
        if (currentTrack) {
            currentTrack._nodeRetries = (currentTrack._nodeRetries || 0) + 1;

            const isBotBlock = /Sign in to confirm|decoding|failed to load|all clients failed|youtube/i.test(errMsg);

            if (currentTrack._nodeRetries <= 2) {
                Logger.music(`Attempting Lavalink node failover retry (${currentTrack._nodeRetries}/2) for track "${currentTrack.info?.title}"`);

                const channel = await client.channels.fetch(queue.textChannelId).catch(() => null);
                if (channel) {
                    const retryMsg = await channel.send(v2Reply(
                        `${Emoji.REFRESH || '🔄'} **Lavalink Node Failover Active!**\nPrimary node encountered a YouTube playback issue. Retrying song on secondary Lavalink node / alternate stream...`,
                        Colors.WARNING
                    )).catch(() => null);
                    if (retryMsg) setTimeout(() => retryMsg.delete().catch(() => {}), 8000);
                }

                // Resolve query using SoundCloud or YouTube fallback
                const searchStr = currentTrack.info?.uri || `${currentTrack.info?.title} ${currentTrack.info?.author}`;
                const searchSource = isBotBlock ? 'scsearch' : 'ytsearch';

                const fallbackResult = await client.music.search(searchStr, searchSource).catch(() => null);
                const candidate = parseLavalinkResult(fallbackResult).tracks?.[0] || null;

                if (candidate && candidate.info) {
                    candidate.requester = currentTrack.requester;
                    candidate._nodeRetries = currentTrack._nodeRetries;
                    queue.current = candidate;
                    return await queue.play();
                }
            }
        }

        try {
            const channel = await client.channels.fetch(queue.textChannelId).catch(() => null);
            if (channel) {
                await channel.send(v2Reply(`${Emoji.CROSS} Error playing track across Lavalink nodes: ${errMsg}. Skipping...`, Colors.ERROR)).catch(() => {});
            }

            queue.previous = queue.current;
            queue.current = null;
            if (queue.tracks.length > 0) {
                await queue.play();
            } else {
                await updateVoiceChannelStatus(client, queue.voiceChannelId, '');
                await queue._handleEmpty();
            }
        } catch (err) {
            Logger.error(`Error in trackException handler for guild ${queue.guildId}`, err);
        }
    };

    // WebSocket Closed
    const handleClosed = async (data) => {
        Logger.warn(`WebSocket closed for guild ${queue.guildId} [Code: ${data?.code || 'unknown'}]`);
        if (data?.code === 4014 || data?.code === 4006) {
            await updateVoiceChannelStatus(client, queue.voiceChannelId, '');
            Logger.music(`Bot was disconnected from voice in guild ${queue.guildId} (code ${data.code})`);
            await client.music.destroyPlayer(queue.guildId);
        }
    };

    // Player Update (Position Tracking for Exact 10s Autoplay Prequeue)
    const handleUpdate = (data) => {
        const position = data?.state?.position ?? player.position ?? player.shoukaku?.position ?? 0;
        if (typeof queue.onPositionUpdate === 'function') {
            queue.onPositionUpdate(position);
        }
    };

    // Attach to single primary emitter (player.shoukaku or player directly)
    if (player.shoukaku && typeof player.shoukaku.on === 'function') {
        player.shoukaku.on('start', handleStart);
        player.shoukaku.on('end', handleEnd);
        player.shoukaku.on('stuck', handleStuck);
        player.shoukaku.on('exception', handleException);
        player.shoukaku.on('closed', handleClosed);
        player.shoukaku.on('update', handleUpdate);
    } else if (player && typeof player.on === 'function') {
        player.on('start', handleStart);
        player.on('playerStart', handleStart);
        player.on('end', handleEnd);
        player.on('playerEnd', handleEnd);
        player.on('stuck', handleStuck);
        player.on('playerStuck', handleStuck);
        player.on('exception', handleException);
        player.on('playerException', handleException);
        player.on('closed', handleClosed);
        player.on('playerClosed', handleClosed);
        player.on('update', handleUpdate);
        player.on('playerUpdate', handleUpdate);
    }
}
