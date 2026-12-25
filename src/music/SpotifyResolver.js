import Logger from '../utils/logger.js';

let cachedToken = null;
let tokenExpiresAt = 0;
let tokenPromise = null;
let loggedInit = false;

const SPOTIFY_TIMEOUT_MS = 6000;

/**
 * Get Spotify access token using SPOTIFY_CLIENT_ID & SPOTIFY_CLIENT_SECRET
 * or fallback to Spotify Web Player anonymous token.
 * @returns {Promise<string|null>}
 */
async function getSpotifyToken() {
    if (!loggedInit) {
        loggedInit = true;
        const hasCreds = !!(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET);
        Logger.info(`Spotify Engine initialized (Credentials: ${hasCreds ? 'Configured' : 'Anonymous Web Fallback'}).`);
    }

    if (cachedToken && Date.now() < tokenExpiresAt) {
        return cachedToken;
    }

    if (tokenPromise) {
        return tokenPromise;
    }

    tokenPromise = (async () => {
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
                    body: 'grant_type=client_credentials',
                    signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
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
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                    'Referer': 'https://open.spotify.com/'
                },
                signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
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
    })();

    try {
        return await tokenPromise;
    } finally {
        tokenPromise = null;
    }
}

async function spotifyApiFetch(url) {
    let token = await getSpotifyToken();
    if (!token) return null;

    let res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` },
        signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
    });

    if (res.status === 401) {
        cachedToken = null;
        tokenExpiresAt = 0;
        token = await getSpotifyToken();
        if (!token) return null;
        res = await fetch(url, {
            headers: { 'Authorization': `Bearer ${token}` },
            signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS),
        });
    }

    return res;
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
        try {
            const res = await spotifyApiFetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=${limit}`);
            if (res?.ok) {
                const data = await res.json();
                const items = data.tracks?.items || [];
                return items.map(item => ({
                    title: item.name,
                    artist: item.artists?.map(a => a.name).join(', ') || 'Unknown Artist',
                    duration: item.duration_ms || 0,
                    thumbnail: item.album?.images?.[0]?.url || null,
                    uri: item.external_urls?.spotify || null,
                    query: `${item.artists?.map(a => a.name).join(', ')} - ${item.name}`
                }));
            }
        } catch (err) {
            Logger.warn('Spotify API search failed:', err?.message || err);
        }
        return [];
    }

    /**
     * Resolve Spotify URL (track, playlist, album, artist) into array of track queries & metadata
     * @param {string} url
     * @returns {Promise<{ type: string, title?: string, tracks: Array<{ query: string, title: string, artist: string, duration: number, thumbnail: string|null, uri?: string|null }> }|null>}
     */
    static async resolveUrl(url) {
        const parsed = this.parseUrl(url);
        if (!parsed) return null;

        // 1. Single Track
        if (parsed.type === 'track') {
            try {
                const res = await spotifyApiFetch(`https://api.spotify.com/v1/tracks/${parsed.id}`);
                if (res?.ok) {
                    const item = await res.json();
                    const title = item.name;
                    const artist = item.artists?.map(a => a.name).join(', ') || 'Unknown Artist';
                    const thumbnail = item.album?.images?.[0]?.url || null;
                    const duration = item.duration_ms || 0;
                    return {
                        type: 'track',
                        title,
                        tracks: [{ query: `${artist} - ${title}`, title, artist, duration, thumbnail, uri: item.external_urls?.spotify || url }]
                    };
                }
            } catch (err) {
                Logger.warn('Spotify API track resolve error:', err?.message || err);
            }

            // Fallback via oEmbed
            const oembed = await this.resolveOembed(url);
            if (oembed) {
                return {
                    type: 'track',
                    title: oembed.title,
                    tracks: [{ query: oembed.query, title: oembed.title, artist: oembed.artist, duration: 0, thumbnail: oembed.thumbnail, uri: url }]
                };
            }
        }

        // 2. Playlist Resolution (with pagination up to 500 tracks max)
        if (parsed.type === 'playlist') {
            try {
                const res = await spotifyApiFetch(`https://api.spotify.com/v1/playlists/${parsed.id}`);

                if (res?.ok) {
                    const data = await res.json();
                    const title = data.name || 'Spotify Playlist';
                    const coverImage = data.images?.[0]?.url || null;
                    const tracks = [];

                    const pushItems = (items) => {
                        for (const rawItem of items || []) {
                            const item = rawItem?.track;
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
                                thumbnail: tThumb,
                                uri: item.external_urls?.spotify || null,
                            });
                        }
                    };

                    pushItems(data.tracks?.items);

                    let nextUrl = data.tracks?.next;
                    while (nextUrl && tracks.length < 500) {
                        try {
                            const nextRes = await spotifyApiFetch(nextUrl);
                            if (!nextRes?.ok) break;
                            const nextData = await nextRes.json();
                            pushItems(nextData.items);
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

        // 3. Album Resolution (with pagination up to 200 tracks)
        if (parsed.type === 'album') {
            try {
                const res = await spotifyApiFetch(`https://api.spotify.com/v1/albums/${parsed.id}`);

                if (res?.ok) {
                    const data = await res.json();
                    const title = data.name || 'Spotify Album';
                    const coverImage = data.images?.[0]?.url || null;
                    const tracks = [];

                    const pushAlbumItems = (items) => {
                        for (const item of items || []) {
                            if (!item || !item.name) continue;
                            const tArtist = item.artists?.map(a => a.name).join(', ') || 'Unknown Artist';
                            tracks.push({
                                query: `${tArtist} - ${item.name}`,
                                title: item.name,
                                artist: tArtist,
                                duration: item.duration_ms || 0,
                                thumbnail: coverImage,
                                uri: item.external_urls?.spotify || null,
                            });
                        }
                    };

                    pushAlbumItems(data.tracks?.items);

                    let nextUrl = data.tracks?.next;
                    while (nextUrl && tracks.length < 200) {
                        try {
                            const nextRes = await spotifyApiFetch(nextUrl);
                            if (!nextRes?.ok) break;
                            const nextData = await nextRes.json();
                            pushAlbumItems(nextData.items);
                            nextUrl = nextData.next;
                        } catch {
                            break;
                        }
                    }

                    if (tracks.length > 0) {
                        return { type: 'album', title, tracks };
                    }
                }
            } catch (err) {
                Logger.warn('Spotify Album API error:', err?.message || err);
            }
        }

        // 4. Artist Top Tracks Resolution
        if (parsed.type === 'artist') {
            try {
                const res = await spotifyApiFetch(`https://api.spotify.com/v1/artists/${parsed.id}/top-tracks?market=US`);
                if (res?.ok) {
                    const data = await res.json();
                    const items = data.tracks || [];
                    const tracks = items.map(item => ({
                        query: `${item.artists?.map(a => a.name).join(', ') || 'Unknown Artist'} - ${item.name}`,
                        title: item.name,
                        artist: item.artists?.map(a => a.name).join(', ') || 'Unknown Artist',
                        duration: item.duration_ms || 0,
                        thumbnail: item.album?.images?.[0]?.url || null,
                        uri: item.external_urls?.spotify || null,
                    }));
                    if (tracks.length > 0) {
                        return { type: 'playlist', title: `${tracks[0].artist} Top Tracks`, tracks };
                    }
                }
            } catch (err) {
                Logger.warn('Spotify Artist API error:', err?.message || err);
            }
        }

        // Fallback via oEmbed (only for single tracks)
        if (parsed.type === 'track') {
            const oembed = await this.resolveOembed(url);
            if (oembed) {
                return {
                    type: 'track',
                    title: oembed.title,
                    tracks: [{ query: oembed.query, title: oembed.title, artist: oembed.artist, duration: 0, thumbnail: oembed.thumbnail, uri: url }]
                };
            }
        }

        return null;
    }

    /**
     * Fallback Spotify oEmbed resolver
     */
    static async resolveOembed(url) {
        try {
            const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`;
            const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(SPOTIFY_TIMEOUT_MS) });
            if (!res.ok) return null;

            const data = await res.json();
            const title = data.title || 'Unknown Track';
            const artist = data.author_name || '';
            const thumbnail = data.thumbnail_url || null;
            const query = artist ? `${artist} - ${title}` : title;

            return { query, title, artist: artist || 'Unknown Artist', thumbnail };
        } catch {
            return null;
        }
    }
}

export default SpotifyResolver;
