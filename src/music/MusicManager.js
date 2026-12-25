import { Shoukaku, Connectors, Node } from 'shoukaku';
import { Kazagumo } from 'kazagumo';
import QueueManager from './QueueManager.js';
import { setupPlayerEvents } from './PlayerEvents.js';
import SpotifyResolver from './SpotifyResolver.js';
import YouTubeResolver from './YouTubeResolver.js';
import { checkRestrictedSong } from '../utils/validators.js';
import Logger from '../utils/logger.js';

class MusicManager {
    /**
     * @param {LyricFlowClient} client
     */
    constructor(client) {
        this.client = client;

        /** @type {Map<string, QueueManager>} Guild ID → QueueManager */
        this.queues = new Map();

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
            reconnectTries: 10,
            reconnectInterval: 5, // 5 seconds interval between initial Shoukaku attempts
            restTimeout: 15,
            moveOnDisconnect: true,
        });

        // Use unified Shoukaku instance
        this.shoukaku = this.kazagumo.shoukaku;

        this._bindEvents();
        this._startWatchdog();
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
            const node = this.shoukaku?.nodes?.get(name);
            if (!node || node.state === 3 /* DISCONNECTED */) {
                this._scheduleNodeReconnect(name, 'error', { error: errDetail });
            }
        });

        this.shoukaku.on('close', (name, code, reason) => {
            const reasonStr = reason || (code === 1006 ? 'Abnormal closure (TCP/Tunnel reset)' : 'Socket closed');
            Logger.warn(`[Lavalink Auto-Reconnect] Node "${name}" connection closed (Code: ${code}, Reason: "${reasonStr}"). Triggering auto-reconnect...`);
            this._scheduleNodeReconnect(name, 'close', { code, reason: reasonStr });
        });

        this.shoukaku.on('disconnect', (name, count) => {
            Logger.warn(`[Lavalink Auto-Reconnect] Node "${name}" disconnected (Migrated players: ${count}). Scheduling persistent retry loop...`);
            this._scheduleNodeReconnect(name, 'disconnect', { count });
        });

        this.kazagumo.on('error', (name, error) => {
            Logger.warn(`Kazagumo node "${name}" error:`, error?.message || error);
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
     * Handles any closure reason (network drop, Lavalink restart, 1006 abnormal, etc.)
     * Uses jittered exponential backoff and retries indefinitely until reconnected.
     * @param {string} name - Node name
     * @param {string} triggerReason - Event trigger (close, disconnect, error, watchdog)
     * @param {object} [details={}] - Contextual event details
     */
    _scheduleNodeReconnect(name, triggerReason, details = {}) {
        if (this._isDestroyed) return;
        if (this._reconnectTimers.has(name) || this._reconnectingNodes.has(name)) {
            return;
        }

        const node = this.shoukaku?.nodes?.get(name);
        if (node && node.state === 1 /* CONNECTED */) {
            this._clearNodeReconnect(name);
            return;
        }

        const attempt = (this._reconnectAttempts.get(name) || 0) + 1;
        this._reconnectAttempts.set(name, attempt);

        // Exponential backoff with random jitter (2.5s, 3.5s, 5s ... max 15s)
        const delay = Math.min(15000, 2500 + (Math.min(attempt, 10) * 1200)) + Math.floor(Math.random() * 500);

        Logger.lavalink(`[Lavalink Auto-Reconnect] Scheduling reconnection for node "${name}" in ${Math.round(delay / 1000)}s (Attempt #${attempt}, Trigger: ${triggerReason})...`);

        const timer = setTimeout(async () => {
            this._reconnectTimers.delete(name);
            await this._reconnectNode(name);
        }, delay);

        this._reconnectTimers.set(name, timer);
    }

    /**
     * Perform the actual node reconnection attempt
     * @param {string} name - Node name
     */
    async _reconnectNode(name) {
        if (this._isDestroyed) return;

        const node = this.shoukaku?.nodes?.get(name);
        if (node && node.state === 1 /* CONNECTED */) {
            this._clearNodeReconnect(name);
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
                // If node was somehow unmapped, recreate from configuration
                const nodeConfig = this.configuredNodes.find(n => n.name === name);
                if (nodeConfig) {
                    const newNode = new Node(this.shoukaku, nodeConfig);
                    this.shoukaku.nodes.set(name, newNode);
                    await newNode.connect();
                }
            }

            const updatedNode = this.shoukaku?.nodes?.get(name);
            if (updatedNode && updatedNode.state === 1 /* CONNECTED */) {
                Logger.lavalink(`[Lavalink Auto-Reconnect] Node "${name}" successfully reconnected on attempt #${attempt}!`);
                this._clearNodeReconnect(name);
                await this._recoverPlayersAfterReconnect(name);
            } else {
                this._reconnectingNodes.delete(name);
                this._scheduleNodeReconnect(name, 'retry');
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
            for (const config of this.configuredNodes) {
                const node = this.shoukaku.nodes.get(config.name);
                const isConnected = node && (node.state === 1 /* CONNECTED */ || node.state === 0 /* CONNECTING */);
                if (!isConnected && !this._reconnectTimers.has(config.name) && !this._reconnectingNodes.has(config.name)) {
                    Logger.lavalink(`[Lavalink Watchdog] Node "${config.name}" is offline. Triggering auto-reconnect...`);
                    this._scheduleNodeReconnect(config.name, 'watchdog');
                }
            }
        }, 15000);
    }

    /**
     * Recover active guild players after a Lavalink node reconnects
     * Ensures playback resumes smoothly without user re-triggering commands
     * @param {string} nodeName
     */
    async _recoverPlayersAfterReconnect(nodeName) {
        // Allow Shoukaku internal session & voice websocket handshake 1.5s to settle
        await new Promise(r => setTimeout(r, 1500));

        for (const [guildId, queue] of this.queues.entries()) {
            try {
                if (queue._isDestroyed || queue.manuallyStopped || !queue.current) continue;

                const player = queue.player;
                const isPlaying = player?.playing || (player?.shoukaku?.track && !player?.shoukaku?.paused);

                if (!isPlaying && !queue.paused) {
                    Logger.music(`[Lavalink Player Recovery] Re-syncing playback in guild ${guildId} for "${queue.current.info?.title}"...`);
                    await queue.play().catch(err => {
                        Logger.warn(`[Lavalink Player Recovery] Failed to auto-resume playback in guild ${guildId}: ${err?.message || err}`);
                    });
                }
            } catch (err) {
                Logger.error(`[Lavalink Player Recovery] Error recovering player in guild ${guildId}:`, err);
            }
        }
    }

    /**
     * Get all connected & active Lavalink nodes
     * @returns {Array}
     */
    getNodes() {
        if (!this.shoukaku || !this.shoukaku.nodes) return [];
        return Array.from(this.shoukaku.nodes.values()).filter((n) => n.state === 2 || n.state === 1);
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
     * Create a player and queue for a guild
     * @param {string} guildId
     * @param {string} voiceChannelId
     * @param {string} textChannelId
     * @param {number} shardId
     * @returns {Promise<QueueManager>}
     */
    async createPlayer(guildId, voiceChannelId, textChannelId, shardId = 0) {
        let queue = this.queues.get(guildId);
        if (queue) {
            queue.textChannelId = textChannelId;
            return queue;
        }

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
        queue = new QueueManager({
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
        queue.volume = settings?.default_volume || 80;
        queue.twentyFourSeven = !!settings?.twenty_four_seven;
        queue.autoplay = !!settings?.autoplay;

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
        }

        this.queues.set(guildId, queue);
        Logger.music(`Kazagumo Player created for guild ${guildId} in channel ${voiceChannelId}`);

        return queue;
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
            }

            try {
                await this.shoukaku.leaveVoiceChannel(guildId);
            } catch {
                // Player might already be disconnected
            }

            Logger.music(`Player destroyed for guild ${guildId}`);
        } finally {
            setTimeout(() => {
                this._destroyingGuilds?.delete(guildId);
            }, 1000);
        }
    }

    /**
     * Search for tracks using Lavalink v4 with native multi-source support (YouTube Primary)
     * (YouTube, Spotify, SoundCloud, Apple Music, Deezer, Bandcamp, Twitch, Vimeo, etc.)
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

        // Fast parallel search across all nodes with timeout
        const resolveParallel = async (searchQuery, timeoutMs = 6000) => {
            const promises = nodes.map(async (node) => {
                let timer;
                const timeoutPromise = new Promise((_, reject) => {
                    timer = setTimeout(() => reject(new Error('Timeout')), timeoutMs);
                });

                const fetchPromise = (async () => {
                    try {
                        const res = await node.rest.resolve(searchQuery);
                        if (timer) clearTimeout(timer);
                        const rawTracks = Array.isArray(res?.tracks) ? res.tracks :
                            (Array.isArray(res?.data) ? res.data :
                            (res?.data?.tracks || (res?.data?.encoded ? [res.data] : [])));

                        const hasData = res && res.loadType !== 'empty' && res.loadType !== 'error' && rawTracks.length > 0;
                        if (hasData) {
                            if (!res.data) res.data = rawTracks;
                            if (!res.tracks) res.tracks = rawTracks;
                            return res;
                        }
                    } catch {
                        if (timer) clearTimeout(timer);
                    }
                    throw new Error('No data');
                })();

                return Promise.race([fetchPromise, timeoutPromise]);
            });

            try {
                return await Promise.any(promises);
            } catch {
                return null;
            }
        };

        const isUrl = /^https?:\/\//.test(query);

        // 1. Direct URLs (YouTube, Spotify, SoundCloud, Apple Music, Deezer, Bandcamp, Twitch, Vimeo, etc.)
        if (isUrl) {
            const directRes = await resolveParallel(query, 6000);
            if (directRes && directRes.data && directRes.loadType !== 'empty' && directRes.loadType !== 'error') {
                return directRes;
            }

            // Client-side fallback for Spotify URLs if needed
            if (SpotifyResolver.isSpotifyUrl(query)) {
                const spData = await SpotifyResolver.resolveUrl(query);
                if (spData && spData.tracks && spData.tracks.length > 0) {
                    if (spData.type === 'track') {
                        const trackRes = await resolveParallel(`ytsearch:${spData.tracks[0].query}`);
                        if (trackRes?.data) return trackRes;
                    } else {
                        const resolvedTracks = [];
                        for (let i = 0; i < spData.tracks.length; i++) {
                            const tr = spData.tracks[i];
                            resolvedTracks.push({
                                info: {
                                    title: tr.title,
                                    author: tr.artist,
                                    length: tr.duration || 0,
                                    artworkUrl: tr.thumbnail,
                                    uri: query,
                                    isSeekable: true,
                                    isStream: false,
                                    identifier: null,
                                },
                                query: tr.query,
                                encoded: null,
                            });
                        }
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
        }

        // 2. Explicit prefix already present in query
        const hasPrefix = /^(ytsearch|spsearch|scsearch|amsearch|dzsearch|bcsearch|jiosaavn|youtube|spotify|soundcloud|apple|deezer|bandcamp):/.test(query);
        if (hasPrefix) {
            const res = await resolveParallel(query, 6000);
            if (res && res.data && res.loadType !== 'empty' && res.loadType !== 'error') {
                return res;
            }
        }

        // 3. Clean user query
        const cleanQuery = query.replace(/^(ytsearch|spsearch|scsearch|amsearch|dzsearch|bcsearch|jiosaavn|youtube|spotify|soundcloud|apple|deezer|bandcamp|yt|sp|sc|am|dz|bc):/i, '').trim();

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
            const targetedRes = await resolveParallel(`${targetPrefix}:${cleanQuery}`, 6000);
            if (targetedRes && targetedRes.data && targetedRes.loadType !== 'empty' && targetedRes.loadType !== 'error') {
                return targetedRes;
            }
        }

        // 5. Primary Search: YouTube via Lavalink
        const ytRes = await resolveParallel(`ytsearch:${cleanQuery}`, 5000);
        if (ytRes && ytRes.data && ytRes.loadType !== 'empty' && ytRes.loadType !== 'error') {
            return ytRes;
        }

        // 6. Secondary Fallback: Spotify via Lavalink
        const spRes = await resolveParallel(`spsearch:${cleanQuery}`, 5000);
        if (spRes && spRes.data && spRes.loadType !== 'empty' && spRes.loadType !== 'error') {
            return spRes;
        }

        // 7. Tertiary Fallback: SoundCloud via Lavalink
        const scRes = await resolveParallel(`scsearch:${cleanQuery}`, 5000);
        if (scRes && scRes.data && scRes.loadType !== 'empty' && scRes.loadType !== 'error') {
            return scRes;
        }

        return { loadType: 'empty', data: [] };
    }
}

export default MusicManager;
