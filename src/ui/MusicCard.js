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
    drawPhotorealisticVinyl,
    drawNeoImageFrame,
    drawVectorIcon,
    safeLoadImage,
} from './CanvasTheme.js';

/**
 * Generate a Photorealistic Neomorphism + Liquid Glassmorphism music player card
 * @param {object} options
 * @returns {Promise<Buffer>} PNG image buffer
 */
export async function generateMusicCard(options = {}) {
    const {
        title = 'Unknown Title',
        author = 'Unknown Artist',
        duration = 0,
        thumbnail = null,
        requester = 'Unknown',
        volume = 80,
        loop = 'off',
        position = 0,
        queueSize = 0,
    } = options;

    const WIDTH = 960;
    const HEIGHT = 330;
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    // Load real album art first so backdrop ambient light reflects its real colors
    const img = await safeLoadImage(thumbnail, 3000);

    // 1. Photorealistic Brushed-Slate Base + Ambient Artwork Wash
    drawNeoBackground(ctx, WIDTH, HEIGHT, {
        leftGlow: 'rgba(124, 92, 255, 0.17)',
        rightGlow: 'rgba(56, 189, 248, 0.15)',
        ambientImg: img,
    });

    // 2. Photorealistic Vinyl Disc (Anisotropic Specular Wedges) + Album Artwork Glass Frame
    drawPhotorealisticVinyl(ctx, 204, 165, 98, 'violet');
    drawNeoImageFrame(ctx, img, 32, 56, 218, 22, (c, x, y, s) => {
        const fb = c.createLinearGradient(x, y, x + s, y + s);
        fb.addColorStop(0, '#2B3148');
        fb.addColorStop(1, '#181C2A');
        c.fillStyle = fb;
        c.fillRect(x, y, s, s);
        drawVectorIcon(c, 'music', x + s / 2, y + s / 2, 72, 'rgba(147, 120, 255, 0.78)');
    });

    // 3. Right Extruded Neumorphic Player Chassis with Brutalist Offset Frame
    const panelX = 324;
    const panelY = 24;
    const panelW = 604;
    const panelH = 282;
    drawNeoExtrude(ctx, panelX, panelY, panelW, panelH, 24, { hardShadow: 4 });

    const contentX = 346;
    const contentW = 560;

    // Top Row: Neo-Brutalist Stamp + Technical Stripes + LyricFlow Liquid Glass Badge
    drawBrutalistTag(ctx, contentX, 42, 134, 27, 'NOW // PLAYING', {
        bgColor: '#F8FAFC',
        textColor: '#090B11',
        shadowColor: '#7C5CFF',
        fontSize: 10.5,
    });
    drawBrutalistStripes(ctx, contentX + 146, 44, 290, 24, 'rgba(255, 255, 255, 0.04)', 8);

    drawLiquidGlassPill(ctx, contentX + contentW - 110, 42, 110, 28, 'LyricFlow', 'slate', {
        fontSize: 11,
        icon: 'music',
    });

    // Track Title & Author
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `bold 24px ${FONT_FAMILY}`;
    ctx.fillStyle = NeoPalette.textPrimary;
    ctx.fillText(truncate(title, 35), contentX, 80);

    ctx.font = `600 14px ${FONT_FAMILY}`;
    ctx.fillStyle = NeoPalette.textSecondary;
    ctx.fillText(`by ${truncate(author, 40)}`, contentX, 113);
    ctx.restore();

    // 4. Waveform Visualizer inside Recessed Neo Trough
    drawWaveformWell(ctx, contentX, 142, contentW, 44, position, duration);

    // 5. Liquid Glass Progress Bar & Monospace Timestamps
    const progress = duration > 0 ? Math.min(position / duration, 1) : 0;
    drawLiquidGlassProgressBar(ctx, contentX, 200, contentW, 10, progress);

    ctx.save();
    ctx.font = `bold 12px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textSecondary;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(formatDuration(position), contentX, 218);

    ctx.textAlign = 'right';
    ctx.fillText(formatDuration(duration), contentX + contentW, 218);
    ctx.restore();

    // 6. Bottom 4 Tactile Liquid Glass Metadata Pills
    const pillY = 252;
    const pillH = 34;

    drawLiquidGlassPill(ctx, contentX, pillY, 94, pillH, `${volume}%`, 'cyan', {
        fontSize: 11.5,
        icon: 'volume',
    });

    const loopLabel = loop === 'track' ? 'Loop: Track' : loop === 'queue' ? 'Loop: Queue' : 'Loop: Off';
    drawLiquidGlassPill(ctx, contentX + 104, pillY, 116, pillH, loopLabel, loop !== 'off' ? 'mint' : 'slate', {
        fontSize: 11.5,
        icon: 'loop',
    });

    drawLiquidGlassPill(ctx, contentX + 230, pillY, 132, pillH, `${queueSize} queued`, 'amber', {
        fontSize: 11.5,
        icon: 'queue',
    });

    drawLiquidGlassPill(ctx, contentX + 372, pillY, 188, pillH, truncate(requester, 15), 'indigo', {
        fontSize: 11.5,
        icon: 'user',
    });

    return canvas.toBuffer('image/png');
}

function drawWaveformWell(ctx, x, y, w, h, position, duration) {
    drawNeoInset(ctx, x, y, w, h, 14);

    const barCount = 46;
    const padX = 14;
    const gap = 4;
    const innerW = w - padX * 2;
    const barW = (innerW - (barCount - 1) * gap) / barCount;
    const progress = duration > 0 ? Math.min(position / duration, 1) : 0.35;
    const activeBars = Math.max(1, Math.round(barCount * progress));

    ctx.save();
    for (let i = 0; i < barCount; i++) {
        const seed = i * 0.44 + position * 0.0018;
        const factor = (Math.sin(seed) + Math.cos(seed * 0.73) + 2) / 4;
        const barH = 6 + factor * (h - 16);
        const bx = x + padX + i * (barW + gap);
        const by = y + (h - barH) / 2;

        if (i < activeBars) {
            const barGrad = ctx.createLinearGradient(bx, by, bx, by + barH);
            barGrad.addColorStop(0, '#A78BFA');
            barGrad.addColorStop(1, '#38BDF8');
            ctx.fillStyle = barGrad;
        } else {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.26)';
        }

        const r = Math.min(barW / 2, 3.5);
        ctx.beginPath();
        ctx.moveTo(bx + r, by);
        ctx.lineTo(bx + barW - r, by);
        ctx.quadraticCurveTo(bx + barW, by, bx + barW, by + r);
        ctx.lineTo(bx + barW, by + barH - r);
        ctx.quadraticCurveTo(bx + barW, by + barH, bx + barW - r, by + barH);
        ctx.lineTo(bx + r, by + barH);
        ctx.quadraticCurveTo(bx, by + barH, bx, by + barH - r);
        ctx.lineTo(bx, by + r);
        ctx.quadraticCurveTo(bx, by, bx + r, by);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}
