class AntiSpam {
    constructor() {
        /**
         * @type {Map<string, {
         *   timestamps: number[],
         *   strikes: number,
         *   lockoutUntil: number,
         *   lastViolationAt: number,
         *   lastCommandAt: number
         * }>}
         */
        this.users = new Map();

        // Security thresholds
        this.burstMax = 3;              // Max 3 commands per burst window
        this.burstWindow = 2500;        // 2.5 seconds burst window
        this.slidingMax = 4;            // Max 4 commands per sliding window
        this.slidingWindow = 6000;      // 6 seconds sliding window

        // Escalation Mute Durations
        this.tier1Mute = 15000;         // 15s lock for 2nd strike
        this.tier2Mute = 60000;         // 60s lock for 3rd+ strike

        // Cleanup expired entries every 30 seconds
        this._cleanupInterval = setInterval(() => this._cleanup(), 30000);
        this._cleanupInterval.unref?.();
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

        // Decay strikes once per 60s of clean activity
        if (userData.strikes > 0 && userData.lastViolationAt && now - userData.lastViolationAt > 60000) {
            userData.strikes = Math.max(0, userData.strikes - 1);
            userData.lastViolationAt = userData.strikes > 0 ? now : 0;
        }

        // Clean outdated timestamps
        userData.timestamps = userData.timestamps.filter((ts) => now - ts < this.slidingWindow);
        userData.timestamps.push(now);

        // 2. Check Burst Rate (Commands within 2.5s)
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
                muteTime = 3000; // 3s cooldown for strike 1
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
        const lockoutRem = Math.max(0, data.lockoutUntil - now);
        const cmdRem = Math.max(0, 1000 - (now - (data.lastCommandAt || 0)));
        return Math.max(lockoutRem, cmdRem);
    }

    /**
     * Reset user anti-spam status
     * @param {string} userId
     */
    resetUser(userId) {
        this.users.delete(userId);
    }

    /** Cleanup stale records (prunes expired sliding-window timestamps first) */
    _cleanup() {
        const now = Date.now();
        for (const [userId, data] of this.users.entries()) {
            data.timestamps = data.timestamps.filter((ts) => now - ts < this.slidingWindow);
            const inactiveLongEnough = now - (data.lastCommandAt || 0) > 120000;
            if (now > data.lockoutUntil && now - data.lastViolationAt > 120000 && data.timestamps.length === 0 && inactiveLongEnough) {
                this.users.delete(userId);
            }
        }
    }

    /** Stop cleanup interval on shutdown */
    destroy() {
        if (this._cleanupInterval) {
            clearInterval(this._cleanupInterval);
            this._cleanupInterval = null;
        }
        this.users.clear();
    }
}

export default AntiSpam;

