/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Extended Discord Client
 * Central client class with Shoukaku, database, and handler init
 * Low latency & high performance optimized
 * ═══════════════════════════════════════════════════════════════
 */

import { Client, GatewayIntentBits, Collection, Partials, Options } from 'discord.js';
import MusicManager from '../music/MusicManager.js';
import Database from '../database/Database.js';
import PremiumManager from '../database/PremiumManager.js';
import NoPrefixManager from '../database/NoPrefixManager.js';
import GuildSettings from '../database/GuildSettings.js';
import HistoryManager from '../database/HistoryManager.js';
import TempVoiceManager from '../database/TempVoiceManager.js';
import AntiSpam from '../handlers/antiSpam.js';
import { setupErrorHandler } from '../handlers/errorHandler.js';
import { loadCommands, registerSlashCommands } from '../handlers/commandHandler.js';
import { loadEvents } from '../handlers/eventHandler.js';
import Logger from '../utils/logger.js';
import PingSmoother from '../utils/pingSmoother.js';

class LyricFlowClient extends Client {
    constructor() {
        super({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildVoiceStates,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent,
            ],
            partials: [Partials.Channel, Partials.Message],
            rest: { timeout: 15000, retries: 2 },
            makeCache: Options.cacheWithLimits({
                MessageManager: 50,
                PresenceManager: 0,
                ThreadManager: 0,
                ReactionManager: 0,
                GuildMemberManager: {
                    maxSize: 100,
                    keepOverLimit: (member) => member.id === member.client.user?.id,
                },
            }),
            sweepers: {
                ...Options.DefaultSweeperSettings,
                messages: {
                    interval: 300,
                    lifetime: 180,
                },
            },
        });

        /** @type {PingSmoother} Smooth WebSocket ping manager */
        this.pingSmoother = new PingSmoother();

        /** @type {Collection<string, object>} Command collection */
        this.commands = new Collection();

        /** @type {Collection<string, string>} Alias → command name map */
        this.aliases = new Collection();

        /** @type {AntiSpam} Anti-spam handler */
        this.antiSpam = new AntiSpam();

        /** @type {ErrorHandler} Global Error & Duplicate Execution Handler */
        this.errorHandler = setupErrorHandler(this);

        /** @type {number} Bot start time */
        this.startedAt = Date.now();
    }

    /**
     * Get smoothed Gateway WebSocket ping in ms
     * @returns {number} Ping integer in ms (-1 if connecting)
     */
    getPing() {
        return this.pingSmoother.getSmoothedPing(this.ws?.ping);
    }

    /**
     * Get formatted WebSocket ping string for UI/Commands
     * @param {object} [options]
     * @returns {string} E.g. "`24ms`" or "Connecting..."
     */
    getFormattedPing(options) {
        return this.pingSmoother.formatPing(this.getPing(), options);
    }

    /**
     * Get WebSocket ping status details (status tier, label, emoji, color)
     * @returns {{ status: string, label: string, emoji: string, color: string }}
     */
    getPingStatus() {
        return this.pingSmoother.getStatus(this.getPing());
    }

    /**
     * Initialize all systems and login
     */
    async start() {
        Logger.info('Starting LyricFlow with Low-Latency & Ultra-Fast Caching...');

        // ─── Database (MongoDB) ──────────────────────────────────
        this.database = new Database();
        await this.database.connect(process.env.MONGO_URI);

        this.premium = new PremiumManager(this.database);
        this.noPrefix = new NoPrefixManager(this.database);
        this.guildSettings = new GuildSettings(this.database);
        this.history = new HistoryManager(this.database);
        this.tempVoice = new TempVoiceManager(this.database);

        // Initialize database memory caches in parallel
        await Promise.all([
            this.guildSettings.init(),
            this.noPrefix.init(),
            this.premium.init(),
            this.tempVoice.init(),
        ]);

        // ─── Music Engine ─────────────────────────────────────────
        this.music = new MusicManager(this);

        // ─── Load Handlers ──────────────────────────────────────
        await loadEvents(this);
        const { slashCommands = [] } = (await loadCommands(this)) || {};

        // ─── Login ──────────────────────────────────────────────
        Logger.info('Connecting to Discord Gateway...');
        await this.login(process.env.DISCORD_TOKEN);

        // Register slash commands in background so REST latency/rate limits never block bot startup
        if (slashCommands.length > 0 && process.env.DISCORD_TOKEN && process.env.CLIENT_ID) {
            registerSlashCommands(slashCommands)
                .catch((err) => Logger.error('Background slash command registration failed', err));
        }

        // ─── Graceful Shutdown ──────────────────────────────────
        if (!this._shutdownHandlersRegistered) {
            this._shutdownHandlersRegistered = true;
            process.once('SIGINT', () => this._shutdown());
            process.once('SIGTERM', () => this._shutdown());
        }
    }

    /**
     * Graceful shutdown — cleanup resources
     */
    async _shutdown() {
        if (this._isShuttingDown) return;
        this._isShuttingDown = true;

        Logger.warn('Shutting down LyricFlow...');

        try {
            if (this._presenceInterval) {
                clearInterval(this._presenceInterval);
                this._presenceInterval = null;
            }

            if (this.music) {
                for (const guildId of Array.from(this.music.queues.keys())) {
                    await this.music.destroyPlayer(guildId).catch(() => {});
                }
                this.music.destroy?.();
            }

            this.antiSpam?.destroy?.();
            this.errorHandler?.destroy?.();
            await this.database?.close?.().catch(() => {});
        } finally {
            this.destroy();
            process.exit(0);
        }
    }
}

export default LyricFlowClient;
