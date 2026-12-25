/**
 * ═══════════════════════════════════════════════════════════════
 *   ♪ LyricFlow — Premium Discord Music Bot
 *   Entry point
 * ═══════════════════════════════════════════════════════════════
 */

import 'dotenv/config';
import dns from 'node:dns';
import net from 'node:net';

// Force clean IPv4 resolution & disable Happy Eyeballs (prevents Node 20/24 Docker/VPS IPv6 hangs)
dns.setDefaultResultOrder?.('ipv4first');
net.setDefaultAutoSelectFamily?.(false);

import LyricFlowClient from './src/client/LyricFlowClient.js';
import Logger from './src/utils/logger.js';

// Validate critical environment variables
const required = ['DISCORD_TOKEN', 'CLIENT_ID', 'MONGO_URI'];
for (const key of required) {
    if (!process.env[key]) {
        console.error(`❌ Missing required environment variable: ${key}`);
        console.error('   Copy .env.example to .env and fill in your values.');
        process.exit(1);
    }
}

// Create and start the bot
const client = new LyricFlowClient();
client.start().catch((err) => {
    Logger.error('Fatal startup error:', err);
    process.exit(1);
});
