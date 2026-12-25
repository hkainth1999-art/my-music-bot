# LyricFlow

Discord music bot built with `discord.js`, `kazagumo`, `shoukaku` (Lavalink v4), `canvas`, and `mongoose`.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your credentials (`DISCORD_TOKEN`, `CLIENT_ID`, `MONGO_URI`, Lavalink node details, and optional Spotify API credentials):
   ```bash
   cp .env.example .env
   ```
3. Verify your Lavalink server is reachable and ready:
   ```bash
   npm run test:lavalink
   ```
4. Start the bot:
   ```bash
   npm start
   ```
   For development with auto-reload:
   ```bash
   npm run dev
   ```
