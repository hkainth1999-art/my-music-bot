import {
    ContainerBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    AttachmentBuilder,
} from 'discord.js';
import { Emoji, safeEmoji } from '../utils/constants.js';
import { formatUptime, getTotalCommandCount } from '../utils/formatters.js';
import { generateBotInfoCard, generateDevInfoCard } from './BotCard.js';
import { getDiscordDefaultAvatarUrl, normalizeImageUrl } from './CanvasTheme.js';
import Logger from '../utils/logger.js';

export const DEVELOPERS = [
    {
        name: 'stalin',
        id: '1293104653650755604',
        role: 'Lead Developer & System Creator',
        theme: 'violet',
        tags: [
            { label: 'System Core', theme: 'violet' },
            { label: 'Audio Engine', theme: 'indigo' },
            { label: 'Architect', theme: 'slate' },
        ],
    },
    {
        name: 'goatboost',
        id: '1545852394254901324',
        role: 'Lead Developer & Bot Owner',
        theme: 'cyan',
        tags: [
            { label: 'Bot Owner', theme: 'cyan' },
            { label: 'UI & Systems', theme: 'mint' },
            { label: 'Operations', theme: 'slate' },
        ],
    },
];

// 10-minute in-memory cache for Discord API user profiles (avatars + banners)
const apiProfileCache = new Map();
const PROFILE_CACHE_TTL_MS = 10 * 60 * 1000;

function extractUserUrls(userObj, fallbackId) {
    if (!userObj) return null;

    // Discord.js User instance
    if (typeof userObj.displayAvatarURL === 'function') {
        const avatarUrl = normalizeImageUrl(
            userObj.displayAvatarURL({ extension: 'png', size: 512, forceStatic: true }),
            512
        );
        const bannerUrl = typeof userObj.bannerURL === 'function'
            ? normalizeImageUrl(userObj.bannerURL({ extension: 'png', size: 1024, forceStatic: true }), 1024)
            : null;
        return {
            id: userObj.id || fallbackId,
            username: userObj.username || null,
            globalName: userObj.globalName || null,
            avatarUrl,
            bannerUrl,
        };
    }

    // Raw Discord REST API JSON user object
    const id = userObj.id || fallbackId;
    const avatarUrl = userObj.avatar
        ? `https://cdn.discordapp.com/avatars/${id}/${userObj.avatar}.png?size=512`
        : getDiscordDefaultAvatarUrl(id);
    const bannerUrl = userObj.banner
        ? `https://cdn.discordapp.com/banners/${id}/${userObj.banner}.png?size=1024`
        : null;

    return {
        id,
        username: userObj.username || null,
        globalName: userObj.global_name || null,
        avatarUrl,
        bannerUrl,
    };
}

/**
 * Fetch real user avatar & banner from Discord API (Gateway cache -> users.fetch -> REST /users/:id -> HTTP v10)
 */
async function fetchDiscordProfileViaApi(client, targetId, timeoutMs = 3500) {
    if (!targetId) return null;

    const cachedEntry = apiProfileCache.get(targetId);
    if (cachedEntry && (Date.now() - cachedEntry.ts) < PROFILE_CACHE_TTL_MS) {
        return cachedEntry.data;
    }

    const withTimeout = (promise) => Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Discord API timeout')), timeoutMs)),
    ]);

    let resolved = null;

    // 1. Official Discord.js client.users.fetch (force: true fetches full banner + latest avatar from Discord API)
    if (client?.users?.fetch && targetId !== '@me') {
        try {
            const user = await withTimeout(client.users.fetch(targetId, { force: true }));
            resolved = extractUserUrls(user, targetId);
        } catch {
            // Try cache or REST below
        }
    }

    // 2. Official Discord.js REST client (/users/@me or /users/{id})
    if (!resolved && client?.rest?.get) {
        try {
            const endpoint = targetId === '@me' ? '/users/@me' : `/users/${targetId}`;
            const raw = await withTimeout(client.rest.get(endpoint));
            resolved = extractUserUrls(raw, targetId === '@me' ? client?.user?.id : targetId);
        } catch {
            // Try direct Discord HTTP v10 API below
        }
    }

    // 3. Direct Discord HTTP v10 API using bot token if configured
    const botToken = process.env.DISCORD_TOKEN?.trim();
    if (!resolved && botToken && botToken.length > 20) {
        try {
            const endpoint = targetId === '@me'
                ? 'https://discord.com/api/v10/users/@me'
                : `https://discord.com/api/v10/users/${targetId}`;
            const res = await fetch(endpoint, {
                headers: { Authorization: `Bot ${botToken}` },
                signal: AbortSignal.timeout(timeoutMs),
            });
            if (res.ok) {
                const raw = await res.json();
                resolved = extractUserUrls(raw, raw.id || targetId);
            }
        } catch {
            // Fall through to cache / default
        }
    }

    // 4. Fallback to cached client.user / client.users.cache or official Discord embed avatar URL
    if (!resolved) {
        if (targetId === '@me' && client?.user) {
            resolved = extractUserUrls(client.user, client.user.id);
        } else if (client?.users?.cache?.get(targetId)) {
            resolved = extractUserUrls(client.users.cache.get(targetId), targetId);
        } else if (targetId !== '@me') {
            resolved = {
                id: targetId,
                username: null,
                globalName: null,
                avatarUrl: getDiscordDefaultAvatarUrl(targetId),
                bannerUrl: null,
            };
        }
    }

    if (resolved) {
        apiProfileCache.set(targetId, { data: resolved, ts: Date.now() });
    }
    return resolved;
}

/**
 * Build the interactive bot panel container (Bot Info / Dev Info) with Photorealistic Neo-Brutalist + Clay Canvas image
 * @param {object} options
 * @param {import('discord.js').Client} options.client
 * @param {'botinfo' | 'devinfo'} [options.activeTab='botinfo']
 * @param {import('discord.js').Guild} [options.guild]
 * @param {boolean} [options.includeCanvas=true]
 * @returns {Promise<{ components: Array, files: Array, flags: Array }>}
 */
export async function buildBotPanel({ client, activeTab = 'botinfo', guild, includeCanvas = true }) {
    const container = new ContainerBuilder();
    const files = [];
    const supportUrl = process.env.SUPPORT_URL || 'https://discord.gg/support';
    const botId = client?.user?.id || '0';
    const inviteUrl = `https://discord.com/api/oauth2/authorize?client_id=${botId}&permissions=8&scope=bot%20applications.commands`;
    const isDevTab = activeTab === 'devinfo';

    // Fetch real bot profile (avatar + banner) via Discord API
    const botApiId = client?.user?.id || '@me';
    const botProfile = await fetchDiscordProfileViaApi(client, botApiId);
    const botAvatarUrl = botProfile?.avatarUrl
        || normalizeImageUrl(client?.user?.displayAvatarURL?.({ extension: 'png', size: 512, forceStatic: true }), 512)
        || getDiscordDefaultAvatarUrl(botId);
    const botBannerUrl = botProfile?.bannerUrl || null;
    const botName = client?.user?.username || botProfile?.username || 'LyricFlow';
    const botTag = client?.user?.tag || `${botName}#${client?.user?.discriminator || '0000'}`;
    const guildIconUrl = normalizeImageUrl(guild?.iconURL?.({ extension: 'png', size: 256, forceStatic: true }), 256) || null;

    const uptime = formatUptime(Date.now() - (client?.startedAt || Date.now()));
    const pingClean = client?.getFormattedPing
        ? client.getFormattedPing({ codeBlock: false })
        : `${client?.ws?.ping ?? 0}ms`;
    const pingDisplay = client?.getFormattedPing
        ? client.getFormattedPing()
        : `${client?.ws?.ping ?? 0}ms`;
    const guildCount = client?.guilds?.cache?.size ?? 0;
    const userCount = client?.guilds?.cache?.reduce((acc, g) => acc + (g.memberCount || 0), 0) ?? 0;
    const activePlayers = client?.music?.queues?.size ?? 0;
    const commandCount = getTotalCommandCount(client);
    const prefix = (guild && client?.guildSettings?.get(guild.id)?.prefix) || process.env.DEFAULT_PREFIX || '-';
    const isPremium = guild && client?.premium ? client.premium.isPremium(guild.id) : false;

    let cardBuffer = null;
    if (includeCanvas) {
        try {
            if (isDevTab) {
                const profiles = await Promise.all(
                    DEVELOPERS.map(dev => fetchDiscordProfileViaApi(client, dev.id))
                );
                const devProfiles = DEVELOPERS.map((dev, idx) => ({
                    ...dev,
                    avatarUrl: profiles[idx]?.avatarUrl || getDiscordDefaultAvatarUrl(dev.id),
                    bannerUrl: profiles[idx]?.bannerUrl || null,
                    discordHandle: profiles[idx]?.username || dev.name,
                }));
                cardBuffer = await generateDevInfoCard({
                    botName,
                    botTag,
                    botAvatarUrl,
                    developers: devProfiles,
                });
            } else {
                cardBuffer = await generateBotInfoCard({
                    botName,
                    botTag,
                    botAvatarUrl,
                    botBannerUrl,
                    guildIconUrl,
                    uptime,
                    ping: pingClean,
                    guildCount,
                    userCount,
                    activePlayers,
                    commandCount,
                    prefix,
                    isPremium,
                    guildName: guild?.name || 'Direct Messages',
                });
            }
        } catch (err) {
            Logger.error(`Failed to generate ${isDevTab ? 'devinfo' : 'botinfo'} canvas card:`, err);
            cardBuffer = null;
        }
    }

    if (cardBuffer) {
        const fileName = isDevTab ? 'devinfo.png' : 'botinfo.png';
        files.push(new AttachmentBuilder(cardBuffer, { name: fileName }));

        container.addMediaGalleryComponents(
            new MediaGalleryBuilder().addItems(
                new MediaGalleryItemBuilder().setURL(`attachment://${fileName}`)
            )
        );

        const captionText = isDevTab
            ? `-# **Core Developers:** **stalin** (<@1293104653650755604>) • **goatboost** (<@1545852394254901324>) • Powered By LyricFlow Devs`
            : `-# **${botName}** • Prefix: \`${prefix}\` • Powered By LyricFlow Devs`;

        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(captionText)
        );
    } else if (isDevTab) {
        // Text fallback for Developer Info (only stalin & goatboost)
        const devHeaderText =
            `## ${Emoji.USER_ICON || '👤'} **Developer Information** ${Emoji.SPARKLE || '✨'}\n\n` +
            `Meet the creators behind **${botTag}**!`;

        if (botAvatarUrl) {
            const devHeaderSection = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(devHeaderText))
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatarUrl));
            container.addSectionComponents(devHeaderSection);
        } else {
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(devHeaderText));
        }
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        const devLines = DEVELOPERS.map(dev =>
            `${Emoji.DOT || '•'} **Developer:** \`${dev.name}\`\n` +
            `└ ${Emoji.BIO || '📝'} **User:** <@${dev.id}>\n` +
            `└ ${Emoji.INFO || 'ℹ️'} **User ID:** \`${dev.id}\`\n` +
            `└ ${Emoji.SPARKLE || '✨'} **Role:** ${dev.role}`
        ).join('\n\n');

        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `### ${Emoji.STAR || '⭐'} **Core Developers**\n\n${devLines}`
            )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`-# Powered By LyricFlow Devs`)
        );
    } else {
        // Text fallback for Bot Info
        const botHeaderText =
            `## ${Emoji.LOGO || '🎶'} **${botName} — Bot Information**\n\n` +
            `### __About ${botName}__\n` +
            `> Next-Gen High-Quality Music Bot built for Discord with Lavalink v4. ` +
            `Featuring real-time audio filters, Spotify & YouTube support, custom server profiles, dynamic audio cards, and 24/7 playback.`;

        if (botAvatarUrl) {
            const headerSection = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(botHeaderText))
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatarUrl));
            container.addSectionComponents(headerSection);
        } else {
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(botHeaderText));
        }
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `### ${Emoji.STATS || '📊'} **Bot Identity & Statistics**\n` +
                `${Emoji.DOT || '•'} **Bot Name:** \`${botName}\`\n` +
                `${Emoji.DOT || '•'} **Bot Tag:** \`${botTag}\`\n` +
                `${Emoji.DOT || '•'} **Uptime:** \`${uptime}\`\n` +
                `${Emoji.DOT || '•'} **Ping:** ${pingDisplay}\n` +
                `${Emoji.DOT || '•'} **Servers:** \`${guildCount}\`\n` +
                `${Emoji.DOT || '•'} **Total Users:** \`${userCount}\`\n` +
                `${Emoji.DOT || '•'} **Active Music Players:** \`${activePlayers}\`\n` +
                `${Emoji.DOT || '•'} **Loaded Commands:** \`${commandCount}\``
            )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `### ${Emoji.SERVER || '🏰'} **Server Details**\n` +
                `${Emoji.DOT || '•'} **Server Prefix:** \`${prefix}\`\n` +
                `${Emoji.DOT || '•'} **Premium Status:** ${isPremium ? `${Emoji.PREMIUM || '💎'} **Premium Active**` : `${Emoji.OFFLINE || '⚪'} Standard`}`
            )
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`-# Powered By LyricFlow Devs`)
        );
    }

    // ─── Action Row Buttons at Bottom ─────────────────────────────
    const botInfoButton = new ButtonBuilder()
        .setCustomId('lyricflow_botpanel_botinfo')
        .setLabel('Bot Info')
        .setStyle(!isDevTab ? ButtonStyle.Primary : ButtonStyle.Secondary);

    const botEmojiObj = safeEmoji(Emoji.BOTPROFILE || Emoji.LOGO);
    if (botEmojiObj) botInfoButton.setEmoji(botEmojiObj);

    const devInfoButton = new ButtonBuilder()
        .setCustomId('lyricflow_botpanel_devinfo')
        .setLabel('Developer Info')
        .setStyle(isDevTab ? ButtonStyle.Primary : ButtonStyle.Secondary);

    const devEmojiObj = safeEmoji(Emoji.USER_ICON || Emoji.STATS);
    if (devEmojiObj) devInfoButton.setEmoji(devEmojiObj);

    const inviteButton = new ButtonBuilder()
        .setLabel('Invite Me')
        .setStyle(ButtonStyle.Link)
        .setURL(inviteUrl);

    const supportButton = new ButtonBuilder()
        .setLabel('Support')
        .setStyle(ButtonStyle.Link)
        .setURL(supportUrl);

    const supportEmojiObj = safeEmoji(Emoji.HEART);
    if (supportEmojiObj) supportButton.setEmoji(supportEmojiObj);

    const buttonRow = new ActionRowBuilder().addComponents(botInfoButton, devInfoButton, inviteButton, supportButton);
    container.addActionRowComponents(buttonRow);

    return {
        components: [container],
        files,
        flags: [MessageFlags.IsComponentsV2],
    };
}

/**
 * Render and send a BotPanel reply (slash or prefix) with automatic text fallback if attachments fail
 */
export async function sendBotPanelReply({ ctx, isSlash, client, activeTab = 'botinfo', guild }) {
    if (isSlash && !ctx.deferred && !ctx.replied) {
        await ctx.deferReply();
    }

    const panel = await buildBotPanel({ client, activeTab, guild });
    const sendFn = isSlash ? (payload) => ctx.editReply(payload) : (payload) => ctx.reply(payload);

    try {
        return await sendFn(panel);
    } catch {
        const fallback = await buildBotPanel({ client, activeTab, guild, includeCanvas: false });
        return await sendFn(fallback).catch(() => null);
    }
}
