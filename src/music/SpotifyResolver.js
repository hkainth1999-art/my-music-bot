import Logger from '../utils/logger.js';

let cachedToken = null;
let tokenExpiresAt = 0;

const hasCreds = !!(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET);
Logger.info(`Spotify Engine initialized (Native Spotify API Resolver active | Credentials: ${hasCreds ? 'Configured' : 'Anonymous Web Fallback'}).`);

/**
 * Get Spotify access token using SPOTIFY_CLIENT_ID & SPOTIFY_CLIENT_SECRET
 * or fallback to Spotify Web Player anonymous token.
 * @returns {Promise<string|null>}
 */
async function getSpotifyToken() {
    if (cachedToken && Date.now() < tokenExpiresAt) {
        return cachedToken;
    }

    const clientId = process.env.SPOTIFY_CLIENT_ID;
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

    // 1. Official Client Credentials Flow
    if (clientId && clientSecret) {
        try {
            const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
            const res = await fetch('https://accounts.spotify.com/api/token', {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${authHeader}`,
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: 'grant_type=client_credentials'
            });

            if (res.ok) {
                const data = await res.json();
                if (data?.access_token) {
                    cachedToken = data.access_token;
                    tokenExpiresAt = Date.now() + ((data.expires_in || 3600) - 60) * 1000;
                    return cachedToken;
                }
            }
        } catch (err) {
            Logger.warn('Spotify Client Credentials Token error:', err?.message || err);
        }
    }

    // 2. Web Player Anonymous Token Fallback
    try {
        const res = await fetch('https://open.spotify.com/get_access_token?reason=transport&productType=web_player', {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; View/537.36)',
                'Referer': 'https://open.spotify.com/'
            }
        });

        if (res.ok) {
            const data = await res.json();
            if (data?.accessToken) {
                cachedToken = data.accessToken;
                tokenExpiresAt = data.accessTokenExpirationTimestampMs || (Date.now() + 3000000);
                return cachedToken;
            }
        }
    } catch (err) {
        Logger.warn('Spotify Web Player Access Token error:', err?.message || err);
    }

    return null;
}

export class SpotifyResolver {
    /**
     * Check if a string is a Spotify URL
     * @param {string} url
     * @returns {boolean}
     */
    static isSpotifyUrl(url) {
        return /(?:https:\/\/open\.spotify\.com\/|spotify:)(?:.+)?(track|playlist|album|artist)[\/:]([A-Za-z0-9]+)/.test(url);
    }

    /**
     * Parse Spotify URL type and ID
     * @param {string} url
     * @returns {{ type: string, id: string }|null}
     */
    static parseUrl(url) {
        const match = url.match(/(?:https:\/\/open\.spotify\.com\/|spotify:)(?:.+)?(track|playlist|album|artist)[\/:]([A-Za-z0-9]+)/);
        if (!match) return null;
        return { type: match[1], id: match[2] };
    }

    /**
     * Search Spotify for tracks using Web API fallback
     * @param {string} query
     * @param {number} limit
     * @returns {Promise<Array<{ title: string, artist: string, duration: number, thumbnail: string|null, query: string }>>}
     */
    static async searchSpotify(query, limit = 10) {
        const token = await getSpotifyToken();
        if (token) {
            try {
                const res = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=${limit}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    const items = data.tracks?.items || [];
                    return items.map(item => ({
                        title: item.name,
                        artist: item.artists?.map(a => a.name).join(', ') || 'Unknown Artist',
                        duration: item.duration_ms || 0,
                        thumbnail: item.album?.images?.[0]?.url || null,
                        query: `${item.artists?.map(a => a.name).join(', ')} - ${item.name}`
                    }));
                }
            } catch (err) {
                Logger.warn('Spotify API search failed:', err?.message || err);
            }
        }
        return [];
    }

    /**
     * Resolve Spotify URL (track, playlist, album, artist) into array of track queries & metadata
     * @param {string} url
     * @returns {Promise<{ type: string, title?: string, tracks: Array<{ query: string, title: string, artist: string, duration: number, thumbnail: string|null }> }|null>}
     */
    static async resolveUrl(url) {
        const parsed = this.parseUrl(url);
        if (!parsed) return null;

        const token = await getSpotifyToken();

        // 1. Single Track
        if (parsed.type === 'track') {
            if (token) {
                try {
                    const res = await fetch(`https://api.spotify.com/v1/tracks/${parsed.id}`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    if (res.ok) {
                        const item = await res.json();
                        const title = item.name;
                        const artist = item.artists?.map(a => a.name).join(', ') || 'Unknown Artist';
                        const thumbnail = item.album?.images?.[0]?.url || null;
                        const duration = item.duration_ms || 0;
                        return {
                            type: 'track',
                            title,
                            tracks: [{ query: `${artist} - ${title}`, title, artist, duration, thumbnail }]
                        };
                    }
                } catch (err) {
                    Logger.warn('Spotify API track resolve error:', err?.message || err);
                }
            }

            // Fallback via oEmbed
            const oembed = await this.resolveOembed(url);
            if (oembed) {
                return {
                    type: 'track',
                    title: oembed.title,
                    tracks: [{ query: oembed.query, title: oembed.title, artist: oembed.artist, duration: 0, thumbnail: oembed.thumbnail }]
                };
            }
        }

        // 2. Playlist Resolution (with pagination up to 200 tracks max)
        if (parsed.type === 'playlist' && token) {
            try {
                const res = await fetch(`https://api.spotify.com/v1/playlists/${parsed.id}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                if (res.ok) {
                    const data = await res.json();
                    const title = data.name || 'Spotify Playlist';
                    const coverImage = data.images?.[0]?.url || null;
                    const tracks = [];

                    const items = data.tracks?.items || [];
                    for (const rawItem of items) {
                        const item = rawItem.track;
                        if (!item || !item.name) continue;
                        const tTitle = item.name;
                        const tArtist = item.artists?.map(a => a.name).join(', ') || 'Unknown Artist';
                        const tThumb = item.album?.images?.[0]?.url || coverImage;
                        const tDur = item.duration_ms || 0;
                        tracks.push({
                            query: `${tArtist} - ${tTitle}`,
                            title: tTitle,
                            artist: tArtist,
                            duration: tDur,
                            thumbnail: tThumb
                        });
                    }

                    // Pagination up to 500 tracks max
                    let nextUrl = data.tracks?.next;
                    while (nextUrl && tracks.length < 500) {
                        try {
                            const nextRes = await fetch(nextUrl, { headers: { 'Authorization': `Bearer ${token}` } });
                            if (!nextRes.ok) break;
                            const nextData = await nextRes.json();
                            const nextItems = nextData.items || [];
                            for (const rawItem of nextItems) {
                                const item = rawItem.track;
                                if (!item || !item.name) continue;
                                const tTitle = item.name;
                                const tArtist = item.artists?.map(a => a.name).join(', ') || 'Unknown Artist';
                                const tThumb = item.album?.images?.[0]?.url || coverImage;
                                const tDur = item.duration_ms || 0;
                                tracks.push({
                                    query: `${tArtist} - ${tTitle}`,
                                    title: tTitle,
                                    artist: tArtist,
                                    duration: tDur,
                                    thumbnail: tThumb
                                });
                            }
                            nextUrl = nextData.next;
                        } catch {
                            break;
                        }
                    }

                    if (tracks.length > 0) {
                        return { type: 'playlist', title, tracks };
                    }
                }
            } catch (err) {
                Logger.warn('Spotify Playlist API error:', err?.message || err);
            }
        }

        // 3. Album Resolution
        if (parsed.type === 'album' && token) {
            try {
                const res = await fetch(`https://api.spotify.com/v1/albums/${parsed.id}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                if (res.ok) {
                    const data = await res.json();
                    const title = data.name || 'Spotify Album';
                    const coverImage = data.images?.[0]?.url || null;
                    const items = data.tracks?.items || [];

                    const tracks = items.map(item => ({
                        query: `${item.artists?.map(a => a.name).join(', ') || 'Unknown Artist'} - ${item.name}`,
                        title: item.name,
                        artist: item.artists?.map(a => a.name).join(', ') || 'Unknown Artist',
                        duration: item.duration_ms || 0,
                        thumbnail: coverImage
                    }));

                    if (tracks.length > 0) {
                        return { type: 'album', title, tracks };
                    }
                }
            } catch (err) {
                Logger.warn('Spotify Album API error:', err?.message || err);
            }
        }

        // Fallback via oEmbed
        const oembed = await this.resolveOembed(url);
        if (oembed) {
            return {
                type: 'track',
                title: oembed.title,
                tracks: [{ query: oembed.query, title: oembed.title, artist: oembed.artist, duration: 0, thumbnail: oembed.thumbnail }]
            };
        }

        return null;
    }

    /**
     * Fallback Spotify oEmbed resolver
     */
    static async resolveOembed(url) {
        try {
            const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`;
            const res = await fetch(oembedUrl);
            if (!res.ok) return null;

            const data = await res.json();
            const title = data.title || 'Unknown Track';
            const artist = data.author_name || 'Unknown Artist';
            const thumbnail = data.thumbnail_url || null;
            const query = `${artist} - ${title}`;

            return { query, title, artist, thumbnail };
        } catch {
            return null;
        }
    }
}

export default SpotifyResolver;
