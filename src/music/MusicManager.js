import { Shoukaku, Connectors } from 'shoukaku';
import { Kazagumo } from 'kazagumo';
import QueueManager from './QueueManager.js';
import { setupPlayerEvents } from './PlayerEvents.js';
import SpotifyResolver from './SpotifyResolver.js';
import YouTubeResolver from './YouTubeResolver.js';
import { checkRestrictedSong } from '../utils/validators.js';
import { parseLavalinkResult } from '../utils/formatters.js';
import Logger from '../utils/logger.js';

class MusicManager {
    /**
     * @param {LyricFlowClient} client
     */
    constructor(client) {
        this.client = client;

        /** @type {Map<string, QueueManager>} Guild ID → QueueManager */
        this.queues = new Map();

        /** @type {Map<string, Promise<QueueManager>>} In-flight createPlayer locks per guild */
        this._creatingPlayers = new Map();

        /** @type {boolean} Destroyed flag */
        this._isDestroyed = false;

        // Node configuration (Main Node + Backup Nodes)
        const nodes = [
            {
                name: process.env.LAVALINK_NAME || 'LyricFlow-Node-1',
                url: `${process.env.LAVALINK_HOST || 'localhost'}:${process.env.LAVALINK_PORT || '2333'}`,
                auth: process.env.LAVALINK_PASSWORD || 'youshallnotpass',
                secure: process.env.LAVALINK_SECURE === 'true',
            }
        ];

        if (process.env.LAVALINK_NODE2_HOST) {
            nodes.push({
                name: process.env.LAVALINK_NODE2_NAME || 'LyricFlow-Backup-1',
                url: `${process.env.LAVALINK_NODE2_HOST}:${process.env.LAVALINK_NODE2_PORT || '2333'}`,
                auth: process.env.LAVALINK_NODE2_PASSWORD || process.env.LAVALINK_PASSWORD || 'youshallnotpass',
                secure: process.env.LAVALINK_NODE2_SECURE === 'true',
            });
        }

        if (process.env.LAVALINK_NODE3_HOST) {
            nodes.push({
                name: process.env.LAVALINK_NODE3_NAME || 'LyricFlow-Backup-2',
                url: `${process.env.LAVALINK_NODE3_HOST}:${process.env.LAVALINK_NODE3_PORT || '2333'}`,
                auth: process.env.LAVALINK_NODE3_PASSWORD || process.env.LAVALINK_PASSWORD || 'youshallnotpass',
                secure: process.env.LAVALINK_NODE3_SECURE === 'true',
            });
        }

        this.configuredNodes = nodes;

        /** @type {Set<string>} Nodes currently in reconnecting state */
        this._reconnectingNodes = new Set();

        /** @type {Map<string, number>} Node name → reconnect attempt count */
        this._reconnectAttempts = new Map();

        /** @type {Map<string, NodeJS.Timeout>} Node name → scheduled reconnect timer */
        this._reconnectTimers = new Map();

        /** @type {NodeJS.Timeout|null} Background watchdog heartbeat timer */
        this._watchdogInterval = null;

        // Initialize Kazagumo built on top of Shoukaku with seamless player migration & library resume
        this.kazagumo = new Kazagumo({
            defaultSearchEngine: 'youtube',
            send: (guildId, payload) => {
                const guild = client.guilds.cache.get(guildId);
                if (guild) guild.shard.send(payload);
            },
        }, new Connectors.DiscordJS(client), nodes, {
            resume: true,
            resumeTimeout: 60,
            resumeByLibrary: true,
            reconnectTries: 3,
            reconnectInterval: 5,
            restTimeout: 15,
            moveOnDisconnect: true,
        });

        // Use unified Shoukaku instance
        this.shoukaku = this.kazagumo.shoukaku;

        this._bindEvents();

        // Wait until Discord client is ready so shoukaku.id (User-Id) is guaranteed before watchdog/reconnect runs
        if (client.isReady?.() && client.user?.id) {
            this.onClientReady();
        } else {
            client.once('clientReady', () => this.onClientReady());
            client.once('ready', () => this.onClientReady());
        }
    }

    /**
     * Ensure Shoukaku manager has the Discord bot User-Id populated before connecting any Lavalink node
     * @returns {boolean}
     */
    _ensureShoukakuUserId() {
        if (!this.shoukaku) return false;
        if (!this.shoukaku.id && this.client?.user?.id) {
            this.shoukaku.id = this.client.user.id;
        }
        return Boolean(this.shoukaku.id);
    }

    /**
     * Called once the Discord client is logged in and ready
     */
    onClientReady() {
        if (this._isDestroyed) return;
        if (!this._ensureShoukakuUserId()) return;

        // Safety net: if Connector missed registering initial nodes (e.g., event naming mismatch), add them now
        setTimeout(() => {
            if (this._isDestroyed || !this._ensureShoukakuUserId()) return;
            for (const config of this.configuredNodes) {
                if (!this.shoukaku.nodes.has(config.name)) {
                    try {
                        this.shoukaku.addNode({ ...config });
                    } catch (err) {
                        Logger.warn(`[Lavalink] Failed to add initial node "${config.name}": ${err?.message || err}`);
                    }
                }
            }
        }, 1000).unref?.();

        if (!this._watchdogInterval) {
            this._startWatchdog();
        }
    }

    /** Bind Shoukaku & Kazagumo event listeners with persistent auto-reconnection */
    _bindEvents() {
        this.shoukaku.on('ready', (name, lavalinkResume, libraryResume) => {
            Logger.lavalink(`[Lavalink] Node "${name}" connected and ready (Lavalink Resume: ${!!lavalinkResume}, Library Resume: ${!!libraryResume})`);
            this._clearNodeReconnect(name);
            this._recoverPlayersAfterReconnect(name).catch(() => {});
        });

        this.shoukaku.on('reconnecting', (name, reconnectsLeft, reconnectInterval) => {
            Logger.lavalink(`[Lavalink] Node "${name}" is reconnecting... (${reconnectsLeft} tries remaining, retry in ${reconnectInterval}s)`);
        });

        this.shoukaku.on('error', (name, error) => {
            const errDetail = error?.message || (typeof error === 'string' ? error : '') || 'WebSocket connection drop';
            Logger.warn(`[Lavalink] Node "${name}" encountered error: ${errDetail}`);
            if (!this._ensureShoukakuUserId()) return;
            const node = this.shoukaku?.nodes?.get(name);
            if (!node || node.state === 3 /* DISCONNECTED */) {
                this._scheduleNodeReconnect(name, 'error', { error: errDetail });
            }
        });

        this.shoukaku.on('close', (name, code, reason) => {
            const reasonStr = reason || (code === 1006 ? 'Abnormal closure (TCP/Tunnel reset)' : 'Socket closed');
            Logger.warn(`[Lavalink Auto-Reconnect] Node "${name}" connection closed (Code: ${code}, Reason: "${reasonStr}").`);
            if (!this._ensureShoukakuUserId()) return;
            // Shoukaku's Node.close() automatically starts its reconnect loop; only schedule ours if already disconnected/unmapped
            const node = this.shoukaku?.nodes?.get(name);
            if (!node || node.state === 3 /* DISCONNECTED */) {
                this._scheduleNodeReconnect(name, 'close', { code, reason: reasonStr });
            }
        });

        this.shoukaku.on('disconnect', (name, count) => {
            Logger.warn(`[Lavalink Auto-Reconnect] Node "${name}" disconnected (Migrated players: ${count}). Scheduling persistent retry loop...`);
            if (!this._ensureShoukakuUserId()) return;
            this._scheduleNodeReconnect(name, 'disconnect', { count });
        });

        this.kazagumo.on('playerError', (player, error) => {
            Logger.warn(`Kazagumo player error in guild ${player?.guildId}:`, error?.message || error);
        });
    }

    /**
     * Clear reconnect timers and counters for a connected node
     * @param {string} name - Node name
     */
    _clearNodeReconnect(name) {
        if (this._reconnectTimers.has(name)) {
            clearTimeout(this._reconnectTimers.get(name));
            this._reconnectTimers.delete(name);
        }
        this._reconnectAttempts.delete(name);
        this._reconnectingNodes.delete(name);
    }

    /**
     * Schedule an automatic reconnection for a closed/disconnected Lavalink node
     * Uses jittered exponential backoff and retries until reconnected.
     * @param {string} name - Node name
     * @param {string} triggerReason - Event trigger
     * @param {object} [details={}] - Contextual event details
     */
    _scheduleNodeReconnect(name, triggerReason, details = {}) {
        if (this._isDestroyed) return;
        if (!this._ensureShoukakuUserId()) return;
        if (this._reconnectTimers.has(name) || this._reconnectingNodes.has(name)) {
            return;
        }

        const node = this.shoukaku?.nodes?.get(name);
        if (node && node.state === 1 /* CONNECTED */) {
            this._clearNodeReconnect(name);
            return;
        }
        if (node && (node.state === 0 /* CONNECTING */ || node.state === 2 /* DISCONNECTING */)) {
            // Shoukaku is already actively connecting/reconnecting this node
            return;
        }

        const attempt = (this._reconnectAttempts.get(name) || 0) + 1;
        this._reconnectAttempts.set(name, attempt);

        // Exponential backoff with random jitter (2.5s, 3.7s, 5s ... max 15s)
        const delay = Math.min(15000, 2500 + (Math.min(attempt, 10) * 1200)) + Math.floor(Math.random() * 500);

        Logger.lavalink(`[Lavalink Auto-Reconnect] Scheduling reconnection for node "${name}" in ${Math.round(delay / 1000)}s (Attempt #${attempt}, Trigger: ${triggerReason})...`);

        const timer = setTimeout(async () => {
            this._reconnectTimers.delete(name);
            await this._reconnectNode(name);
        }, delay);
        timer.unref?.();

        this._reconnectTimers.set(name, timer);
    }

    /**
     * Perform the actual node reconnection attempt using Shoukaku's managed addNode/connect lifecycle
     * @param {string} name - Node name
     */
    async _reconnectNode(name) {
        if (this._isDestroyed) return;
        if (!this._ensureShoukakuUserId()) {
            this._reconnectingNodes.delete(name);
            return;
        }

        const node = this.shoukaku?.nodes?.get(name);
        if (node && node.state === 1 /* CONNECTED */) {
            this._clearNodeReconnect(name);
            return;
        }
        if (node && (node.state === 0 /* CONNECTING */ || node.state === 2 /* DISCONNECTING */)) {
            this._reconnectingNodes.delete(name);
            return;
        }

        this._reconnectingNodes.add(name);
        const attempt = this._reconnectAttempts.get(name) || 1;

        try {
            Logger.lavalink(`[Lavalink Auto-Reconnect] Attempt #${attempt} connecting to "${name}"...`);

            if (node) {
                if (typeof node.connect === 'function') {
                    await node.connect();
                }
            } else {
                const nodeConfig = this.configuredNodes.find(n => n.name === name);
                if (nodeConfig) {
                    // Use shoukaku.addNode() so all event forwarders (ready, error, close, raw, disconnect) are bound
                    this.shoukaku.addNode({ ...nodeConfig });
                }
            }

            const updatedNode = this.shoukaku?.nodes?.get(name);
            if (updatedNode && updatedNode.state === 1 /* CONNECTED */) {
                Logger.lavalink(`[Lavalink Auto-Reconnect] Node "${name}" successfully reconnected on attempt #${attempt}!`);
                this._clearNodeReconnect(name);
                await this._recoverPlayersAfterReconnect(name);
            } else if (!updatedNode || updatedNode.state === 3 /* DISCONNECTED */) {
                this._reconnectingNodes.delete(name);
                this._scheduleNodeReconnect(name, 'retry');
            } else {
                // CONNECTING / DISCONNECTING — Shoukaku will emit 'ready' or 'error' when settled
                this._reconnectingNodes.delete(name);
            }
        } catch (err) {
            this._reconnectingNodes.delete(name);
            Logger.warn(`[Lavalink Auto-Reconnect] Reconnect attempt #${attempt} for "${name}" failed: ${err?.message || err}. Retrying in next interval...`);
            this._scheduleNodeReconnect(name, 'retry');
        }
    }

    /**
     * Start background watchdog to periodically inspect all configured nodes and revive offline ones
     */
    _startWatchdog() {
        if (this._watchdogInterval) clearInterval(this._watchdogInterval);
        this._watchdogInterval = setInterval(() => {
            if (this._isDestroyed || !this.shoukaku) return;
            if (!this._ensureShoukakuUserId()) return;

            for (const config of this.configuredNodes) {
                const node = this.shoukaku.nodes.get(config.name);
                const isActive = node && (node.state === 1 /* CONNECTED */ || node.state === 0 /* CONNECTING */ || node.state === 2 /* DISCONNECTING */);
                if (!isActive && !this._reconnectTimers.has(config.name) && !this._reconnectingNodes.has(config.name)) {
                    Logger.lavalink(`[Lavalink Watchdog] Node "${config.name}" is offline. Triggering auto-reconnect...`);
                    this._scheduleNodeReconnect(config.name, 'watchdog');
                }
            }
        }, 15000);
        this._watchdogInterval.unref?.();
    }

    /**
     * Recover active guild players after a Lavalink node reconnects
     * Restores track playback from saved position, volume, and audio filter
     * @param {string} nodeName
     */
    async _recoverPlayersAfterReconnect(nodeName) {
        // Allow Shoukaku internal session & voice websocket handshake 1.5s to settle
        await new Promise(r => setTimeout(r, 1500));

        for (const [guildId, queue] of this.queues.entries()) {
            try {
                if (queue._isDestroyed || queue.manuallyStopped || !queue.current) continue;

                const playerNodeName = queue.player?.shoukaku?.node?.name || queue.player?.node?.name;
                if (playerNodeName && playerNodeName !== nodeName) continue;

                const shoukakuPlayer = queue.player?.shoukaku || queue.player;
                const isActuallyPlaying = Boolean(shoukakuPlayer?.track) && !queue.paused;

                if (!isActuallyPlaying && !queue.paused) {
                    const resumePos = queue.lastPosition > 0 ? queue.lastPosition : 0;
                    Logger.music(`[Lavalink Player Recovery] Re-syncing playback in guild ${guildId} for "${queue.current.info?.title}" at ${Math.floor(resumePos / 1000)}s...`);
                    queue._resumePosition = resumePos;
                    await queue.play().catch(err => {
                        Logger.warn(`[Lavalink Player Recovery] Failed to auto-resume playback in guild ${guildId}: ${err?.message || err}`);
                    });
                    await queue.setVolume(queue.volume, false).catch(() => {});
                    if (queue.activeFilter) {
                        const { default: AudioFilters } = await import('./AudioFilters.js');
                        await AudioFilters.apply(queue.player, queue.activeFilter).catch(() => {});
                    }
                }
            } catch (err) {
                Logger.error(`[Lavalink Player Recovery] Error recovering player in guild ${guildId}:`, err);
            }
        }
    }

    /**
     * Get all connected Lavalink nodes sorted by lowest penalty load
     * @returns {Array}
     */
    getNodes() {
        if (!this.shoukaku || !this.shoukaku.nodes) return [];
        return Array.from(this.shoukaku.nodes.values())
            .filter((n) => n.state === 1 /* CONNECTED */)
            .sort((a, b) => (a.penalties ?? 0) - (b.penalties ?? 0));
    }

    /**
     * Get the best available Lavalink node
     * @returns {Node}
     */
    getNode() {
        const activeNodes = this.getNodes();
        if (activeNodes.length === 0) throw new Error('No Lavalink nodes are currently available.');
        return activeNodes[0];
    }

    /**
     * Create a player and queue for a guild (concurrency-safe)
     * @param {string} guildId
     * @param {string} voiceChannelId
     * @param {string} textChannelId
     * @param {number} shardId
     * @returns {Promise<QueueManager>}
     */
    async createPlayer(guildId, voiceChannelId, textChannelId, shardId = 0) {
        const existingQueue = this.queues.get(guildId);
        if (existingQueue && !existingQueue._isDestroyed) {
            existingQueue.textChannelId = textChannelId;
            if (voiceChannelId) existingQueue.voiceChannelId = voiceChannelId;
            return existingQueue;
        }

        if (this._creatingPlayers.has(guildId)) {
            return this._creatingPlayers.get(guildId);
        }

        const createPromise = (async () => {
            try {
                let player = this.kazagumo.players.get(guildId);
                if (!player) {
                    player = await this.kazagumo.createPlayer({
                        guildId,
                        textId: textChannelId,
                        voiceId: voiceChannelId,
                        deaf: false,
                        shardId,
                    });
                }

                // Create a new queue manager for this guild
                const queue = new QueueManager({
                    guildId,
                    textChannelId,
                    voiceChannelId,
                    player,
                    client: this.client,
                });

                // Setup player event listeners for Now Playing panel cards
                setupPlayerEvents(player, queue, this.client);

                // Set initial volume & settings
                const settings = this.client.guildSettings.get(guildId);
                const initialVolume = settings?.default_volume ?? 80;
                queue.twentyFourSeven = !!settings?.twenty_four_seven;
                queue.autoplay = !!settings?.autoplay;

                // Apply initial volume on Lavalink player without updating non-existent NP panel
                await queue.setVolume(initialVolume, false).catch(() => {});

                // Default Apple Music Clarity EQ (tames boomy sub-bass, brings out vocal clarity)
                if (player.shoukaku && typeof player.shoukaku.setFilters === 'function') {
                    player.shoukaku.setFilters({
                        equalizer: [
                            { band: 0, gain: -0.15 },
                            { band: 1, gain: -0.10 },
                            { band: 2, gain: -0.05 },
                            { band: 3, gain: 0.0 },
                            { band: 4, gain: 0.0 },
                            { band: 5, gain: 0.03 },
                            { band: 6, gain: 0.06 },
                            { band: 7, gain: 0.09 },
                            { band: 8, gain: 0.12 },
                            { band: 9, gain: 0.15 },
                            { band: 10, gain: 0.15 },
                            { band: 11, gain: 0.12 },
                            { band: 12, gain: 0.08 },
                            { band: 13, gain: 0.05 }
                        ]
                    }).catch(() => {});
                    queue.activeFilter = 'clarity';
                }

                this.queues.set(guildId, queue);
                Logger.music(`Kazagumo Player created for guild ${guildId} in channel ${voiceChannelId}`);

                return queue;
            } finally {
                this._creatingPlayers.delete(guildId);
            }
        })();

        this._creatingPlayers.set(guildId, createPromise);
        return createPromise;
    }

    /**
     * Get the queue for a guild
     * @param {string} guildId
     * @returns {QueueManager|undefined}
     */
    getQueue(guildId) {
        return this.queues.get(guildId);
    }

    /**
     * Destroy a player and its queue
     * @param {string} guildId
     */
    async destroyPlayer(guildId) {
        if (this._destroyingGuilds?.has(guildId)) return;
        if (!this._destroyingGuilds) this._destroyingGuilds = new Set();
        this._destroyingGuilds.add(guildId);

        try {
            const queue = this.queues.get(guildId);
            if (queue) {
                queue.destroy();
                this.queues.delete(guildId);
            }

            const player = this.kazagumo.players.get(guildId);
            if (player) {
                await player.destroy().catch(() => {});
            } else {
                try {
                    await this.shoukaku.leaveVoiceChannel(guildId);
                } catch {
                    // Player might already be disconnected
                }
            }

            Logger.music(`Player destroyed for guild ${guildId}`);
        } finally {
            setTimeout(() => {
                this._destroyingGuilds?.delete(guildId);
            }, 300);
        }
    }

    /**
     * Search for tracks using Lavalink v4 with sequential node failover & client fallbacks
     * @param {string} query - Search query or URL
     * @param {string} source - Search source or prefix (ytsearch, spsearch, scsearch, amsearch, dzsearch, bcsearch, auto)
     * @returns {Promise<object>} Search result
     */
    async search(query, source = 'ytsearch') {
        const check = checkRestrictedSong(query);
        if (check.restricted) {
            return { loadType: 'empty', data: [] };
        }
        const nodes = this.getNodes();
        if (nodes.length === 0) throw new Error('No Lavalink nodes are currently available.');

        // Query best node first, falling back to backup nodes on error/timeout
        const resolveWithFailover = async (searchQuery, timeoutMs = 6000) => {
            for (const node of nodes) {
                let timer;
                try {
                    const res = await Promise.race([
                        node.rest.resolve(searchQuery),
                        new Promise((_, reject) => {
                            timer = setTimeout(() => reject(new Error('Timeout')), timeoutMs);
                        }),
                    ]);
                    clearTimeout(timer);

                    const parsed = parseLavalinkResult(res);
                    if (res && res.loadType !== 'empty' && res.loadType !== 'error' && parsed.tracks.length > 0) {
                        if (!res.data) res.data = parsed.tracks;
                        if (!res.tracks) res.tracks = parsed.tracks;
                        return res;
                    }
                } catch {
                    clearTimeout(timer);
                }
            }
            return null;
        };

        const trimmedQuery = String(query || '').trim();
        const isUrl = /^(https?:\/\/|spotify:)/i.test(trimmedQuery);

        // 1. Direct URLs & Spotify URIs
        if (isUrl) {
            if (/^https?:\/\//i.test(trimmedQuery)) {
                const directRes = await resolveWithFailover(trimmedQuery, 6000);
                if (directRes) return directRes;
            }

            // Client-side fallback for Spotify URLs / URIs
            if (SpotifyResolver.isSpotifyUrl(trimmedQuery)) {
                const spData = await SpotifyResolver.resolveUrl(trimmedQuery);
                if (spData && spData.tracks && spData.tracks.length > 0) {
                    if (spData.type === 'track') {
                        const trackRes = await resolveWithFailover(`ytsearch:${spData.tracks[0].query}`);
                        if (trackRes) return trackRes;
                    } else {
                        const resolvedTracks = spData.tracks.map((tr) => ({
                            info: {
                                title: tr.title,
                                author: tr.artist,
                                length: tr.duration || 0,
                                artworkUrl: tr.thumbnail,
                                uri: tr.uri || null,
                                isSeekable: true,
                                isStream: false,
                                identifier: null,
                            },
                            query: tr.query,
                            encoded: null,
                        }));
                        return {
                            loadType: 'playlist',
                            data: {
                                info: { name: spData.title || 'Spotify Playlist' },
                                tracks: resolvedTracks
                            }
                        };
                    }
                }
            }

            // Client-side fallback for YouTube URLs if Lavalink direct URL resolve failed
            if (YouTubeResolver.isYouTubeUrl(trimmedQuery)) {
                const ytData = await YouTubeResolver.resolveUrl(trimmedQuery);
                if (ytData && ytData.tracks && ytData.tracks.length > 0) {
                    if (ytData.type === 'track') {
                        const trackRes = await resolveWithFailover(`ytsearch:${ytData.tracks[0].query}`);
                        if (trackRes) return trackRes;
                    } else {
                        const resolvedTracks = ytData.tracks.map((tr) => ({
                            info: {
                                title: tr.title,
                                author: tr.artist,
                                length: 0,
                                artworkUrl: tr.thumbnail,
                                uri: null,
                                isSeekable: true,
                                isStream: false,
                                identifier: null,
                            },
                            query: tr.query,
                            encoded: null,
                        }));
                        return {
                            loadType: 'playlist',
                            data: {
                                info: { name: ytData.title || 'YouTube Playlist' },
                                tracks: resolvedTracks
                            }
                        };
                    }
                }
            }

            return { loadType: 'empty', data: [] };
        }

        // 2. Explicit prefix already present in query
        const hasPrefix = /^(ytsearch|spsearch|scsearch|amsearch|dzsearch|bcsearch|jiosaavn|youtube|spotify|soundcloud|apple|deezer|bandcamp):/i.test(trimmedQuery);
        if (hasPrefix) {
            const res = await resolveWithFailover(trimmedQuery, 6000);
            if (res) return res;
        }

        // 3. Clean user query
        const cleanQuery = trimmedQuery.replace(/^(ytsearch|spsearch|scsearch|amsearch|dzsearch|bcsearch|jiosaavn|youtube|spotify|soundcloud|apple|deezer|bandcamp|yt|sp|sc|am|dz|bc):/i, '').trim();
        if (!cleanQuery) return { loadType: 'empty', data: [] };

        // 4. Source-based targeted search
        const sourceMap = {
            'ytsearch': 'ytsearch',
            'youtube': 'ytsearch',
            'spsearch': 'spsearch',
            'spotify': 'spsearch',
            'scsearch': 'scsearch',
            'soundcloud': 'scsearch',
            'amsearch': 'amsearch',
            'apple': 'amsearch',
            'dzsearch': 'dzsearch',
            'deezer': 'dzsearch',
            'bcsearch': 'bcsearch',
            'bandcamp': 'bcsearch',
        };

        const targetPrefix = sourceMap[source];
        if (targetPrefix) {
            const targetedRes = await resolveWithFailover(`${targetPrefix}:${cleanQuery}`, 6000);
            if (targetedRes) return targetedRes;
        }

        // 5. Primary Search: YouTube via Lavalink
        const ytRes = await resolveWithFailover(`ytsearch:${cleanQuery}`, 5000);
        if (ytRes) return ytRes;

        // 6. Secondary Fallback: Spotify via Lavalink
        const spRes = await resolveWithFailover(`spsearch:${cleanQuery}`, 5000);
        if (spRes) return spRes;

        // 7. Tertiary Fallback: SoundCloud via Lavalink
        const scRes = await resolveWithFailover(`scsearch:${cleanQuery}`, 5000);
        if (scRes) return scRes;

        return { loadType: 'empty', data: [] };
    }

    /**
     * Cleanup watchdog, reconnect timers, and Lavalink nodes on shutdown
     */
    destroy() {
        this._isDestroyed = true;
        if (this._watchdogInterval) {
            clearInterval(this._watchdogInterval);
            this._watchdogInterval = null;
        }
        for (const timer of this._reconnectTimers.values()) {
            clearTimeout(timer);
        }
        this._reconnectTimers.clear();
        this._reconnectingNodes.clear();
        this._reconnectAttempts.clear();
        this._creatingPlayers.clear();

        if (this.shoukaku?.nodes) {
            for (const node of this.shoukaku.nodes.values()) {
                try {
                    node.disconnect?.(1000, 'Bot shutdown');
                } catch {}
            }
        }
    }
}

export default MusicManager;
