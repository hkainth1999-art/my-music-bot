/**
 * ═══════════════════════════════════════════════════════════════
 *   ♪ LyricFlow — Premium Discord Music Bot
 *   Entry point
 * ═══════════════════════════════════════════════════════════════
 */

import dotenv from 'dotenv';
dotenv.config();

import LyricFlowClient from './src/client/LyricFlowClient.js';

// Validate critical environment variables
const required = ['DISCORD_TOKEN', 'CLIENT_ID'];
for (const key of required) {
    if (!process.env[key]) {
        console.error(`❌ Missing required environment variable: ${key}`);
        console.error('   Copy .env.example to .env and fill in your values.');
        process.exit(1);
    }
}

// Create and start the bot
const client = new LyricFlowClient();
client.start();
