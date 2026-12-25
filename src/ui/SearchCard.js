import { createCanvas } from 'canvas';
import { formatDuration, truncate } from '../utils/formatters.js';
import {
    FONT_FAMILY,
    FONT_MONO,
    NeoPalette,
    drawNeoBackground,
    drawNeoExtrude,
    drawNeoInset,
    drawLiquidGlassPill,
    drawBrutalistTag,
    drawBrutalistStripes,
    drawNeoImageFrame,
    drawVectorIcon,
    drawFooterBranding,
    safeLoadImage,
} from './CanvasTheme.js';

function drawFallbackTrackArt(ctx, x, y, size) {
    const fb = ctx.createLinearGradient(x, y, x + size, y + size);
    fb.addColorStop(0, '#2B3148');
    fb.addColorStop(1, '#181C2A');
    ctx.fillStyle = fb;
    ctx.fillRect(x, y, size, size);
    drawVectorIcon(ctx, 'music', x + size / 2, y + size / 2, Math.round(size * 0.42), 'rgba(147, 120, 255, 0.78)');
}

/**
 * Generate a Photorealistic Neomorphism + Claymorphism + Neo-Brutalist Canvas Search Card
 * @param {object} options
 * @returns {Promise<Buffer>} PNG image buffer
 */
export async function generateSearchCard({ query, tracks = [], page = 1, pageSize = 5, source = 'ytsearch' }) {
    const WIDTH = 960;
    const totalTracks = tracks.length;
    const totalPages = Math.max(1, Math.ceil(totalTracks / pageSize));
    const currentPage = Math.max(1, Math.min(page, totalPages));

    const startIdx = (currentPage - 1) * pageSize;
    const currentTracks = tracks.slice(startIdx, startIdx + pageSize);
    const maxResults = currentTracks.length;
    const HEIGHT = 158 + maxResults * 76 + 40;

    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    const sourceMeta = {
        ytsearch: { name: 'YouTube', theme: 'coral', shadow: '#E11D48' },
        auto: { name: 'Multi-Source', theme: 'violet', shadow: '#7C5CFF' },
        spsearch: { name: 'Spotify', theme: 'mint', shadow: '#059669' },
        amsearch: { name: 'Apple Music', theme: 'coral', shadow: '#E11D48' },
        scsearch: { name: 'SoundCloud', theme: 'amber', shadow: '#D97706' },
        dzsearch: { name: 'Deezer', theme: 'indigo', shadow: '#4F46E5' },
        bcsearch: { name: 'Bandcamp', theme: 'cyan', shadow: '#0284C7' },
    };
    const meta = sourceMeta[source] || { name: 'YouTube', theme: 'violet', shadow: '#7C5CFF' };

    // Load thumbnails concurrently first so top artwork tints ambient studio reflection
    const thumbs = await Promise.all(
        currentTracks.map(tr => safeLoadImage(tr?.info?.artworkUrl || tr?.info?.thumbnail, 2200))
    );

    // 1. Photorealistic Brushed-Slate Base + Ambient Reflection
    drawNeoBackground(ctx, WIDTH, HEIGHT, {
        leftGlow: 'rgba(124, 92, 255, 0.16)',
        rightGlow: 'rgba(56, 189, 248, 0.14)',
        ambientImg: thumbs.find(Boolean) || null,
    });

    // 2. Top Extruded Neo + Brutalist Header Card
    drawNeoExtrude(ctx, 32, 24, WIDTH - 64, 108, 22, { hardShadow: 4 });

    const badgeText = `${meta.name.toUpperCase()} // SEARCH`;
    const badgeW = Math.max(176, badgeText.length * 8 + 34);
    drawBrutalistTag(ctx, 50, 39, badgeW, 28, badgeText, {
        bgColor: '#F8FAFC',
        textColor: '#090B11',
        shadowColor: meta.shadow,
        fontSize: 10.5,
    });
    drawBrutalistStripes(ctx, 50 + badgeW + 14, 41, WIDTH - 350 - badgeW, 24, 'rgba(255, 255, 255, 0.04)', 8);

    drawNeoInset(ctx, WIDTH - 270, 39, 220, 28, 14);
    ctx.save();
    ctx.font = `bold 11px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textSecondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`PG ${currentPage}/${totalPages}  •  ${totalTracks} RESULTS`, WIDTH - 160, 53.5);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `bold 21px ${FONT_FAMILY}`;
    ctx.fillStyle = NeoPalette.textPrimary;
    ctx.fillText(`Results for: "${truncate(query, 46)}"`, 50, 77);

    ctx.font = `normal 12.5px ${FONT_FAMILY}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.fillText('Select a track from the dropdown menu below to start playing', 50, 105);
    ctx.restore();

    // 3. Render Photorealistic Neo-Brutalist + Clay Result Rows
    const badgeThemes = ['violet', 'cyan', 'mint', 'indigo', 'amber'];
    let itemY = 148;

    for (let i = 0; i < maxResults; i++) {
        const tr = currentTracks[i];
        const globalIndex = startIdx + i + 1;
        const info = tr.info || {};
        const title = truncate(info.title || 'Unknown Title', 44);
        const author = truncate(info.author || 'Unknown Artist', 34);
        const duration = formatDuration(info.length || 0);
        const rowTheme = badgeThemes[i % badgeThemes.length];

        drawNeoExtrude(ctx, 32, itemY, WIDTH - 64, 64, 17, { elevation: 0.78, hardShadow: 3 });

        drawLiquidGlassPill(ctx, 48, itemY + 15, 42, 34, `#${globalIndex}`, rowTheme, {
            fontSize: 12.5,
            mono: true,
        });

        drawNeoImageFrame(ctx, thumbs[i], 104, itemY + 8, 48, 12, drawFallbackTrackArt);

        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `bold 15.5px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textPrimary;
        ctx.fillText(title, 166, itemY + 12);

        ctx.font = `normal 12.5px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.fillText(`by ${author}`, 166, itemY + 35);
        ctx.restore();

        drawLiquidGlassPill(ctx, WIDTH - 140, itemY + 17, 90, 30, duration, 'slate', {
            fontSize: 11,
            icon: 'clock',
            mono: true,
        });

        itemY += 76;
    }

    drawFooterBranding(ctx, WIDTH, HEIGHT, '♪ LYRICFLOW // SEARCH ENGINE', 44, 16);

    return canvas.toBuffer('image/png');
}
