/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Formatter Utilities
 * Duration, progress bar, text truncation, byte formatting
 * ═══════════════════════════════════════════════════════════════
 */

/**
 * Format milliseconds into a readable time string
 * @param {number} ms - Duration in milliseconds
 * @returns {string} Formatted duration (e.g., "3:45" or "1:02:30")
 */
export function formatDuration(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return '0:00';
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
        return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Generate a text-based progress bar
 * @param {number} current - Current position in ms
 * @param {number} total - Total duration in ms
 * @param {number} length - Bar character length
 * @returns {string} Progress bar like "▓▓▓▓▓▓░░░░░░░░░"
 */
export function progressBar(current, total, length = 15) {
    const safeLen = Math.max(1, Math.floor(length) || 15);
    if (!Number.isFinite(total) || total <= 0) return '░'.repeat(safeLen);
    const safeCur = Math.max(0, Number.isFinite(current) ? current : 0);
    const progress = Math.max(0, Math.min(Math.floor((safeCur / total) * safeLen), safeLen));
    const remaining = safeLen - progress;
    return '▓'.repeat(progress) + '░'.repeat(remaining);
}

/**
 * Generate a circle-style progress bar (for canvas text)
 * @param {number} current - Current position in ms
 * @param {number} total - Total duration in ms
 * @param {number} length - Bar character length
 * @returns {string} Progress bar with dot indicator
 */
export function progressBarDot(current, total, length = 20) {
    const safeLen = Math.max(1, Math.floor(length) || 20);
    if (!Number.isFinite(total) || total <= 0) return '─'.repeat(safeLen);
    const safeCur = Math.max(0, Number.isFinite(current) ? current : 0);
    const progress = Math.max(0, Math.min(Math.floor((safeCur / total) * safeLen), safeLen - 1));
    const before = '━'.repeat(progress);
    const after = '─'.repeat(Math.max(0, safeLen - progress - 1));
    return `${before}◉${after}`;
}

/**
 * Truncate a string to a maximum length with ellipsis
 * @param {string} str - Input string
 * @param {number} max - Maximum length
 * @returns {string} Truncated string
 */
export function truncate(str, max = 40) {
    if (str === null || str === undefined || str === '') return 'Unknown';
    const text = String(str);
    if (max <= 0) return '';
    if (text.length <= max) return text;
    if (max <= 3) return text.slice(0, max);
    return text.slice(0, max - 3) + '...';
}

/**
 * Format bytes into human-readable size
 * @param {number} bytes - Byte count
 * @returns {string} Formatted size (e.g., "128.5 MB")
 */
export function formatBytes(bytes) {
    if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1) return `${bytes.toFixed(1)} B`;
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    const i = Math.min(sizes.length - 1, Math.max(0, Math.floor(Math.log(bytes) / Math.log(k))));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

/**
 * Format uptime from milliseconds
 * @param {number} ms - Uptime in milliseconds
 * @returns {string} Formatted uptime (e.g., "2d 5h 30m 12s")
 */
export function formatUptime(ms) {
    if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return '0s';
    const seconds = Math.floor(ms / 1000);
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    parts.push(`${secs}s`);
    return parts.join(' ');
}

/**
 * Parse a time string like "1:30" or "90" into milliseconds
 * @param {string} timeStr - Time string
 * @returns {number|null} Milliseconds or null if invalid
 */
export function parseTime(timeStr) {
    if (!timeStr || typeof timeStr !== 'string') return null;
    const trimmed = timeStr.trim();

    // Pure non-negative number = seconds
    if (/^\d+$/.test(trimmed)) {
        return parseInt(trimmed, 10) * 1000;
    }

    // Strict MM:SS or HH:MM:SS format (non-negative, valid sexagesimal ranges)
    if (!/^\d{1,3}(:\d{1,2}){1,2}$/.test(trimmed)) return null;
    const parts = trimmed.split(':').map(Number);

    if (parts.length === 2) {
        if (parts[1] >= 60) return null;
        return (parts[0] * 60 + parts[1]) * 1000;
    }
    if (parts.length === 3) {
        if (parts[1] >= 60 || parts[2] >= 60) return null;
        return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
    }
    return null;
}

/**
 * Get total queue duration
 * @param {Array} tracks - Array of track objects
 * @returns {string} Formatted total duration
 */
export function totalDuration(tracks) {
    if (!Array.isArray(tracks) || tracks.length === 0) return '0:00';
    const total = tracks.reduce((sum, t) => sum + (t?.info?.length || 0), 0);
    return formatDuration(total);
}

/**
 * Calculate total command count including subcommands & sub-controls
 * @param {import('discord.js').Client} client
 * @returns {number}
 */
export function getTotalCommandCount(client) {
    if (!client?.commands) return 52;
    let count = 0;
    for (const [, cmd] of client.commands) {
        count++; // Top level command
        if (cmd.data?.options) {
            for (const opt of cmd.data.options) {
                if (opt.type === 1 || opt.constructor?.name === 'SlashCommandSubcommandBuilder') {
                    count++;
                } else if (opt.type === 2 && Array.isArray(opt.options)) {
                    count += opt.options.length;
                }
            }
        }
    }
    if (client.commands.has('jtc') || client.commands.has('j2c')) {
        count += 17;
    }
    if (client.commands.has('noprefix') && (!client.commands.get('noprefix').data?.options || client.commands.get('noprefix').data.options.length === 0)) {
        count += 2;
    }
    return Math.max(count, 52);
}

/**
 * Safely parse Lavalink resolution result into tracks array & loadType
 * @param {object} result - Lavalink REST result
 * @returns {{ loadType: string, tracks: Array, playlistInfo: object|null }}
 */
export function parseLavalinkResult(result) {
    if (!result) return { loadType: 'empty', tracks: [], playlistInfo: null };

    const loadType = result.loadType || 'empty';
    let rawTracks = [];
    let playlistInfo = result.playlistInfo || null;

    if (Array.isArray(result.tracks)) {
        rawTracks = result.tracks;
    } else if (Array.isArray(result.data)) {
        rawTracks = result.data;
    } else if (result.data && Array.isArray(result.data.tracks)) {
        rawTracks = result.data.tracks;
        playlistInfo = result.data.info || null;
    } else if (result.data && (result.data.encoded || result.data.info)) {
        rawTracks = [result.data];
    } else if (result.encoded || result.track || result.info) {
        rawTracks = [result];
    }

    // Normalize track objects for consistent playback
    const tracks = rawTracks.map(t => {
        if (!t) return null;
        const encoded = t.encoded || t.track || (typeof t === 'string' ? t : null);
        const info = t.info || {};
        const length = Number(info.length ?? info.duration ?? 0);
        return {
            ...t,
            encoded,
            track: encoded,
            info: {
                ...info,
                length,
                duration: length,
                title: info.title || 'Unknown Title',
                author: info.author || 'Unknown Artist',
                artworkUrl: info.artworkUrl || info.thumbnail || null,
                uri: info.uri || t.uri || '',
            }
        };
    }).filter(Boolean);

    return { loadType, tracks, playlistInfo };
}

/**
 * Determine if a search/play result is a genuine playlist or album,
 * versus a search query return containing multiple search candidates.
 * @param {string} query - Raw search query or URL entered by user
 * @param {{ loadType: string, tracks: Array, playlistInfo: object|null }} parsed - Parsed Lavalink result
 * @returns {boolean} True if this is a real playlist/album, false if search result / single track
 */
export function isRealPlaylistOrAlbum(query, parsed) {
    if (!parsed || !parsed.tracks || parsed.tracks.length <= 1) return false;

    const cleanQuery = (query || '').trim().toLowerCase();

    // 1. Explicit search engine prefixes indicate a text search
    if (/^(ytsearch|spsearch|scsearch|amsearch|dzsearch|bcsearch|jiosaavn|youtube|spotify|soundcloud|apple|deezer|bandcamp|sprec):/i.test(cleanQuery)) {
        return false;
    }

    // 2. Direct URL or Spotify URI check for playlists & albums
    const isUrl = /^https?:\/\//i.test(cleanQuery) || /^spotify:/i.test(cleanQuery);
    if (isUrl) {
        const hasPlaylistPath = cleanQuery.includes('list=') ||
            cleanQuery.includes('/playlist/') ||
            cleanQuery.includes('/album/') ||
            cleanQuery.includes('/artist/') ||
            cleanQuery.includes('/sets/') ||
            cleanQuery.includes('/mix/') ||
            cleanQuery.includes('spotify:playlist:') ||
            cleanQuery.includes('spotify:album:');

        if (hasPlaylistPath) {
            return true;
        }
    }

    // 3. Lavalink loadType / playlistInfo check
    const loadType = (parsed.loadType || '').toLowerCase();
    if (loadType.includes('playlist') || loadType.includes('album') || Boolean(parsed.playlistInfo?.name)) {
        return true;
    }

    return false;
}


