import Logger from '../utils/logger.js';

class ErrorHandler {
    constructor(client) {
        this.client = client;
        /** @type {Map<string, number>} Cache of processed command/interaction IDs with timestamps */
        this.executedIds = new Map();

        // Automatically purge expired IDs older than 60 seconds
        this._cleanupInterval = setInterval(() => {
            const cutoff = Date.now() - 60000;
            for (const [id, ts] of this.executedIds.entries()) {
                if (ts < cutoff) this.executedIds.delete(id);
            }
        }, 60000);
        this._cleanupInterval.unref?.();

        this._setupGlobalMonitors();
    }

    /**
     * Check if an interaction or message ID has already been executed (prevents duplicate execution)
     * @param {string} id - Interaction or Message ID
     * @returns {boolean} True if duplicate, false if first time
     */
    isDuplicate(id) {
        if (!id) return false;
        if (this.executedIds.has(id)) {
            return true;
        }
        this.executedIds.set(id, Date.now());
        return false;
    }

    /**
     * Set up global process and Discord client error listeners
     */
    _setupGlobalMonitors() {
        if (!this._processListenersBound) {
            this._processListenersBound = true;
            this._onUncaughtException = (error) => {
                this._handleError('UncaughtException', error);
            };
            this._onUnhandledRejection = (reason) => {
                this._handleError('UnhandledRejection', reason);
            };
            process.on('uncaughtException', this._onUncaughtException);
            process.on('unhandledRejection', this._onUnhandledRejection);
        }

        // Discord Client Errors
        if (this.client && !this._clientListenersBound) {
            this._clientListenersBound = true;
            this.client.on('error', (error) => {
                this._handleError('DiscordClientError', error);
            });

            this.client.on('shardError', (error, shardId) => {
                this._handleError(`ShardError#${shardId}`, error);
            });

            this.client.on('warn', (warning) => {
                Logger.warn(`[Client Warning] ${warning}`);
            });
        }
    }

    destroy() {
        if (this._cleanupInterval) {
            clearInterval(this._cleanupInterval);
            this._cleanupInterval = null;
        }
        this.executedIds.clear();
    }

    /**
     * Log and handle errors gracefully based on error code / category
     * @param {string} source - Origin of the error
     * @param {Error|any} error - Exception object
     */
    _handleError(source, error) {
        if (!error) return;

        const code = error?.code || error?.rawError?.code;
        const msg = error?.message || String(error);

        // Ignore non-fatal expected Discord API permission / ephemeral expiry codes
        const knownIgnoredCodes = [
            10008, // Unknown Message (deleted message)
            10062, // Unknown Interaction (interaction timed out)
            40060, // Interaction has already been acknowledged
            50007, // Cannot send messages to this user (DMs disabled)
            50013, // Missing Permissions (handled gracefully with component fallback)
        ];

        if (knownIgnoredCodes.includes(code)) {
            Logger.warn(`[${source}] Non-fatal Discord API error (code: ${code}): ${msg}`);
            return;
        }

        Logger.error(`[${source}] Exception caught by System Error Handler:`, error);
    }
}

export function setupErrorHandler(client) {
    const handler = new ErrorHandler(client);
    client.errorHandler = handler;
    return handler;
}

export default ErrorHandler;
