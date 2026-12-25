import Logger from '../utils/logger.js';

class YouTubeResolver {
    /**
     * Check if a URL is a YouTube video, playlist, or short
     * @param {string} url
     * @returns {boolean}
     */
    static isYouTubeUrl(url) {
        if (!url || typeof url !== 'string') return false;
        return /^(https?:\/\/)?(www\.|music\.|m\.)?(youtube\.com|youtu\.be)\//i.test(url);
    }

    /**
     * Extract video ID or playlist ID from YouTube URL
     * @param {string} url
     * @returns {{ type: 'playlist'|'video', id: string } | null}
     */
    static parseUrl(url) {
        if (!url) return null;

        // 1. Playlist
        const playlistMatch = url.match(/[?&]list=([a-zA-Z0-9_-]+)/i);
        if (playlistMatch && !playlistMatch[1].startsWith('RD')) {
            return { type: 'playlist', id: playlistMatch[1] };
        }

        // 2. Video
        const videoMatch = url.match(/(?:[?&]v=|youtu\.be\/|embed\/|shorts\/|live\/)([a-zA-Z0-9_-]{11})/i);
        if (videoMatch) {
            return { type: 'video', id: videoMatch[1] };
        }

        return null;
    }

    /**
     * Clean raw YouTube title from noise like "(Official Video)", "[HD]", etc.
     * @param {string} rawTitle
     * @returns {string}
     */
    static cleanTitle(rawTitle) {
        if (!rawTitle) return '';
        return rawTitle
            .replace(/\((?:official|hd|4k|hq|music|video|audio|lyrics?|visualizer|remastered).*?\)/gi, '')
            .replace(/\[(?:official|hd|4k|hq|music|video|audio|lyrics?|visualizer|remastered).*?\]/gi, '')
            .replace(/\b(?:official\s+video|official\s+audio|lyric\s+video|music\s+video)\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    /**
     * Resolve YouTube Video or Playlist metadata (Zero audio fetched from YouTube)
     * @param {string} url
     * @returns {Promise<{ type: string, title?: string, tracks: Array<{ query: string, title: string, artist: string, thumbnail: string|null }> }|null>}
     */
    static async resolveUrl(url) {
        const parsed = this.parseUrl(url);
        if (!parsed) return null;

        // 1. Single YouTube Video
        if (parsed.type === 'video') {
            try {
                const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${parsed.id}&format=json`;
                const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(5000) });
                if (res.ok) {
                    const data = await res.json();
                    const rawTitle = data.title || 'Unknown Title';
                    const artist = data.author_name || 'YouTube Artist';
                    const clean = this.cleanTitle(rawTitle);
                    const thumbnail = data.thumbnail_url || `https://i.ytimg.com/vi/${parsed.id}/hqdefault.jpg`;
                    const query = clean.toLowerCase().includes(artist.toLowerCase()) ? clean : `${artist} - ${clean}`;

                    return {
                        type: 'track',
                        title: clean,
                        tracks: [{
                            query,
                            title: clean,
                            artist,
                            thumbnail
                        }]
                    };
                }
            } catch (err) {
                Logger.warn('YouTube oEmbed resolve error:', err?.message || err);
            }

            return {
                type: 'track',
                title: 'YouTube Video',
                tracks: [{
                    query: `https://www.youtube.com/watch?v=${parsed.id}`,
                    title: 'YouTube Video',
                    artist: 'YouTube',
                    thumbnail: `https://i.ytimg.com/vi/${parsed.id}/hqdefault.jpg`
                }]
            };
        }

        // 2. YouTube Playlist
        if (parsed.type === 'playlist') {
            try {
                const playlistUrl = `https://www.youtube.com/playlist?list=${parsed.id}`;
                const res = await fetch(playlistUrl, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                        'Accept-Language': 'en-US,en;q=0.9'
                    },
                    signal: AbortSignal.timeout(7000),
                });

                if (res.ok) {
                    const html = await res.text();
                    let idx = html.indexOf('ytInitialData = ');
                    if (idx === -1) idx = html.indexOf('var ytInitialData = ');
                    if (idx !== -1) {
                        const start = html.indexOf('{', idx);
                        const end = html.indexOf(';</script>', start);
                        if (start !== -1 && end !== -1) {
                            const data = JSON.parse(html.substring(start, end));
                            const title = data.metadata?.playlistMetadataRenderer?.title || 'YouTube Playlist';
                            const tracks = [];

                            const tabs = data.contents?.twoColumnBrowseResultsRenderer?.tabs;
                            const sectionList = tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents;
                            const itemContents = sectionList?.[0]?.itemSectionRenderer?.contents;

                            if (Array.isArray(itemContents)) {
                                for (const item of itemContents) {
                                    // Modern lockupViewModel
                                    if (item.lockupViewModel?.contentId) {
                                        const model = item.lockupViewModel;
                                        const videoId = model.contentId;
                                        const rawTitle = model.metadata?.lockupMetadataViewModel?.title?.content || 'YouTube Track';
                                        const clean = this.cleanTitle(rawTitle);
                                        const parts = model.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts;
                                        const artist = parts?.[0]?.text?.content || 'YouTube Artist';
                                        const thumbnail = model.contentImage?.thumbnailViewModel?.image?.sources?.[0]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
                                        const query = clean.toLowerCase().includes(artist.toLowerCase()) ? clean : `${artist} - ${clean}`;

                                        tracks.push({ query, title: clean, artist, thumbnail });
                                    }

                                    // Classic playlistVideoListRenderer
                                    if (item.playlistVideoListRenderer?.contents) {
                                        for (const v of item.playlistVideoListRenderer.contents) {
                                            const pvr = v.playlistVideoRenderer;
                                            if (pvr && pvr.videoId) {
                                                const rawTitle = pvr.title?.runs?.[0]?.text || 'YouTube Track';
                                                const clean = this.cleanTitle(rawTitle);
                                                const artist = pvr.shortBylineText?.runs?.[0]?.text || 'YouTube Artist';
                                                const thumbnail = `https://i.ytimg.com/vi/${pvr.videoId}/hqdefault.jpg`;
                                                const query = clean.toLowerCase().includes(artist.toLowerCase()) ? clean : `${artist} - ${clean}`;

                                                tracks.push({ query, title: clean, artist, thumbnail });
                                            }
                                        }
                                    }
                                }
                            }

                            if (tracks.length > 0) {
                                return { type: 'playlist', title, tracks };
                            }
                        }
                    }
                }
            } catch (err) {
                Logger.warn('YouTube Playlist resolve error:', err?.message || err);
            }
        }

        return null;
    }
}

export default YouTubeResolver;
