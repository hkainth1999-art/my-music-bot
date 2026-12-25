import { Defaults } from '../utils/constants.js';

class AntiSpam {
    constructor() {
        /**
         * @type {Map<string, {
         *   timestamps: number[],
         *   strikes: number,
         *   lockoutUntil: number,
         *   lastViolationAt: number
         * }>}
         */
        this.users = new Map();

        // Security thresholds
        this.burstMax = 2;              // Max 2 commands per burst window
        this.burstWindow = 1500;         // 1.5 seconds burst window
        this.slidingMax = 4;            // Max 4 commands per sliding window
        this.slidingWindow = 6000;      // 6 seconds sliding window

        // Escalation Mute Durations
        this.tier1Mute = 15000;         // 15s lock for 2nd strike
        this.tier2Mute = 60000;         // 60s lock for 3rd+ strike

        // Cleanup expired entries every 30 seconds
        setInterval(() => this._cleanup(), 30000);
    }

    /**
     * Check if user is spamming or locked out
     * @param {string} userId
     * @returns {{ isSpamming: boolean, isLockedOut: boolean, remainingMs: number, strikes: number, reason: string }}
     */
    checkSpam(userId) {
        const now = Date.now();
        let userData = this.users.get(userId);

        if (!userData) {
            userData = {
                timestamps: [now],
                strikes: 0,
                lockoutUntil: 0,
                lastViolationAt: 0,
                lastCommandAt: now,
            };
            this.users.set(userId, userData);
            return { isSpamming: false, isLockedOut: false, remainingMs: 0, strikes: 0, reason: '' };
        }

        // 1. Check active lockout
        if (now < userData.lockoutUntil) {
            return {
                isSpamming: true,
                isLockedOut: true,
                remainingMs: userData.lockoutUntil - now,
                strikes: userData.strikes,
                reason: `Account under temporary anti-spam security lock due to repeated command flooding.`,
            };
        }

        // 2. Strict 1-Second Cooldown per command for every user
        const lastCmd = userData.lastCommandAt || 0;
        const timeSinceLastCmd = now - lastCmd;
        if (timeSinceLastCmd < 1000) {
            const remainingMs = 1000 - timeSinceLastCmd;
            return {
                isSpamming: true,
                isLockedOut: false,
                remainingMs,
                strikes: userData.strikes,
                reason: `Slow down! Please wait **${(remainingMs / 1000).toFixed(1)}s** before executing another command.`,
            };
        }
        userData.lastCommandAt = now;

        // Decay strikes if no violations for 60 seconds
        if (userData.lastViolationAt && now - userData.lastViolationAt > 60000) {
            userData.strikes = Math.max(0, userData.strikes - 1);
        }

        // Clean outdated timestamps
        userData.timestamps = userData.timestamps.filter((ts) => now - ts < this.slidingWindow);
        userData.timestamps.push(now);

        // 2. Check Burst Rate (Commands within 1.5s)
        const burstCount = userData.timestamps.filter((ts) => now - ts < this.burstWindow).length;

        // 3. Check Sliding Window (Commands within 6s)
        const slidingCount = userData.timestamps.length;

        if (burstCount > this.burstMax || slidingCount > this.slidingMax) {
            userData.strikes++;
            userData.lastViolationAt = now;

            let muteTime = 0;
            if (userData.strikes === 2) {
                muteTime = this.tier1Mute;
            } else if (userData.strikes >= 3) {
                muteTime = this.tier2Mute;
            } else {
                muteTime = 3000; // 3s standard cooldown for strike 1
            }

            userData.lockoutUntil = now + muteTime;

            return {
                isSpamming: true,
                isLockedOut: userData.strikes >= 2,
                remainingMs: muteTime,
                strikes: userData.strikes,
                reason: userData.strikes >= 2
                    ? `Repeated command spam detected (Strike ${userData.strikes}). Command access locked for ${(muteTime / 1000).toFixed(0)}s.`
                    : `Slow down! Sending commands too fast. Cooldown active for ${(muteTime / 1000).toFixed(1)}s.`,
            };
        }

        return { isSpamming: false, isLockedOut: false, remainingMs: 0, strikes: userData.strikes, reason: '' };
    }

    /**
     * Backward-compatible simplified boolean check
     * @param {string} userId
     * @returns {boolean}
     */
    isSpamming(userId) {
        const check = this.checkSpam(userId);
        return check.isSpamming;
    }

    /**
     * Get remaining cooldown or lockout time in ms
     * @param {string} userId
     * @returns {number}
     */
    getRemainingCooldown(userId) {
        const data = this.users.get(userId);
        if (!data) return 0;
        const now = Date.now();
        const remaining = data.lockoutUntil - now;
        return remaining > 0 ? remaining : 0;
    }

    /**
     * Reset user anti-spam status
     * @param {string} userId
     */
    resetUser(userId) {
        this.users.delete(userId);
    }

    /** Cleanup stale records */
    _cleanup() {
        const now = Date.now();
        for (const [userId, data] of this.users.entries()) {
            if (now > data.lockoutUntil && now - data.lastViolationAt > 120000 && data.timestamps.length === 0) {
                this.users.delete(userId);
            }
        }
    }
}

export default AntiSpam;

