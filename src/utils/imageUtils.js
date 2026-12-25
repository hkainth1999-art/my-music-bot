import Logger from './logger.js';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

function isDisallowedHostname(hostname) {
    const host = (hostname || '').toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return true;
    // Block loopback, RFC1918 private IPv4, link-local / cloud metadata IPs
    if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return true;
    if (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) return true;
    return false;
}

/**
 * Fetch image from URL and encode to Base64 Data URI string
 * @param {string} url - Image URL or attachment URL
 * @returns {Promise<string|null>} Data URI string (e.g. data:image/png;base64,...)
 */
export async function urlToBase64DataUri(url) {
    if (!url) return null;

    if (typeof url === 'string' && /^data:image\/[a-z0-9.+-]+;base64,/i.test(url)) {
        return url;
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(url);
    } catch {
        throw new Error(`Invalid image URL ("${url}"). Please provide a valid http/https link or attach an image.`);
    }

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('Image URL must use http:// or https://.');
    }

    if (isDisallowedHostname(parsedUrl.hostname)) {
        throw new Error('Private or local network image URLs are not allowed.');
    }

    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
        if (!response.ok) {
            throw new Error(`HTTP status ${response.status}`);
        }

        const rawContentType = response.headers.get('content-type') || '';
        const contentType = rawContentType.split(';')[0].trim().toLowerCase();
        if (!contentType.startsWith('image/')) {
            throw new Error(`URL did not return an image (received "${contentType || 'unknown'}").`);
        }

        const contentLength = Number(response.headers.get('content-length') || 0);
        if (contentLength > MAX_IMAGE_BYTES) {
            throw new Error('Image exceeds the 10 MB size limit.');
        }

        const arrayBuffer = await response.arrayBuffer();
        if (arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
            throw new Error('Image exceeds the 10 MB size limit.');
        }

        const buffer = Buffer.from(arrayBuffer);
        const base64 = buffer.toString('base64');

        return `data:${contentType};base64,${base64}`;
    } catch (err) {
        Logger.error(`Failed to convert image to base64 from ${url}`, err);
        throw new Error(`Failed to process image: ${err.message}`);
    }
}

/**
 * Update the bot's per-guild member profile via Discord REST API (PATCH /guilds/{guildId}/members/@me)
 * @param {import('discord.js').Client} client
 * @param {string} guildId
 * @param {object} options
 * @param {string|null} [options.avatarUrl] - Avatar URL or base64
 * @param {string|null} [options.bannerUrl] - Banner URL or base64
 * @param {string|null} [options.bio] - Bio text string
 * @returns {Promise<object>} REST response
 */
export async function updateBotGuildProfile(client, guildId, { avatarUrl, bannerUrl, bio }) {
    const payload = {};

    if (avatarUrl !== undefined) {
        payload.avatar = avatarUrl ? await urlToBase64DataUri(avatarUrl) : null;
    }

    if (bannerUrl !== undefined) {
        payload.banner = bannerUrl ? await urlToBase64DataUri(bannerUrl) : null;
    }

    if (bio !== undefined) {
        payload.bio = bio || null;
    }

    try {
        // Call Discord REST API to update bot's guild member profile (/guilds/{guildId}/members/@me)
        const result = await client.rest.patch(`/guilds/${guildId}/members/@me`, {
            body: payload,
        });

        // Persist updates to DB if client.premium exists
        if (client.premium) {
            if (avatarUrl !== undefined) await client.premium.setAvatar(guildId, avatarUrl);
            if (bannerUrl !== undefined) await client.premium.setBanner(guildId, bannerUrl);
            if (bio !== undefined) await client.premium.setBio(guildId, bio);
        }

        return result;
    } catch (err) {
        Logger.error(`Failed to update bot guild profile for guild ${guildId}`, err);
        throw err;
    }
}
