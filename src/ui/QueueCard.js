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
    drawLiquidGlassProgressBar,
    drawNeoImageFrame,
    drawVectorIcon,
    safeLoadImage,
} from './CanvasTheme.js';

function drawFallbackTrackArt(ctx, x, y, size) {
    const fb = ctx.createLinearGradient(x, y, x + size, y + size);
    fb.addColorStop(0, '#2B3148');
    fb.addColorStop(1, '#181C2A');
    ctx.fillStyle = fb;
    ctx.fillRect(x, y, size, size);
    drawVectorIcon(ctx, 'music', x + size / 2, y + size / 2, Math.round(size * 0.36), 'rgba(147, 120, 255, 0.78)');
}

/**
 * Generate a standalone Photorealistic Neo-Brutalist + Clay card for queued tracks
 * @param {object} options
 * @returns {Promise<Buffer>} PNG image buffer
 */
export async function generateQueueCard(options = {}) {
    const {
        title = 'Unknown Track',
        author = 'Unknown Artist',
        duration = 0,
        thumbnail = null,
        requester = 'Unknown',
        position = 1,
        estimatedWait = 0,
        totalQueueSize = 1,
    } = options;

    const WIDTH = 920;
    const HEIGHT = 270;
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    const img = await safeLoadImage(thumbnail, 2800);

    drawNeoBackground(ctx, WIDTH, HEIGHT, {
        leftGlow: 'rgba(52, 211, 153, 0.15)',
        rightGlow: 'rgba(124, 92, 255, 0.15)',
        ambientImg: img,
    });

    drawNeoImageFrame(ctx, img, 34, 38, 194, 22, drawFallbackTrackArt);

    const panelX = 254;
    const panelY = 24;
    const panelW = WIDTH - panelX - 28;
    const panelH = HEIGHT - 48;
    drawNeoExtrude(ctx, panelX, panelY, panelW, panelH, 22, { hardShadow: 4 });

    const textX = panelX + 24;

    drawBrutalistTag(ctx, textX, 41, 148, 26, 'ADDED // QUEUE', {
        bgColor: '#F8FAFC',
        textColor: '#090B11',
        shadowColor: '#059669',
        fontSize: 10.5,
    });
    drawBrutalistStripes(ctx, textX + 162, 43, 290, 22, 'rgba(255, 255, 255, 0.04)', 8);

    drawLiquidGlassPill(ctx, panelX + panelW - 146, 41, 122, 26, `Total: ${totalQueueSize}`, 'slate', {
        fontSize: 11,
        mono: true,
    });

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `bold 23px ${FONT_FAMILY}`;
    ctx.fillStyle = NeoPalette.textPrimary;
    ctx.fillText(truncate(title, 36), textX, 80);

    ctx.font = `600 14.5px ${FONT_FAMILY}`;
    ctx.fillStyle = NeoPalette.textSecondary;
    ctx.fillText(`by ${truncate(author, 30)}  •  ${formatDuration(duration)}`, textX, 114);
    ctx.restore();

    drawNeoInset(ctx, textX, 154, panelW - 48, 62, 16);

    const badgeY = 168;
    drawLiquidGlassPill(ctx, textX + 14, badgeY, 138, 34, `POSITION #${position}`, 'violet', {
        fontSize: 11,
        mono: true,
    });

    const waitLabel = position === 1 ? 'Up Next!' : `Wait ~${formatDuration(estimatedWait)}`;
    drawLiquidGlassPill(ctx, textX + 164, badgeY, 152, 34, waitLabel, 'cyan', {
        fontSize: 11.5,
        icon: 'clock',
    });

    drawLiquidGlassPill(ctx, textX + 328, badgeY, panelW - 48 - 342, 34, truncate(requester, 16), 'indigo', {
        fontSize: 11.5,
        icon: 'user',
    });

    return canvas.toBuffer('image/png');
}

/**
 * Generate a Full Queue Shower Canvas Card in Photorealistic Neomorphism + Claymorphism + Brutalism
 * @param {object} queue - Queue manager instance
 * @param {number} [page=1] - Page number (1-indexed)
 * @param {number} [pageSize=5] - Number of tracks per page
 * @returns {Promise<Buffer>} PNG image buffer
 */
export async function generateQueueShowerCard(queue, page = 1, pageSize = 5) {
    const WIDTH = 960;
    const HEIGHT = 540;
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    const totalTracks = queue?.tracks?.length || 0;
    const totalPages = Math.max(Math.ceil(totalTracks / pageSize), 1);
    const currentPage = Math.max(1, Math.min(page, totalPages));

    const npArtUrl = queue?.current?.info?.artworkUrl || queue?.current?.info?.thumbnail || null;
    const npImg = await safeLoadImage(npArtUrl, 2500);

    // 1. Photorealistic Brushed-Slate Base + Ambient Artwork Reflection
    drawNeoBackground(ctx, WIDTH, HEIGHT, {
        leftGlow: 'rgba(124, 92, 255, 0.16)',
        rightGlow: 'rgba(56, 189, 248, 0.14)',
        ambientImg: npImg,
    });

    // 2. Top Header Strip with Brutalist Tag & Monospace Telemetry Pill
    drawBrutalistTag(ctx, 32, 23, 148, 30, 'MUSIC // QUEUE', {
        bgColor: '#F8FAFC',
        textColor: '#090B11',
        shadowColor: '#7C5CFF',
        fontSize: 11,
    });
    drawBrutalistStripes(ctx, 192, 26, 260, 24, 'rgba(255, 255, 255, 0.04)', 8);

    const loopLabel = String(queue?.loop || 'off').toUpperCase();
    const autoLabel = queue?.autoplay ? 'ON' : 'OFF';
    const metaStr = `${totalTracks} TRACKS  •  PG ${currentPage}/${totalPages}  •  LOOP:${loopLabel}  •  AUTO:${autoLabel}`;
    drawNeoInset(ctx, 468, 23, 460, 30, 14);
    ctx.save();
    ctx.font = `bold 11px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textSecondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(metaStr, 468 + 230, 38.5);
    ctx.restore();

    // 3. NOW PLAYING Hero Neo-Brutalist Card
    const npX = 32;
    const npY = 66;
    const npW = WIDTH - 64;
    const npH = 142;
    drawNeoExtrude(ctx, npX, npY, npW, npH, 22, { hardShadow: 4 });

    if (queue?.current?.info) {
        const info = queue.current.info;
        drawNeoImageFrame(ctx, npImg, npX + 18, npY + 15, 112, 16, drawFallbackTrackArt);

        const textX = npX + 150;
        drawLiquidGlassPill(ctx, textX, npY + 14, 128, 24, 'NOW PLAYING', 'cyan', {
            fontSize: 10.5,
            icon: 'play',
        });

        const reqTag = queue.current.requester?.tag || queue.current.requester?.username || 'Unknown';
        drawLiquidGlassPill(ctx, npX + npW - 188, npY + 14, 170, 24, truncate(reqTag, 18), 'slate', {
            fontSize: 10.5,
            icon: 'user',
        });

        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `bold 21px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textPrimary;
        ctx.fillText(truncate(info.title || 'Unknown Title', 44), textX, npY + 46);

        ctx.font = `600 13.5px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textSecondary;
        ctx.fillText(`by ${truncate(info.author || 'Unknown Artist', 42)}`, textX, npY + 75);
        ctx.restore();

        const barW = npW - 172;
        const barY = npY + 104;
        const pos = queue.player?.position || 0;
        const len = info.length || 1;
        const progress = Math.min(pos / len, 1);

        drawLiquidGlassProgressBar(ctx, textX, barY, barW, 8, progress, { showKnob: true });

        ctx.save();
        ctx.font = `bold 11px ${FONT_MONO}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.fillText(formatDuration(pos), textX, barY + 12);
        ctx.textAlign = 'right';
        ctx.fillText(formatDuration(len), textX + barW, barY + 12);
        ctx.restore();
    } else {
        ctx.save();
        ctx.font = `600 15px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Nothing is currently playing', npX + npW / 2, npY + npH / 2);
        ctx.restore();
    }

    // 4. UPCOMING TRACKS Section
    const listY = 222;
    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, totalTracks);
    const upcoming = (queue?.tracks || []).slice(startIdx, endIdx);

    ctx.save();
    ctx.font = `bold 11.5px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const sectionHeading = totalTracks > 0
        ? `UPCOMING // TRACKS [${startIdx + 1}-${endIdx} OF ${totalTracks}]`
        : 'UPCOMING // TRACKS IN QUEUE';
    ctx.fillText(sectionHeading, 36, listY);
    ctx.restore();

    let itemY = 246;
    if (upcoming.length === 0) {
        drawNeoInset(ctx, 32, itemY, WIDTH - 64, 90, 18);
        ctx.save();
        ctx.font = `600 14px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('No upcoming tracks in queue. Add songs using -play or /play!', WIDTH / 2, itemY + 45);
        ctx.restore();
    } else {
        const thumbs = await Promise.all(
            upcoming.map(t => safeLoadImage(t?.info?.artworkUrl || t?.info?.thumbnail, 2200))
        );

        const rowThemes = ['violet', 'cyan', 'indigo', 'mint', 'amber'];
        const rowH = 46;
        const rowStep = 53;

        for (let i = 0; i < upcoming.length; i++) {
            const track = upcoming[i];
            const info = track.info || {};
            const globalIndex = startIdx + i + 1;
            const badgeTheme = rowThemes[i % rowThemes.length];

            drawNeoExtrude(ctx, 32, itemY, WIDTH - 64, rowH, 14, { elevation: 0.72, hardShadow: 2.5 });

            drawLiquidGlassPill(ctx, 44, itemY + 9, 40, 28, `#${globalIndex}`, badgeTheme, {
                fontSize: 11,
                mono: true,
            });

            drawNeoImageFrame(ctx, thumbs[i], 96, itemY + 6, 34, 8, drawFallbackTrackArt);

            ctx.save();
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.font = `bold 14px ${FONT_FAMILY}`;
            ctx.fillStyle = NeoPalette.textPrimary;
            ctx.fillText(truncate(info.title || 'Unknown Title', 44), 144, itemY + 7);

            ctx.font = `normal 11.5px ${FONT_FAMILY}`;
            ctx.fillStyle = NeoPalette.textMuted;
            ctx.fillText(`by ${truncate(info.author || 'Unknown Artist', 34)}`, 144, itemY + 25);
            ctx.restore();

            const reqText = track.requester?.tag || track.requester?.username || '';
            if (reqText) {
                ctx.save();
                ctx.font = `600 11px ${FONT_FAMILY}`;
                ctx.fillStyle = NeoPalette.textSecondary;
                ctx.textAlign = 'right';
                ctx.textBaseline = 'middle';
                ctx.fillText(truncate(reqText, 18), WIDTH - 134, itemY + rowH / 2);
                ctx.restore();
            }

            drawLiquidGlassPill(ctx, WIDTH - 118, itemY + 9, 72, 28, formatDuration(info.length), 'slate', {
                fontSize: 11,
                mono: true,
            });

            itemY += rowStep;
        }
    }

    return canvas.toBuffer('image/png');
}
