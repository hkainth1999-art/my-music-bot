/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — WebSocket & Latency Ping Smoother
 * Uses Exponential Moving Average (EMA) and outlier filtering
 * to prevent ping UI jitter and handle initial connection states.
 * ═══════════════════════════════════════════════════════════════
 */

import { Emoji } from './constants.js';

export class PingSmoother {
    /**
     * @param {object} [options]
     * @param {number} [options.maxSamples=10] Maximum sliding window size
     * @param {number} [options.alpha=0.35] Exponential smoothing factor (0 < alpha <= 1)
     */
    constructor(options = {}) {
        this.maxSamples = options.maxSamples ?? 10;
        this.alpha = options.alpha ?? 0.35;
        this.samples = [];
        this.smoothedValue = null;
    }

    /**
     * Record a new raw ping sample.
     * Filters out non-positive, NaN, or extreme negative values.
     * @param {number} rawPing
     * @returns {number|null} Smoothed ping or null if invalid
     */
    samplePing(rawPing) {
        if (typeof rawPing !== 'number' || !Number.isFinite(rawPing) || rawPing <= 0) {
            return this.smoothedValue !== null ? Math.round(this.smoothedValue) : null;
        }

        // Compute average BEFORE pushing so spikes don't pollute future averages
        const prevAvg = this.samples.length > 0
            ? this.samples.reduce((a, b) => a + b, 0) / this.samples.length
            : rawPing;

        const isOutlier = this.samples.length > 3 && rawPing > prevAvg * 4;
        const effectivePing = isOutlier ? prevAvg : rawPing;

        this.samples.push(effectivePing);
        if (this.samples.length > this.maxSamples) {
            this.samples.shift();
        }

        // Compute or update Exponential Moving Average
        if (this.smoothedValue === null) {
            this.smoothedValue = effectivePing;
        } else {
            this.smoothedValue = (this.alpha * effectivePing) + ((1 - this.alpha) * this.smoothedValue);
        }

        return Math.round(this.smoothedValue);
    }

    /**
     * Get the current smoothed ping.
     * Can optionally process a fresh raw sample on the fly.
     * @param {number} [currentRawPing]
     * @returns {number} Ping in ms (or -1 if connecting/invalid)
     */
    getSmoothedPing(currentRawPing) {
        if (typeof currentRawPing === 'number' && Number.isFinite(currentRawPing) && currentRawPing > 0) {
            this.samplePing(currentRawPing);
        }

        if (this.smoothedValue !== null) {
            return Math.round(this.smoothedValue);
        }

        if (typeof currentRawPing === 'number' && currentRawPing > 0) {
            return Math.round(currentRawPing);
        }

        return -1;
    }

    /**
     * Get ping status object detailing tier, label, and emoji.
     * @param {number} [pingMs]
     * @returns {{ status: string, label: string, emoji: string, color: string }}
     */
    getStatus(pingMs) {
        const ping = typeof pingMs === 'number' ? pingMs : this.getSmoothedPing();

        if (ping < 0) {
            return { status: 'connecting', label: 'Connecting...', emoji: Emoji.LOADING || Emoji.HELP_PING, color: '#99AAB5' };
        }
        if (ping < 50) {
            return { status: 'excellent', label: 'Ultra Fast', emoji: Emoji.SPARKLE || Emoji.ONLINE, color: '#57F287' };
        }
        if (ping < 120) {
            return { status: 'good', label: 'Good', emoji: Emoji.ONLINE, color: '#57F287' };
        }
        if (ping < 250) {
            return { status: 'fair', label: 'Fair', emoji: Emoji.IDLE, color: '#FEE75C' };
        }
        return { status: 'poor', label: 'High Latency', emoji: Emoji.OFFLINE || Emoji.WARNING, color: '#ED4245' };
    }

    /**
     * Format ping for UI displays.
     * @param {number} [pingMs]
     * @param {object} [options]
     * @param {boolean} [options.withEmoji=false] Prepend status emoji
     * @param {boolean} [options.codeBlock=true] Wrap in code ticks `...`
     * @param {string} [options.fallback='Connecting...']
     * @returns {string} Formatted string
     */
    formatPing(pingMs, options = {}) {
        const { withEmoji = false, codeBlock = true, fallback = 'Connecting...' } = options;
        const ping = typeof pingMs === 'number' ? pingMs : this.getSmoothedPing();

        if (ping < 0) {
            return fallback;
        }

        const status = this.getStatus(ping);
        const text = `${ping}ms`;
        const formatted = codeBlock ? `\`${text}\`` : text;

        return withEmoji ? `${status.emoji} ${formatted}` : formatted;
    }
}

export default PingSmoother;
