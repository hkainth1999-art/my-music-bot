import { LoopMode, Defaults, Emoji, Colors } from '../utils/constants.js';
import { v2Reply } from '../utils/v2Reply.js';
import { parseLavalinkResult } from '../utils/formatters.js';
import Logger from '../utils/logger.js';
import { updateVoiceChannelStatus, updateNowPlayingPanel } from './PlayerEvents.js';
import SpotifyResolver from './SpotifyResolver.js';
import YouTubeResolver from './YouTubeResolver.js';

/**
 * Safely call player methods regardless of synchronous/asynchronous or promise returning state
 */
async function safeCall(fn) {
    try {
        const res = fn();
        if (res && typeof res.catch === 'function') {
            await res.catch(() => {});
        }
        return res;
    } catch {
        return null;
    }
}

class QueueManager {
    /**
     * @param {object} options
     * @param {string} options.guildId - Guild ID
     * @param {string} options.textChannelId - Text channel for now-playing panels
     * @param {string} options.voiceChannelId - Voice channel ID
     * @param {object} options.player - Shoukaku Player instance
     * @param {LyricFlowClient} options.client - Bot client
     */
    constructor({ guildId, textChannelId, voiceChannelId, player, client }) {
        this.guildId = guildId;
        this.textChannelId = textChannelId;
        this.voiceChannelId = voiceChannelId;
        this.player = player;
        this.client = client;

        /** @type {Array} Queue of tracks (Lavalink track objects with .requester attached) */
        this.tracks = [];

        /** @type {object|null} Currently playing track */
        this.current = null;

        /** @type {object|null} Previously played track (for 'previous' functionality) */
        this.previous = null;

        /** @type {string} Loop mode: 'off', 'track', 'queue' */
        this.loop = LoopMode.OFF;

        /** @type {boolean} Whether autoplay is enabled */
        this.autoplay = false;

        /** @type {boolean} Whether playback is paused */
        this.paused = false;

        /** @type {number} Volume (0-150) */
        this.volume = Defaults.VOLUME;

        /** @type {boolean} Whether player was manually stopped */
        this.manuallyStopped = false;

        /** @type {import('discord.js').Message|null} Now playing panel message */
        this.nowPlayingMessage = null;

        /** @type {NodeJS.Timeout|null} Idle disconnect timeout */
        this.idleTimeout = null;

        /** @type {string|null} Active audio filter name */
        this.activeFilter = null;

        /** @type {Array} Recent tracks played in current session for smart recommendations */
        this.sessionHistory = [];

        /** @type {boolean} Flag indicating active track skip transition */
        this._isSkipping = false;

        /** @type {Set<string>} Unique track titles/identifiers/core names played by autoplay in this session */
        this.autoplayPlayedSet = new Set();

        /** @type {NodeJS.Timeout|null} Timer for 10-second autoplay pre-queue check */
        this._autoplayPrequeueTimeout = null;

        /** @type {string|null} Current track identifier that has already been pre-queued for */
        this._autoplayPrequeuedForId = null;

        /** @type {boolean} Flag indicating active background pre-queue fetching */
        this._isPrequeueingAutoplay = false;

        /** @type {number} Last known playback position in ms */
        this.lastPosition = 0;

        /** @type {number|null} Optional override start position for reconnect recovery */
        this._resumePosition = null;

        /** @type {NodeJS.Timeout|null} Timer for continuous natural end transition fade-out */
        this._transitionFadeTimeout = null;

        /** @type {number} Cancellation token for smooth volume ramps */
        this._transitionToken = 0;

        /** @type {string|null} Track identifier that already started a continuous end fade-out */
        this._activeTransitionTrackId = null;

        /** @type {boolean} True only when advancing naturally from a finished track (no skip) */
        this._shouldFadeInNext = false;
    }

    /**
     * Add one or more tracks to the queue (capped at Defaults.MAX_QUEUE_SIZE)
     * If an autoplay track was pre-queued and user adds new tracks, remove the autoplay track
     * @param {object|object[]} tracks - Track(s) to add
     */
    add(tracks) {
        const toAdd = (Array.isArray(tracks) ? tracks : [tracks]).filter(Boolean);
        // If an autoplay track was pre-queued waiting at the end and user is adding real tracks, remove the pre-queued autoplay track
        if (this.tracks.length === 1 && this.tracks[0]?.isAutoplay && !toAdd.some(t => t?.isAutoplay)) {
            this.tracks.shift();
            this._autoplayPrequeuedForId = null;
        }
        const maxQueue = Defaults.MAX_QUEUE_SIZE || 500;
        const availableSlots = Math.max(0, maxQueue - this.tracks.length);
        if (availableSlots > 0) {
            this.tracks.push(...toAdd.slice(0, availableSlots));
        }
        if (this.tracks.length > 0) {
            this._clearAutoplayPrequeueTimeout();
        }
    }

    /**
     * Remove a track by index (0-based)
     * @param {number} index
     * @returns {object|null} Removed track or null
     */
    remove(index) {
        if (index < 0 || index >= this.tracks.length) return null;
        return this.tracks.splice(index, 1)[0];
    }

    /**
     * Move a track from one position to another
     * @param {number} from - Source index (0-based)
     * @param {number} to - Destination index (0-based)
     * @returns {boolean}
     */
    move(from, to) {
        if (from < 0 || from >= this.tracks.length) return false;
        if (to < 0 || to >= this.tracks.length) return false;
        const [track] = this.tracks.splice(from, 1);
        this.tracks.splice(to, 0, track);
        return true;
    }

    /**
     * Shuffle the queue (Fisher-Yates algorithm)
     */
    shuffle() {
        for (let i = this.tracks.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.tracks[i], this.tracks[j]] = [this.tracks[j], this.tracks[i]];
        }
    }

    /**
     * Clear the entire queue
     */
    clear() {
        this.tracks = [];
        this._autoplayPrequeuedForId = null;
        this._clearAutoplayPrequeueTimeout();
        if (this.autoplay && this.loop === LoopMode.OFF && this.current) {
            this._scheduleAutoplayPrequeue();
        }
        this.updateNowPlayingPanel().catch(() => {});
    }

    /**
     * Get the total number of tracks in queue (not including current)
     */
    get size() {
        return this.tracks.length;
    }

    /**
     * Get total duration of all tracks in queue
     */
    get totalDuration() {
        return this.tracks.reduce((sum, t) => sum + (t.info?.length || 0), 0);
    }

    // ─── Playback Control ───────────────────────────────────────

    /**
     * Start playing the next track in queue
     * If no current track, shifts from queue
     */
    async play() {
        if (!this.current && this.tracks.length === 0) {
            return await this._handleEmpty();
        }

        if (!this.current) {
            this.current = this.tracks.shift();
        }

        if (this.current) {
            this.sessionHistory.push(this.current);
            if (this.sessionHistory.length > 30) {
                this.sessionHistory.shift();
            }
        }

        try {
            let encodedTrack = this.current.encoded || this.current.track || (typeof this.current === 'string' ? this.current : null);

            // Dynamic stream resolution for lazy-loaded tracks
            if (!encodedTrack && this.current) {
                const searchStr = this.current.query || `${this.current.info?.title || ''} ${this.current.info?.author || ''}`.trim();
                if (searchStr) {
                    const res = await this.client.music.search(searchStr, 'auto').catch(() => null);
                    const parsed = parseLavalinkResult(res);
                    const firstTrack = parsed.tracks?.[0] || null;
                    if (firstTrack) {
                        encodedTrack = firstTrack.encoded || firstTrack.track;
                        this.current.encoded = encodedTrack;
                        if (firstTrack.info) {
                            if (!this.current.info.identifier) this.current.info.identifier = firstTrack.info.identifier;
                            if (!this.current.info.uri) this.current.info.uri = firstTrack.info.uri;
                            if (!this.current.info.artworkUrl) this.current.info.artworkUrl = firstTrack.info.artworkUrl;
                            if (!this.current.info.length && firstTrack.info.length) this.current.info.length = firstTrack.info.length;
                        }
                    }
                }
            }

            if (!encodedTrack) {
                throw new Error(`Could not resolve stream for track: ${this.current.info?.title || 'Unknown'}`);
            }

            const startPosition = this._resumePosition > 0 ? this._resumePosition : 0;
            this._resumePosition = null;
            this.lastPosition = startPosition;

            // Call Shoukaku directly first to avoid KazagumoPlayer throwing on raw Lavalink tracks
            if (this.player?.shoukaku && typeof this.player.shoukaku.playTrack === 'function') {
                await this.player.shoukaku.playTrack({ track: { encoded: encodedTrack }, position: startPosition });
            } else if (typeof this.player?.playTrack === 'function') {
                await this.player.playTrack({ track: { encoded: encodedTrack }, position: startPosition });
            } else if (typeof this.player?.play === 'function') {
                await this.player.play(this.current);
            }

            const useContinuousFadeIn = Boolean(this._shouldFadeInNext && !this._isSkipping && !this.manuallyStopped);
            this._shouldFadeInNext = false;
            this._clearContinuousTransition();

            this.paused = false;
            this.manuallyStopped = false;

            const targetVolume = this.volume ?? 80;
            if (useContinuousFadeIn && targetVolume > 15 && startPosition === 0) {
                const startSoftVol = Math.max(15, Math.round(targetVolume * 0.25));
                await this._setRawPlayerVolume(startSoftVol).catch(() => {});
                this._runVolumeRamp(startSoftVol, targetVolume, 1200, 5).catch(() => {});
            } else {
                // Skip / initial play / reconnect starts instantaneously at full configured volume
                await this.setVolume(targetVolume, false).catch(() => {});
            }

            // Reset prequeue tracking for new track if different
            const currentTrackId = this.current?.info?.identifier || this.current?.info?.uri || this.current?.info?.title;
            if (this._autoplayPrequeuedForId !== currentTrackId) {
                this._autoplayPrequeuedForId = null;
            }

            // Schedule smart autoplay pre-queue check (automatically add song 10s before ending)
            this._scheduleAutoplayPrequeue(startPosition);

            // Schedule smooth continuous-playback transition (only triggers when not skipping)
            this._scheduleContinuousTransition(startPosition);

            // Pre-buffer next track for gapless smooth transitions
            this._preloadNextTrack();
        } catch (err) {
            Logger.error(`Failed to play track in guild ${this.guildId}`, err);
            this.current = null;
            if (this.tracks.length > 0) {
                return this.play();
            }
            await this._handleEmpty();
        }
    }

    /**
     * Skip to the next track immediately (zero transition/fade delay)
     */
    async skip() {
        this._clearAutoplayPrequeueTimeout();
        this._clearContinuousTransition();
        this._shouldFadeInNext = false;
        this._autoplayPrequeuedForId = null;
        await this.deleteNowPlayingMessage();
        this._isSkipping = true;

        try {
            this.previous = this.current;
            this.current = null;

            if (this.loop === LoopMode.QUEUE && this.previous) {
                this.tracks.push(this.previous);
            }

            // If there are more tracks in queue, play next
            if (this.tracks.length > 0) {
                return await this.play();
            }

            // Autoplay: fetch smart recommendation track
            if (this.autoplay && this.previous) {
                const autoTrack = await this._fetchAutoplayTrack(this.previous);
                if (autoTrack) {
                    autoTrack.isAutoplay = true;
                    this.add(autoTrack);
                    return await this.play();
                }
            }

            // Queue is empty: stop player and trigger queue end cleanup
            if (this.player?.shoukaku && typeof this.player.shoukaku.stopTrack === 'function') {
                await safeCall(() => this.player.shoukaku.stopTrack());
            } else if (typeof this.player?.stopTrack === 'function') {
                await safeCall(() => this.player.stopTrack());
            } else if (typeof this.player?.stop === 'function') {
                await safeCall(() => this.player.stop());
            }
            return await this._handleEmpty();
        } finally {
            this._isSkipping = false;
        }
    }

    /**
     * Replay previous track or go back to previous track
     * @returns {Promise<boolean>}
     */
    async previousTrack() {
        if (!this.previous) return false;

        this._clearAutoplayPrequeueTimeout();
        this._clearContinuousTransition();
        this._shouldFadeInNext = false;
        this._autoplayPrequeuedForId = null;
        await this.deleteNowPlayingMessage();
        this._isSkipping = true;

        try {
            if (this.current) {
                this.tracks.unshift(this.current);
            }
            this.current = this.previous;
            this.previous = null;
            await this.play();
            return true;
        } finally {
            this._isSkipping = false;
        }
    }

    /**
     * Skip to a specific track position in the queue (1-indexed)
     * @param {number} position - Position in queue (1-indexed)
     * @returns {Promise<object|null>} The track skipped to
     */
    async skipto(position) {
        if (position < 1 || position > this.tracks.length) return null;

        if (position > 1) {
            const skipped = this.tracks.splice(0, position - 1);
            if (this.loop === LoopMode.QUEUE) {
                this.tracks.push(...skipped);
            }
        }

        const targetTrack = this.tracks[0];
        await this.skip();
        return targetTrack;
    }

    /**
     * Update the active Now Playing panel UI message
     */
    async updateNowPlayingPanel() {
        if (this.client) {
            await updateNowPlayingPanel(this, this.client).catch(() => {});
        }
    }

    /**
     * Pause playback
     */
    async pause() {
        this.paused = true;
        this._clearAutoplayPrequeueTimeout();
        this._clearContinuousTransition();
        await this._setRawPlayerVolume(this.volume ?? 80).catch(() => {});
        if (this.player?.shoukaku && typeof this.player.shoukaku.setPaused === 'function') {
            await safeCall(() => this.player.shoukaku.setPaused(true));
        } else if (typeof this.player?.setPaused === 'function') {
            await safeCall(() => this.player.setPaused(true));
        } else if (typeof this.player?.pause === 'function') {
            await safeCall(() => this.player.pause(true));
        }
        await this.updateNowPlayingPanel();
    }

    /**
     * Resume playback
     */
    async resume() {
        this.paused = false;
        await this._setRawPlayerVolume(this.volume ?? 80).catch(() => {});
        if (this.player?.shoukaku && typeof this.player.shoukaku.setPaused === 'function') {
            await safeCall(() => this.player.shoukaku.setPaused(false));
        } else if (typeof this.player?.setPaused === 'function') {
            await safeCall(() => this.player.setPaused(false));
        } else if (typeof this.player?.pause === 'function') {
            await safeCall(() => this.player.pause(false));
        }
        this._scheduleAutoplayPrequeue(this.lastPosition);
        this._scheduleContinuousTransition(this.lastPosition);
        await this.updateNowPlayingPanel();
    }

    /**
     * Stop playback and clear the queue
     */
    async stop() {
        this.manuallyStopped = true;
        this._clearAutoplayPrequeueTimeout();
        this._clearContinuousTransition();
        this._shouldFadeInNext = false;
        this._autoplayPrequeuedForId = null;
        this._isPrequeueingAutoplay = false;
        this.tracks = [];
        this.current = null;
        this.previous = null;
        this.paused = false;
        this.lastPosition = 0;
        this._resumePosition = null;
        this.loop = LoopMode.OFF;
        this.autoplay = false;
        this.activeFilter = null;
        if (this.player?.shoukaku && typeof this.player.shoukaku.stopTrack === 'function') {
            await safeCall(() => this.player.shoukaku.stopTrack());
        } else if (typeof this.player?.stopTrack === 'function') {
            await safeCall(() => this.player.stopTrack());
        } else if (typeof this.player?.stop === 'function') {
            await safeCall(() => this.player.stop());
        }
    }

    /**
     * Seek to a position in the current track
     * @param {number} position - Position in milliseconds
     */
    async seek(position) {
        const clampedPos = Math.max(0, Number(position) || 0);
        this.lastPosition = clampedPos;
        this._clearContinuousTransition();
        await this._setRawPlayerVolume(this.volume ?? 80).catch(() => {});
        if (this.player?.shoukaku && typeof this.player.shoukaku.seekTo === 'function') {
            await safeCall(() => this.player.shoukaku.seekTo(clampedPos));
        } else if (typeof this.player?.seekTo === 'function') {
            await safeCall(() => this.player.seekTo(clampedPos));
        } else if (typeof this.player?.seek === 'function') {
            await safeCall(() => this.player.seek(clampedPos));
        }
        this._scheduleAutoplayPrequeue(clampedPos);
        this._scheduleContinuousTransition(clampedPos);
    }

    async _setRawPlayerVolume(volPercent) {
        const clamped = Math.max(0, Math.min(150, Number(volPercent) || 0));
        if (this.player?.shoukaku && typeof this.player.shoukaku.setVolume === 'function') {
            await safeCall(() => this.player.shoukaku.setVolume(clamped / 100));
        } else if (typeof this.player?.setGlobalVolume === 'function') {
            await safeCall(() => this.player.setGlobalVolume(clamped));
        } else if (typeof this.player?.setVolume === 'function') {
            await safeCall(() => this.player.setVolume(clamped));
        }
    }

    _clearContinuousTransition() {
        this._transitionToken++;
        if (this._transitionFadeTimeout) {
            clearTimeout(this._transitionFadeTimeout);
            this._transitionFadeTimeout = null;
        }
        this._activeTransitionTrackId = null;
    }

    async _runVolumeRamp(fromVol, toVol, durationMs, steps = 6) {
        const token = ++this._transitionToken;
        if (!this.player || steps <= 0 || durationMs <= 0) return false;
        const stepDelay = Math.max(40, Math.floor(durationMs / steps));
        const delta = toVol - fromVol;

        for (let i = 1; i <= steps; i++) {
            await new Promise((r) => setTimeout(r, stepDelay));
            if (this._isDestroyed || this._isSkipping || this.manuallyStopped || this.paused || this._transitionToken !== token) {
                return false;
            }
            const nextVol = Math.round(fromVol + (delta * i) / steps);
            await this._setRawPlayerVolume(nextVol);
        }
        return true;
    }

    _scheduleContinuousTransition(forcedPosition = null) {
        if (this._transitionFadeTimeout) {
            clearTimeout(this._transitionFadeTimeout);
            this._transitionFadeTimeout = null;
        }

        if (this._isDestroyed || this._isSkipping || this.manuallyStopped || !this.current || this.paused) return;
        if (this.loop === LoopMode.TRACK) return;

        const hasNextTrack = this.tracks.length > 0 || (this.autoplay && this.loop === LoopMode.OFF);
        if (!hasNextTrack) return;

        const duration = this.current.info?.length || 0;
        if (this.current.info?.isStream || duration <= 12000) return;

        const trackId = this.current.info?.identifier || this.current.info?.uri || this.current.info?.title;
        if (this._activeTransitionTrackId === trackId) return;

        const currentPos = forcedPosition ?? (this.player?.position ?? this.player?.shoukaku?.position ?? this.lastPosition ?? 0);
        const remaining = duration - currentPos;
        const fadeLeadMs = 2200;

        if (remaining <= fadeLeadMs && remaining > 400) {
            this._triggerContinuousFadeOut();
        } else if (remaining > fadeLeadMs) {
            this._transitionFadeTimeout = setTimeout(() => {
                this._transitionFadeTimeout = null;
                this._triggerContinuousFadeOut();
            }, remaining - fadeLeadMs);
            this._transitionFadeTimeout.unref?.();
        }
    }

    async _triggerContinuousFadeOut() {
        if (this._isDestroyed || this._isSkipping || this.manuallyStopped || this.paused || !this.current) return;
        if (this.loop === LoopMode.TRACK) return;
        const hasNextTrack = this.tracks.length > 0 || (this.autoplay && this.loop === LoopMode.OFF);
        if (!hasNextTrack) return;

        const trackId = this.current.info?.identifier || this.current.info?.uri || this.current.info?.title;
        if (this._activeTransitionTrackId === trackId) return;
        this._activeTransitionTrackId = trackId;

        const currentVol = this.volume ?? 80;
        if (currentVol <= 15) return;
        const targetFloor = Math.max(10, Math.round(currentVol * 0.15));
        await this._runVolumeRamp(currentVol, targetFloor, 1600, 6);
    }

    async setVolume(vol, updatePanel = true) {
        this._transitionToken++;
        this.volume = Math.max(0, Math.min(150, vol));
        await this._setRawPlayerVolume(this.volume);
        if (updatePanel) {
            await this.updateNowPlayingPanel();
        }
    }

    // ─── Loop & Autoplay ────────────────────────────────────────

    /**
     * Set the loop mode
     * @param {string} mode - 'off', 'track', or 'queue'
     */
    setLoop(mode) {
        this.loop = mode;
        if (this.loop !== LoopMode.OFF) {
            this._clearAutoplayPrequeueTimeout();
            if (this.tracks.length === 1 && this.tracks[0]?.isAutoplay) {
                this.tracks.shift();
                this._autoplayPrequeuedForId = null;
            }
        } else if (this.autoplay) {
            this._scheduleAutoplayPrequeue();
        }
        this.updateNowPlayingPanel().catch(() => {});
        return this.loop;
    }

    /**
     * Cycle through loop modes: off → track → queue → off
     * @returns {string} New loop mode
     */
    cycleLoop() {
        switch (this.loop) {
            case LoopMode.OFF: return this.setLoop(LoopMode.TRACK);
            case LoopMode.TRACK: return this.setLoop(LoopMode.QUEUE);
            case LoopMode.QUEUE: return this.setLoop(LoopMode.OFF);
        }
        return this.loop;
    }

    /**
     * Toggle autoplay
     * @returns {boolean} New autoplay state
     */
    toggleAutoplay() {
        return this.setAutoplay(!this.autoplay);
    }

    /**
     * Explicitly set autoplay state and update pre-queueing
     * @param {boolean} enabled
     * @returns {boolean}
     */
    setAutoplay(enabled) {
        this.autoplay = !!enabled;
        if (this.autoplay) {
            this._scheduleAutoplayPrequeue();
        } else {
            this._clearAutoplayPrequeueTimeout();
            this._autoplayPrequeuedForId = null;
            if (this.tracks.length === 1 && this.tracks[0]?.isAutoplay) {
                this.tracks.shift();
            }
        }
        this.updateNowPlayingPanel().catch(() => {});
        return this.autoplay;
    }

    // ─── Internal Helpers ───────────────────────────────────────

    /**
     * Handle the track end event — determine what to play next
     * Called by PlayerEvents
     * @param {string} reason - Track end reason from Lavalink
     */
    async handleTrackEnd(reason) {
        // If track skip is in progress or track was replaced/cleaned up, ignore end event of the replaced track
        if (this._isDestroyed || this._isHandlingEnd || this._isSkipping || reason === 'replaced' || reason === 'cleanup') return;
        this._isHandlingEnd = true;

        try {
            // If manually stopped by user command/button, do not send queue-ended message
            if (this.manuallyStopped) {
                this.manuallyStopped = false;
                await this.deleteNowPlayingMessage();
                await this.client.music.destroyPlayer(this.guildId);
                return;
            }

            await this.deleteNowPlayingMessage();

            this.previous = this.current;

            // Loop track: replay the same track unless it failed to load
            if (this.loop === LoopMode.TRACK && reason !== 'loadFailed') {
                return await this.play();
            }

            // Loop queue: push current to end and play next
            if (this.loop === LoopMode.QUEUE && this.current && reason !== 'loadFailed') {
                this.tracks.push(this.current);
            }

            this.current = null;

            // If there are more tracks, play next (with continuous transition fade-in if finished naturally)
            if (this.tracks.length > 0) {
                this._shouldFadeInNext = reason === 'finished';
                return await this.play();
            }

            // Autoplay: try to find a related track
            if (this.autoplay && this.previous) {
                const autoTrack = await this._fetchAutoplayTrack();
                if (autoTrack) {
                    autoTrack.isAutoplay = true;
                    this.add(autoTrack);
                    this._shouldFadeInNext = reason === 'finished';
                    return await this.play();
                }
            }

            // Queue is empty naturally — send Queue Ended message and clean up / stay 24/7
            await this._handleEmpty();
        } finally {
            this._isHandlingEnd = false;
        }
    }

    /**
     * Handle empty queue — disconnect immediately or stay based on 24/7 mode
     */
    async _handleEmpty() {
        if (this._isHandlingEmpty || this._isDestroyed) return;
        this._isHandlingEmpty = true;

        try {
            await this.deleteNowPlayingMessage();

            if (this.manuallyStopped) {
                this.manuallyStopped = false;
                await this.client.music.destroyPlayer(this.guildId);
                return;
            }

            try {
                if (this.textChannelId) {
                    const channel = this.client.channels.cache.get(this.textChannelId)
                        || await this.client.channels.fetch(this.textChannelId).catch(() => null);

                    if (channel) {
                        const statusText = this.twentyFourSeven
                            ? `${Emoji.STOPPED || Emoji.STOP} **Queue Ended**\n` +
                              `Queue or track has ended. Staying connected in voice channel (**24/7 Mode Active**).\n` +
                              `-# Use \`-play <song>\` or \`/play\` to start playing music again!`
                            : `${Emoji.STOPPED || Emoji.STOP} **Queue Ended**\n` +
                              `Queue or track has ended. Bot is leaving the voice channel!\n` +
                              `-# Use \`-play <song>\` or \`/play\` to play a song, or \`-24/7\` to make it 24/7 in VC.`;

                        const leaveMsg = v2Reply(statusText, Colors.PRIMARY);
                        await channel.send(leaveMsg).catch(() => {});
                    }
                }
            } catch (err) {
                Logger.error(`Failed to send queue end message in guild ${this.guildId}`, err);
            }

            if (this.twentyFourSeven) {
                Logger.music(`Queue empty in guild ${this.guildId}, staying connected (24/7 mode)`);
                await updateVoiceChannelStatus(this.client, this.voiceChannelId, `${Emoji.STOPPED || Emoji.STOP} Use -play to listen again`);
                return;
            }

            Logger.music(`Queue/Track ended in guild ${this.guildId}, leaving voice channel immediately`);
            await updateVoiceChannelStatus(this.client, this.voiceChannelId, '');
            await this.client.music.destroyPlayer(this.guildId);
        } finally {
            this._isHandlingEmpty = false;
        }
    }

    /**
     * Start the idle disconnect timer
     */
    _startIdleTimeout() {
        this._clearIdleTimeout();
        const timeout = parseInt(process.env.IDLE_TIMEOUT) || Defaults.IDLE_TIMEOUT;

        this.idleTimeout = setTimeout(() => {
            Logger.music(`Idle timeout reached for guild ${this.guildId}, disconnecting`);
            this.client.music.destroyPlayer(this.guildId);
        }, timeout);
    }

    /**
     * Clear the idle disconnect timer
     */
    _clearIdleTimeout() {
        if (this.idleTimeout) {
            clearTimeout(this.idleTimeout);
            this.idleTimeout = null;
        }
    }

    // ─── 10-Second Smart Autoplay Scheduler ──────────────────────

    /**
     * Clear active 10s autoplay pre-queue timer
     */
    _clearAutoplayPrequeueTimeout() {
        if (this._autoplayPrequeueTimeout) {
            clearTimeout(this._autoplayPrequeueTimeout);
            this._autoplayPrequeueTimeout = null;
        }
    }

    /**
     * Schedule smart autoplay pre-queueing exactly 10 seconds before track ends
     * @param {number} [forcedPosition=null] - Optional override position (e.g. from seek)
     */
    _scheduleAutoplayPrequeue(forcedPosition = null) {
        this._clearAutoplayPrequeueTimeout();

        if (!this.autoplay || this.loop !== LoopMode.OFF || !this.current || this.paused) return;
        if (this.tracks.length > 0) return;

        const duration = this.current.info?.length || 0;
        if (this.current.info?.isStream || duration <= 0) return;

        const trackId = this.current.info?.identifier || this.current.info?.uri || this.current.info?.title;
        if (this._autoplayPrequeuedForId === trackId) return;

        const currentPos = forcedPosition ?? (this.player?.position ?? this.player?.shoukaku?.position ?? 0);
        const remaining = duration - currentPos;

        if (remaining <= 10000) {
            this._triggerAutoplayPrequeue();
        } else {
            const delay = remaining - 10000;
            this._autoplayPrequeueTimeout = setTimeout(() => {
                this._autoplayPrequeueTimeout = null;
                this._triggerAutoplayPrequeue();
            }, delay);
        }
    }

    /**
     * Called on player position update to ensure exact 10s pre-queue trigger
     * @param {number} position - Current playback position in ms
     */
    onPositionUpdate(position) {
        this.lastPosition = Number.isFinite(position) ? position : 0;
        if (!this.autoplay || this.loop !== LoopMode.OFF || !this.current || this.paused) return;
        if (this.tracks.length > 0) return;

        const duration = this.current.info?.length || 0;
        if (this.current.info?.isStream || duration <= 0) return;

        const trackId = this.current.info?.identifier || this.current.info?.uri || this.current.info?.title;
        if (this._autoplayPrequeuedForId === trackId) return;

        const remaining = duration - this.lastPosition;
        if (remaining <= 2400 && remaining > 400) {
            this._triggerContinuousFadeOut();
        }
        if (remaining <= 10500 && remaining > 0) {
            this._triggerAutoplayPrequeue();
        }
    }

    /**
     * Trigger smart autoplay: fetch candidate track and automatically add to queue 10 seconds before ending
     */
    async _triggerAutoplayPrequeue() {
        if (this._isPrequeueingAutoplay || this._isDestroyed) return;
        if (!this.autoplay || this.loop !== LoopMode.OFF || !this.current) return;
        if (this.tracks.length > 0) return;

        const trackId = this.current.info?.identifier || this.current.info?.uri || this.current.info?.title;
        if (this._autoplayPrequeuedForId === trackId) return;

        this._isPrequeueingAutoplay = true;
        this._autoplayPrequeuedForId = trackId;

        try {
            Logger.music(`[Smart Autoplay] 10s remaining for "${this.current.info?.title}" in guild ${this.guildId}. Pre-fetching next matching track...`);

            const refTrack = this.current;
            const autoTrack = await this._fetchAutoplayTrack(refTrack);

            if (!this._isDestroyed && this.autoplay && this.loop === LoopMode.OFF && this.tracks.length === 0 && this.current === refTrack) {
                if (autoTrack) {
                    autoTrack.isAutoplay = true;
                    this.add(autoTrack);
                    Logger.lavalink(`[Smart Autoplay] Automatically added "${autoTrack.info?.title}" by "${autoTrack.info?.author}" into queue 10s before ending.`);

                    // Preload audio stream for instant gapless playback
                    this._preloadNextTrack().catch(() => {});

                    // Update UI panel so user sees the upcoming autoplay track
                    this.updateNowPlayingPanel().catch(() => {});
                } else {
                    Logger.warn(`[Smart Autoplay] Could not find candidate track 10s before ending in guild ${this.guildId}`);
                }
            }
        } catch (err) {
            Logger.error(`[Smart Autoplay] Error pre-queueing track for guild ${this.guildId}`, err);
        } finally {
            this._isPrequeueingAutoplay = false;
        }
    }

    /**
     * Smart Autoplay Engine:
     * Analyzes listening history, detects language & genre signatures, prevents artist repetition fatigue,
     * uses multi-source discovery (YouTube RD Mix algorithmic playlist, Spotify Recommendations, contextual discovery),
     * strictly excludes all history tracks and normalized core song titles, and selects fresh matching songs.
     * @param {object} [referenceTrack=null] - Reference track to seed recommendations from (defaults to this.current or this.previous)
     * @returns {Promise<object|null>} Candidate track object
     */
    async _fetchAutoplayTrack(referenceTrack = null) {
        try {
            if (!this.autoplayPlayedSet) {
                this.autoplayPlayedSet = new Set();
            }

            const ref = referenceTrack || this.current || this.previous;
            if (!ref?.info) return null;

            const preferenceTracks = [];
            const historyTrackKeys = new Set();
            const historyCoreNames = new Set();

            const registerHistoryTrack = (title, author, identifier, uri) => {
                if (!title) return;
                const cleanTitle = title.toLowerCase().trim();
                historyTrackKeys.add(cleanTitle);
                if (identifier) historyTrackKeys.add(identifier);
                if (uri) historyTrackKeys.add(uri);

                const coreName = this._extractCoreSongName(title, author);
                if (coreName) historyCoreNames.add(coreName);
            };

            // Register reference track
            preferenceTracks.push(ref.info);
            registerHistoryTrack(ref.info.title, ref.info.author, ref.info.identifier, ref.info.uri);

            // Register current playing track if different
            if (this.current?.info && this.current !== ref) {
                preferenceTracks.push(this.current.info);
                registerHistoryTrack(this.current.info.title, this.current.info.author, this.current.info.identifier, this.current.info.uri);
            }

            // Register previous track if different
            if (this.previous?.info && this.previous !== ref) {
                preferenceTracks.push(this.previous.info);
                registerHistoryTrack(this.previous.info.title, this.previous.info.author, this.previous.info.identifier, this.previous.info.uri);
            }

            // Register all tracks in current session history
            if (Array.isArray(this.sessionHistory)) {
                for (const tr of this.sessionHistory) {
                    if (tr?.info) {
                        preferenceTracks.push(tr.info);
                        registerHistoryTrack(tr.info.title, tr.info.author, tr.info.identifier, tr.info.uri);
                    }
                }
            }

            // Register all queued tracks
            for (const tr of this.tracks) {
                if (tr?.info) {
                    registerHistoryTrack(tr.info.title, tr.info.author, tr.info.identifier, tr.info.uri);
                }
            }

            // Register DB history (last 50 songs)
            try {
                if (this.client?.history?.getHistory) {
                    const dbDocs = await this.client.history.getHistory(this.guildId, 50);
                    for (const doc of dbDocs) {
                        if (doc.track_title) {
                            preferenceTracks.push({
                                title: doc.track_title,
                                author: doc.track_author,
                                uri: doc.track_uri,
                            });
                            registerHistoryTrack(doc.track_title, doc.track_author, null, doc.track_uri);
                        }
                    }
                }
            } catch {
                // Non-critical DB history fetch error
            }

            if (preferenceTracks.length === 0) return null;

            // 1. Analyze Author Frequency & History Titles
            const authorCounts = {};
            const titleTextPool = [];
            for (const tr of preferenceTracks) {
                if (tr.author && tr.author.toLowerCase() !== 'unknown artist') {
                    const cleanAuthor = tr.author.replace(/ - Topic| Official| Channel/gi, '').trim();
                    authorCounts[cleanAuthor] = (authorCounts[cleanAuthor] || 0) + 1;
                }
                if (tr.title) {
                    titleTextPool.push(tr.title);
                }
            }

            const sortedAuthors = Object.keys(authorCounts).sort((a, b) => authorCounts[b] - authorCounts[a]);
            const primaryAuthor = ref.info?.author || sortedAuthors[0] || '';
            const cleanPrimaryAuthor = primaryAuthor.replace(/ - Topic| Official| Channel/gi, '').trim();
            const primaryCoreName = this._extractCoreSongName(ref.info?.title || '', cleanPrimaryAuthor);

            // 2. Check Artist Repetition Fatigue (if 2+ of last 3 songs were same artist, diversify!)
            const recentSessionTracks = this.sessionHistory.slice(-3);
            const artistStreak = recentSessionTracks.filter(t => {
                const a = t?.info?.author?.toLowerCase() || '';
                return cleanPrimaryAuthor && a.includes(cleanPrimaryAuthor.toLowerCase());
            }).length;
            const shouldDiversifyArtist = artistStreak >= 2;

            // 3. Detect Language & Genre Signature
            const fullText = (titleTextPool.join(' ') + ' ' + sortedAuthors.join(' ')).toLowerCase();
            const languageSignature = this._detectLanguageSignature(fullText);

            Logger.music(`[Smart Autoplay] Guild: ${this.guildId} | Seed: "${primaryCoreName}" by "${cleanPrimaryAuthor}" | Streak: ${artistStreak} | Genre/Lang: "${languageSignature}"`);

            // Cap autoplayPlayedSet to prevent unbounded growth in long 24/7 sessions
            if (this.autoplayPlayedSet.size > 500) {
                this.autoplayPlayedSet.clear();
            }

            // 4. Candidate Resolution via Multi-Source Discovery
            const candidatesMap = new Map();
            const rawNode = this.player?.shoukaku?.node || this.player?.node;
            const node = (rawNode?.state === 1 ? rawNode : null) || (this.client?.music?.getNodes?.()?.[0]);

            const addCandidateTracks = (tracks) => {
                if (!Array.isArray(tracks)) return;
                for (const t of tracks) {
                    if (t && t.info && (t.info.identifier || t.info.uri || t.info.title)) {
                        const key = t.info.identifier || t.info.uri || t.info.title.toLowerCase();
                        if (!candidatesMap.has(key)) {
                            candidatesMap.set(key, t);
                        }
                    }
                }
            };

            // ─── Strategy A: YouTube RD Mix (YouTube's algorithm for this video ID) ───
            let ytVideoId = ref.info.identifier;
            if (!ytVideoId && ref.info.uri) {
                const parsed = YouTubeResolver.parseUrl(ref.info.uri);
                if (parsed?.type === 'video') ytVideoId = parsed.id;
            }

            if (ytVideoId && /^[a-zA-Z0-9_-]{11}$/.test(ytVideoId)) {
                try {
                    const rdUrl = `https://www.youtube.com/watch?v=${ytVideoId}&list=RD${ytVideoId}`;
                    let rdRes = null;
                    if (node?.rest?.resolve) {
                        rdRes = await node.rest.resolve(rdUrl).catch(() => null);
                    }
                    if ((!rdRes || !rdRes.data || rdRes.data.length === 0) && this.client?.music?.search) {
                        rdRes = await this.client.music.search(rdUrl, 'auto').catch(() => null);
                    }
                    const rdTracks = Array.isArray(rdRes?.data) ? rdRes.data :
                        (Array.isArray(rdRes?.tracks) ? rdRes.tracks : (rdRes?.data?.tracks || []));
                    if (rdTracks.length > 0) {
                        Logger.music(`[Smart Autoplay] Fetched ${rdTracks.length} candidates from YouTube RD Mix (${ytVideoId})`);
                        addCandidateTracks(rdTracks);
                    }
                } catch {
                    // Non-critical RD Mix error
                }
            }

            // ─── Strategy B: Spotify Recommendations / Search ───
            try {
                if (ref.info.uri && SpotifyResolver.isSpotifyUrl(ref.info.uri)) {
                    const spSimilar = await SpotifyResolver.searchSpotify(`${cleanPrimaryAuthor} ${primaryCoreName}`, 5).catch(() => []);
                    for (const st of spSimilar) {
                        if (st.query) {
                            const spRes = await this.client.music.search(st.query, 'ytsearch').catch(() => null);
                            const track = spRes?.data?.[0] || (Array.isArray(spRes?.data) ? spRes.data[0] : null);
                            if (track) addCandidateTracks([track]);
                        }
                    }
                }
            } catch {
                // Non-critical Spotify search error
            }

            // ─── Strategy C: Targeted Contextual Search Queries ───
            const discoveryQueries = [];

            if (cleanPrimaryAuthor) {
                if (!shouldDiversifyArtist) {
                    discoveryQueries.push(`ytsearch:${cleanPrimaryAuthor} ${primaryCoreName} mix`);
                    discoveryQueries.push(`ytsearch:${cleanPrimaryAuthor} radio mix`);
                    discoveryQueries.push(`ytsearch:songs like ${cleanPrimaryAuthor} ${primaryCoreName}`);
                } else {
                    Logger.music(`[Smart Autoplay] Artist streak active for "${cleanPrimaryAuthor}". Prioritizing similar artists and genre variety.`);
                    discoveryQueries.push(`ytsearch:songs like ${cleanPrimaryAuthor}`);
                    discoveryQueries.push(`ytsearch:artists like ${cleanPrimaryAuthor} ${languageSignature}`);
                }
            }

            if (languageSignature && languageSignature !== 'English/General') {
                discoveryQueries.push(`ytsearch:${languageSignature} top trending songs mix`);
                if (cleanPrimaryAuthor && !shouldDiversifyArtist) {
                    discoveryQueries.push(`ytsearch:${cleanPrimaryAuthor} ${languageSignature} hit songs`);
                }
            }

            if (sortedAuthors.length > 1) {
                const secAuthor = sortedAuthors[1].replace(/ - Topic| Official| Channel/gi, '').trim();
                if (secAuthor && secAuthor !== cleanPrimaryAuthor) {
                    discoveryQueries.push(`ytsearch:${secAuthor} songs`);
                }
            }

            for (const q of discoveryQueries.slice(0, 4)) {
                try {
                    let res = null;
                    if (node?.rest?.resolve) {
                        res = await node.rest.resolve(q).catch(() => null);
                    }
                    if ((!res || !res.data || res.data.length === 0) && this.client?.music?.search) {
                        res = await this.client.music.search(q, 'auto').catch(() => null);
                    }
                    const trackList = Array.isArray(res?.data) ? res.data :
                        (Array.isArray(res?.tracks) ? res.tracks : (res?.data?.tracks || []));
                    addCandidateTracks(trackList);
                } catch {
                    // Continue with next query
                }
            }

            if (candidatesMap.size === 0) return null;

            // 5. Strictly Exclude History, Played Tracks, and Core Song Titles
            const validCandidates = Array.from(candidatesMap.values()).filter(t => {
                const info = t.info;
                if (!info || !info.title) return false;

                const cleanCandTitle = info.title.toLowerCase().trim();
                const identifier = info.identifier;
                const uri = info.uri;
                const candCoreName = this._extractCoreSongName(info.title, info.author);

                // History exact checks
                if (historyTrackKeys.has(cleanCandTitle) || (identifier && historyTrackKeys.has(identifier)) || (uri && historyTrackKeys.has(uri))) {
                    return false;
                }

                // Core song name check (prevents duplicates / covers / remixes of already played tracks)
                if (candCoreName && historyCoreNames.has(candCoreName)) {
                    return false;
                }

                // Autoplay session played set check
                if (this.autoplayPlayedSet.has(cleanCandTitle) || (identifier && this.autoplayPlayedSet.has(identifier)) || (candCoreName && this.autoplayPlayedSet.has(candCoreName))) {
                    return false;
                }

                // Filter out live streams and extreme durations (< 45s or > 12 minutes)
                if (info.isStream) return false;
                if (info.length && (info.length < 45000 || info.length > 720000)) return false;

                return true;
            });

            // 6. Fallback to broad discovery if all candidates matched history
            if (validCandidates.length === 0) {
                Logger.music(`[Smart Autoplay] All direct candidates matched history. Querying broad ${languageSignature} hit chart...`);
                const broadQuery = `ytsearch:${languageSignature} hit songs mix`;
                const broadRes = await this.client.music.search(broadQuery, 'ytsearch').catch(() => null);
                const broadList = Array.isArray(broadRes?.data) ? broadRes.data : [];

                for (const bTrack of broadList) {
                    if (bTrack?.info?.title) {
                        const bTitle = bTrack.info.title.toLowerCase().trim();
                        const bCoreName = this._extractCoreSongName(bTrack.info.title, bTrack.info.author);
                        if (!historyTrackKeys.has(bTitle) && !this.autoplayPlayedSet.has(bTitle) &&
                            (!bCoreName || (!historyCoreNames.has(bCoreName) && !this.autoplayPlayedSet.has(bCoreName)))) {
                            bTrack.isAutoplay = true;
                            bTrack.requester = { id: this.client.user.id, tag: `LyricFlow Autoplay ${Emoji.SPARKLE || '✨'}`, username: 'LyricFlow Autoplay' };
                            this.autoplayPlayedSet.add(bTitle);
                            if (bCoreName) this.autoplayPlayedSet.add(bCoreName);
                            if (bTrack.info.identifier) this.autoplayPlayedSet.add(bTrack.info.identifier);
                            return bTrack;
                        }
                    }
                }
                return null;
            }

            // 7. Score Candidates
            const scoredCandidates = validCandidates.map(cand => {
                const info = cand.info;
                let score = 50;

                const candAuthor = (info.author || '').toLowerCase();
                const candTitle = (info.title || '').toLowerCase();

                // Artist Synergy & Variety
                const isSamePrimaryArtist = cleanPrimaryAuthor && candAuthor.includes(cleanPrimaryAuthor.toLowerCase());
                if (isSamePrimaryArtist) {
                    if (shouldDiversifyArtist) {
                        score -= 25; // Artist fatigue penalty
                    } else {
                        score += 25; // Artist synergy bonus
                    }
                } else if (sortedAuthors.some(a => candAuthor.includes(a.toLowerCase()))) {
                    score += 20; // Related artist from session history bonus
                } else {
                    score += 15; // Fresh new artist bonus for musical variety
                }

                // Language & Genre Match
                const candLang = this._detectLanguageSignature(candTitle + ' ' + candAuthor);
                if (candLang === languageSignature) {
                    score += 30;
                }

                // Optimal Song Duration (2m30s to 5m30s)
                if (info.length && info.length >= 150000 && info.length <= 330000) {
                    score += 10;
                }

                return { candidate: cand, score };
            });

            scoredCandidates.sort((a, b) => b.score - a.score);

            // Weighted selection among top candidates for variety
            const topTier = scoredCandidates.slice(0, Math.min(4, scoredCandidates.length));
            const weights = [0.5, 0.25, 0.15, 0.10];
            const rand = Math.random();
            let accumulated = 0;
            let selected = topTier[0].candidate;

            for (let i = 0; i < topTier.length; i++) {
                accumulated += (weights[i] || 0.1);
                if (rand <= accumulated) {
                    selected = topTier[i].candidate;
                    break;
                }
            }

            if (selected) {
                selected.isAutoplay = true;
                selected.requester = { id: this.client?.user?.id || '0', tag: `LyricFlow Autoplay ${Emoji.SPARKLE || '✨'}`, username: 'LyricFlow Autoplay' };

                const titleKey = selected.info.title.toLowerCase().trim();
                const selCoreName = this._extractCoreSongName(selected.info.title, selected.info.author);

                this.autoplayPlayedSet.add(titleKey);
                if (selected.info.identifier) this.autoplayPlayedSet.add(selected.info.identifier);
                if (selCoreName) this.autoplayPlayedSet.add(selCoreName);

                Logger.music(`[Smart Autoplay] Selected NEW track "${selected.info.title}" by "${selected.info.author}" (Core: "${selCoreName}", Genre: ${languageSignature})`);
                return selected;
            }

            return null;
        } catch (err) {
            Logger.error('[Smart Autoplay] Track fetch failed:', err);
            return null;
        }
    }

    /**
     * Extract clean core song title root from raw YouTube/Lavalink title
     * Removes artist names, feature tags, YouTube clutter (Official Video, Visualizer, Audio, etc.)
     * @param {string} title
     * @param {string} [author='']
     * @returns {string} Clean core song title root
     */
    _extractCoreSongName(title, author = '') {
        if (!title) return '';

        let clean = title.toLowerCase();

        // Remove author name if present in title using safe word boundaries
        if (author) {
            const cleanAuthor = author.toLowerCase().replace(/ - topic| official| channel/gi, '').trim();
            if (cleanAuthor && cleanAuthor.length >= 2) {
                const escapedAuthor = cleanAuthor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                clean = clean.replace(new RegExp(`\\b${escapedAuthor}\\b`, 'gi'), ' ');
            }
        }

        // Remove parenthetical clutter: (Official Video), [Official Audio], (Lyric Video), etc.
        clean = clean.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ');

        // Remove common YouTube metadata noise keywords with word boundaries
        clean = clean.replace(/\b(?:official video|music video|official audio|visualizer|official visual|full video|lyric video|lyrics|audio|video|hd|4k|remix|prod\.?\s+by)\b/gi, ' ');

        // Split on separators ('|', ' - ', ':', ft/feat) and take first non-empty segment
        const parts = clean
            .split(/\s*\|\s*|\s+-\s+|\s*:\s*|\bft\.?\b|\bfeat\.?\b/i)
            .map(p => p.trim())
            .filter(Boolean);
        let core = parts[0] || clean.trim();

        // Preserve Unicode letters, combining marks (matras/diacritics), & numbers while removing punctuation
        core = core.replace(/[^\p{L}\p{M}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();

        return core;
    }

    /**
     * Helper to detect language/genre signature from text (titles, artists)
     * @param {string} text
     * @returns {string} Detected language or genre string
     */
    _detectLanguageSignature(text) {
        if (!text) return 'English/General';

        // Check Unicode Scripts
        if (/[\u0900-\u097F]/.test(text)) return 'Hindi';
        if (/[\u0A00-\u0A7F]/.test(text)) return 'Punjabi';
        if (/[\u0B80-\u0BFF]/.test(text)) return 'Tamil';
        if (/[\u0C00-\u0C7F]/.test(text)) return 'Telugu';
        if (/[\u0D00-\u0D7F]/.test(text)) return 'Malayalam';
        if (/[\u0C80-\u0CFF]/.test(text)) return 'Kannada';
        if (/[\u0600-\u06FF]/.test(text)) return 'Urdu/Arabic';
        if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(text)) return 'K-Pop';
        if (/[\u3040-\u30FF\u4E00-\u9FAF]/.test(text)) return 'Japanese';

        // Comprehensive Genre / Regional Keyword Rules
        const lower = text.toLowerCase();

        const punjabiKeywords = ['sidhu', 'moose', 'karan aujla', 'ap dhillon', 'diljit', 'dosanjh', 'jassie', 'speed records', 'shubh', 'jatta', 'pind', 'amrit maan', 'gurdas', 'parmish', 'bhangra', 'panj-aab'];
        const haryanviKeywords = ['haryanvi', 'sapna choudhary', 'dahiya', 'gulzaar chhaniwala', 'masoom sharma', 'renuka panwar', 'kd desirock', 'amit saini', 'sonika'];
        const hindiKeywords = ['arijit', 'pritam', 'neha kakkar', 'badshah', 'shreya ghoshal', 'jubin nautiyal', 't-series', 'b praak', 'dil', 'pyaar', 'tum', 'tera', 'prem', 'saath', 'sonu nigam', 'bollywood', 'romantic', 'channa', 'kesariya', 'raataan', 'mohit chauhan', 'armaan malik', 'darshan raval', 'vishal mishra'];
        const urduKeywords = ['coke studio', 'atif aslam', 'ali sethi', 'rahat fateh', 'nusrat fateh', 'shae gill', 'qawwali', 'bilal saeed', 'asim azhar', 'young stunners', 'talha anjum'];
        const southKeywords = ['anirudh', 'ar rahman', 'sid sriram', 'vijay', 'devara', 'aditya music', 'ghibran', 'thaman', 'kollywood', 'tollywood', 'santhosh narayanan', 'sushin shyam', 'yuvan shankar', 'devi sri prasad', 'dsp'];
        const kpopKeywords = ['bts', 'blackpink', 'twice', 'stray kids', 'newjeans', 'exo', 'iu', 'enhypen', 'k-pop', 'kpop', 'le sserafim', 'seventeen', 'aespa', 'txt', 'itzy'];
        const jpopKeywords = ['anime', 'yoasobi', 'ado', 'kenshi yonezu', 'lisa', 'radwimps', 'aimer', 'j-pop', 'jpop', 'vocaloid', 'official hige dandism'];
        const spanishKeywords = ['reggaeton', 'bad bunny', 'rauw alejandro', 'rosalía', 'ozuna', 'daddy yankee', 'j balvin', 'latin', 'maluma', 'karol g', 'anuel', 'peso pluma'];
        const lofiKeywords = ['lofi', 'lo-fi', 'chillhop', 'chill beats', 'slowed', 'reverb', 'aesthetic', 'study beats', 'peaceful piano', 'sleep beats'];
        const hipHopKeywords = ['eminem', 'kendrick', 'kanye', 'travis scott', '21 savage', 'drake', 'j cole', 'divine', 'raftaar', 'kr$na', 'stan', 'seedhe maut', 'emiway', 'hip-hop', 'hip hop', 'rap'];
        const edmKeywords = ['alan walker', 'marshmello', 'martin garrix', 'avicii', 'chainsmokers', 'david guetta', 'skrillex', 'tiesto', 'dj snake', 'kygo', 'calvin harris', 'illenium', 'edm', 'remix'];
        const rockKeywords = ['linkin park', 'queen', 'nirvana', 'ac/dc', 'metallica', 'green day', 'beatles', 'rolling stones', 'radiohead', 'arctic monkeys', 'coldplay', 'imagine dragons', 'rock'];

        if (punjabiKeywords.some(k => lower.includes(k))) return 'Punjabi';
        if (haryanviKeywords.some(k => lower.includes(k))) return 'Haryanvi';
        if (urduKeywords.some(k => lower.includes(k))) return 'Urdu/Pakistani';
        if (hindiKeywords.some(k => lower.includes(k))) return 'Hindi';
        if (southKeywords.some(k => lower.includes(k))) return 'South Indian';
        if (kpopKeywords.some(k => lower.includes(k))) return 'K-Pop';
        if (jpopKeywords.some(k => lower.includes(k))) return 'Japanese/Anime';
        if (spanishKeywords.some(k => lower.includes(k))) return 'Spanish/Latin';
        if (lofiKeywords.some(k => lower.includes(k))) return 'Lo-Fi';
        if (hipHopKeywords.some(k => lower.includes(k))) return 'Hip-Hop/Rap';
        if (edmKeywords.some(k => lower.includes(k))) return 'EDM/Dance';
        if (rockKeywords.some(k => lower.includes(k))) return 'Rock';

        return 'English/General';
    }

    /**
     * Delete the current now-playing panel message
     */
    async deleteNowPlayingMessage() {
        try {
            if (this.nowPlayingMessage && !this.nowPlayingMessage.deleted) {
                await this.nowPlayingMessage.delete().catch(() => {});
            }
        } catch {
            // Silently ignore
        }
        this.nowPlayingMessage = null;
    }

    /**
     * Preload/prepare upcoming tracks in queue for gapless playback transition
     */
    async _preloadNextTrack() {
        if (this._isDestroyed || this.tracks.length === 0) return;

        const toPreload = this.tracks.slice(0, 3).filter(t => t && !t.encoded);
        for (const track of toPreload) {
            if (this._isDestroyed) return;
            try {
                const searchStr = track.query || `${track.info?.title || ''} ${track.info?.author || ''}`.trim();
                if (searchStr) {
                    const res = await this.client.music.search(searchStr, 'ytsearch').catch(() => null);
                    const firstTrack = parseLavalinkResult(res).tracks?.[0] || null;
                    if (firstTrack?.encoded) {
                        track.encoded = firstTrack.encoded;
                        if (firstTrack.info) {
                            if (!track.info.identifier) track.info.identifier = firstTrack.info.identifier;
                            if (!track.info.uri) track.info.uri = firstTrack.info.uri;
                            if (!track.info.length && firstTrack.info.length) track.info.length = firstTrack.info.length;
                            if (!track.info.artworkUrl && firstTrack.info.artworkUrl) track.info.artworkUrl = firstTrack.info.artworkUrl;
                        }
                    }
                }
            } catch {
                // Background pre-fetch failure is non-critical
            }
        }
    }

    /**
     * Destroy this queue — cleanup resources
     */
    destroy() {
        this._isDestroyed = true;
        this._clearAutoplayPrequeueTimeout();
        this._clearContinuousTransition();
        this._shouldFadeInNext = false;
        this._clearIdleTimeout();
        this.deleteNowPlayingMessage().catch(() => {});
        this.tracks = [];
        this.current = null;
        this.previous = null;
        this.sessionHistory = [];
        this.lastPosition = 0;
        this._resumePosition = null;
        this._autoplayPrequeuedForId = null;
        this._isPrequeueingAutoplay = false;
        if (this.autoplayPlayedSet) {
            this.autoplayPlayedSet.clear();
        }
    }
}

export default QueueManager;
