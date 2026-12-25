import Logger from '../utils/logger.js';

class ErrorHandler {
    constructor(client) {
        this.client = client;
        /** @type {Set<string>} Cache of processed command/interaction IDs to prevent duplicate execution */
        this.executedIds = new Set();

        // Automatically purge executed IDs cache every 60 seconds
        setInterval(() => {
            if (this.executedIds.size > 1000) {
                this.executedIds.clear();
            }
        }, 60000);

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
        this.executedIds.add(id);
        return false;
    }

    /**
     * Set up global process and Discord client error listeners
     */
    _setupGlobalMonitors() {
        // Process Uncaught Exceptions
        process.on('uncaughtException', (error) => {
            this._handleError('UncaughtException', error);
        });

        // Process Unhandled Rejections
        process.on('unhandledRejection', (reason) => {
            this._handleError('UnhandledRejection', reason);
        });

        // Discord Client Errors
        if (this.client) {
            this.client.on('error', (error) => {
                this._handleError('DiscordClientError', error);
            });

            this.client.on('warn', (warning) => {
                Logger.warn(`[Client Warning] ${warning}`);
            });
        }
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
