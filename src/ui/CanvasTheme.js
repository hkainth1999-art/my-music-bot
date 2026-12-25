import { createCanvas, loadImage } from 'canvas';

export const FONT_FAMILY = '"Segoe UI", "DejaVu Sans", "Liberation Sans", "Noto Sans", Arial, sans-serif';
export const FONT_MONO = '"Consolas", "DejaVu Sans Mono", "Liberation Mono", "Courier New", monospace';

/**
 * Photorealistic Studio Obsidian / Slate Neomorphic Color Tokens
 */
export const NeoPalette = {
    bgTop: '#10131E',
    bgMid: '#161A28',
    bgBot: '#0C0E16',
    surfaceTop: '#1E2436',
    surfaceBot: '#141824',
    insetTop: '#0B0D15',
    insetBot: '#121622',
    shadowDark: 'rgba(2, 3, 7, 0.94)',
    shadowContact: 'rgba(1, 2, 5, 0.85)',
    shadowLight: 'rgba(180, 205, 255, 0.12)',
    brutalInk: '#06080E',
    brutalBorder: 'rgba(255, 255, 255, 0.12)',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    textDim: 'rgba(148, 163, 184, 0.68)',
};

/**
 * Liquid Glassmorphism & Optical Water Colorways
 * Translucent liquid refraction layers, caustic glows, and crystalline specular highlights
 */
export const GlassThemes = {
    violet: {
        name: 'violet',
        glassBg: 'rgba(124, 92, 255, 0.15)',
        glassFrost: 'rgba(18, 16, 36, 0.72)',
        rimLight: 'rgba(216, 195, 255, 0.75)',
        rimDark: 'rgba(10, 6, 28, 0.75)',
        glow: 'rgba(139, 92, 246, 0.42)',
        caustic: 'rgba(196, 181, 253, 0.22)',
        accent: '#8B5CF6',
        accentLight: '#A78BFA',
        waterWave: 'rgba(139, 92, 246, 0.18)',
        text: '#FFFFFF',
    },
    cyan: {
        name: 'cyan',
        glassBg: 'rgba(56, 189, 248, 0.15)',
        glassFrost: 'rgba(10, 24, 40, 0.72)',
        rimLight: 'rgba(186, 230, 253, 0.75)',
        rimDark: 'rgba(3, 18, 32, 0.75)',
        glow: 'rgba(56, 189, 248, 0.42)',
        caustic: 'rgba(125, 211, 252, 0.24)',
        accent: '#38BDF8',
        accentLight: '#7DD3FC',
        waterWave: 'rgba(56, 189, 248, 0.18)',
        text: '#FFFFFF',
    },
    mint: {
        name: 'mint',
        glassBg: 'rgba(52, 211, 153, 0.15)',
        glassFrost: 'rgba(8, 28, 22, 0.72)',
        rimLight: 'rgba(167, 243, 208, 0.75)',
        rimDark: 'rgba(3, 22, 16, 0.75)',
        glow: 'rgba(52, 211, 153, 0.42)',
        caustic: 'rgba(110, 231, 183, 0.22)',
        accent: '#34D399',
        accentLight: '#6EE7B7',
        waterWave: 'rgba(52, 211, 153, 0.18)',
        text: '#FFFFFF',
    },
    coral: {
        name: 'coral',
        glassBg: 'rgba(244, 63, 94, 0.15)',
        glassFrost: 'rgba(36, 12, 20, 0.72)',
        rimLight: 'rgba(254, 205, 211, 0.75)',
        rimDark: 'rgba(30, 4, 12, 0.75)',
        glow: 'rgba(244, 63, 94, 0.42)',
        caustic: 'rgba(253, 164, 175, 0.22)',
        accent: '#FB7185',
        accentLight: '#FDA4AF',
        waterWave: 'rgba(244, 63, 94, 0.18)',
        text: '#FFFFFF',
    },
    amber: {
        name: 'amber',
        glassBg: 'rgba(245, 158, 11, 0.15)',
        glassFrost: 'rgba(36, 22, 10, 0.72)',
        rimLight: 'rgba(254, 240, 138, 0.75)',
        rimDark: 'rgba(32, 16, 2, 0.75)',
        glow: 'rgba(245, 158, 11, 0.42)',
        caustic: 'rgba(252, 211, 77, 0.24)',
        accent: '#F59E0B',
        accentLight: '#FCD34D',
        waterWave: 'rgba(245, 158, 11, 0.18)',
        text: '#FFFFFF',
    },
    indigo: {
        name: 'indigo',
        glassBg: 'rgba(99, 102, 241, 0.15)',
        glassFrost: 'rgba(14, 18, 42, 0.72)',
        rimLight: 'rgba(199, 210, 254, 0.75)',
        rimDark: 'rgba(10, 12, 34, 0.75)',
        glow: 'rgba(99, 102, 241, 0.42)',
        caustic: 'rgba(165, 180, 252, 0.22)',
        accent: '#6366F1',
        accentLight: '#A5B4FC',
        waterWave: 'rgba(99, 102, 241, 0.18)',
        text: '#FFFFFF',
    },
    pearl: {
        name: 'pearl',
        glassBg: 'rgba(255, 255, 255, 0.12)',
        glassFrost: 'rgba(24, 30, 44, 0.76)',
        rimLight: 'rgba(255, 255, 255, 0.88)',
        rimDark: 'rgba(8, 10, 16, 0.75)',
        glow: 'rgba(255, 255, 255, 0.28)',
        caustic: 'rgba(255, 255, 255, 0.28)',
        accent: '#E2E8F0',
        accentLight: '#FFFFFF',
        waterWave: 'rgba(255, 255, 255, 0.14)',
        text: '#FFFFFF',
    },
    slate: {
        name: 'slate',
        glassBg: 'rgba(148, 163, 184, 0.10)',
        glassFrost: 'rgba(18, 22, 34, 0.76)',
        rimLight: 'rgba(226, 232, 240, 0.50)',
        rimDark: 'rgba(8, 10, 16, 0.75)',
        glow: 'rgba(148, 163, 184, 0.22)',
        caustic: 'rgba(203, 213, 225, 0.18)',
        accent: '#94A3B8',
        accentLight: '#CBD5E1',
        waterWave: 'rgba(148, 163, 184, 0.12)',
        text: '#E2E8F0',
    },
};

// Backwards-compatibility aliases for any existing callers
export const ClayThemes = GlassThemes;

export function resolveGlassTheme(theme = 'violet') {
    if (typeof theme === 'string') {
        return GlassThemes[theme] || GlassThemes.violet;
    }
    return { ...GlassThemes.violet, ...theme };
}

export const resolveClayTheme = resolveGlassTheme;

// ─── Procedural Surface Micro-Grain Tile (cached) ─────────────────────────
let cachedNoiseCanvas = null;

function getNoiseCanvas() {
    if (cachedNoiseCanvas) return cachedNoiseCanvas;
    const size = 128;
    const nc = createCanvas(size, size);
    const nctx = nc.getContext('2d');
    const imgData = nctx.createImageData(size, size);
    const data = imgData.data;

    let seed = 133742;
    for (let i = 0; i < data.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const val = (seed >>> 24) & 0xff;
        data[i] = val;
        data[i + 1] = val;
        data[i + 2] = val;
        data[i + 3] = val > 128 ? 8 : 5;
    }
    nctx.putImageData(imgData, 0, 0);
    cachedNoiseCanvas = nc;
    return cachedNoiseCanvas;
}

// ─── Remote Image Cache & Discord CDN Normalizer ─────────────────────────
const imageCache = new Map();
const IMAGE_CACHE_TTL_MS = 10 * 60 * 1000;

export function normalizeImageUrl(url, preferredSize = 512) {
    if (!url || typeof url !== 'string') return null;
    try {
        const parsed = new URL(url);
        if (
            parsed.hostname.includes('discordapp.com') ||
            parsed.hostname.includes('discordapp.net') ||
            parsed.hostname.includes('discord.com')
        ) {
            parsed.pathname = parsed.pathname.replace(/\.(webp|gif)$/i, '.png');
            if (parsed.searchParams.get('format')?.toLowerCase() === 'webp') {
                parsed.searchParams.set('format', 'png');
            }
            if (!parsed.searchParams.has('size')) {
                parsed.searchParams.set('size', String(preferredSize));
            }
            return parsed.toString();
        }
        return url;
    } catch {
        return url;
    }
}

export async function safeLoadImage(url, timeoutMs = 3500) {
    const normalized = normalizeImageUrl(url);
    if (!normalized) return null;

    const cached = imageCache.get(normalized);
    if (cached && (Date.now() - cached.ts) < IMAGE_CACHE_TTL_MS) {
        return cached.img;
    }

    try {
        const response = await fetch(normalized, {
            headers: {
                'User-Agent': 'LyricFlow-CanvasRenderer/2.0',
                'Accept': 'image/png,image/jpeg,image/*,*/*;q=0.8',
            },
            signal: AbortSignal.timeout(timeoutMs),
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const arrayBuf = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        const img = await loadImage(buffer);

        if (imageCache.size >= 60) {
            const oldestKey = imageCache.keys().next().value;
            imageCache.delete(oldestKey);
        }
        imageCache.set(normalized, { img, ts: Date.now() });
        return img;
    } catch {
        if (normalized.startsWith('data:')) {
            try {
                return await loadImage(normalized);
            } catch {
                return null;
            }
        }
        return null;
    }
}

export function getDiscordDefaultAvatarUrl(userId) {
    try {
        const index = Number((BigInt(userId) >> 22n) % 6n);
        return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
    } catch {
        return 'https://cdn.discordapp.com/embed/avatars/0.png';
    }
}

export function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

export function drawInnerShadow(ctx, x, y, w, h, r, color, ox, oy, blur, strokeWidth = 14) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, r);
    ctx.clip();

    const pad = strokeWidth / 2 + 1;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = ox;
    ctx.shadowOffsetY = oy;
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeWidth;
    roundRectPath(ctx, x - pad, y - pad, w + pad * 2, h + pad * 2, r + pad);
    ctx.stroke();
    ctx.restore();
}

export function drawCircleInnerShadow(ctx, cx, cy, radius, color, ox, oy, blur, strokeWidth = 14) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    const pad = strokeWidth / 2 + 1;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = ox;
    ctx.shadowOffsetY = oy;
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeWidth;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + pad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

/**
 * Procedural Optical Caustic Waves & Fluid Water Ripples Texture
 * Simulates sunlight caustic patterns refracting through fluid/water surface
 */
export function drawWaterWaveTexture(ctx, x, y, w, h, options = {}) {
    const {
        primaryColor = 'rgba(56, 189, 248, 0.16)',
        secondaryColor = 'rgba(139, 92, 246, 0.12)',
        highlightColor = 'rgba(255, 255, 255, 0.20)',
        waveCount = 4,
        speedFactor = 1,
    } = options;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // 1. Organic Fluid Caustic Gradient Blobs
    const r1 = Math.max(w * 0.45, 120);
    const g1 = ctx.createRadialGradient(x + w * 0.25, y + h * 0.35, 10, x + w * 0.25, y + h * 0.35, r1);
    g1.addColorStop(0, primaryColor);
    g1.addColorStop(0.6, 'rgba(56, 189, 248, 0.04)');
    g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(x, y, w, h);

    const r2 = Math.max(w * 0.5, 140);
    const g2 = ctx.createRadialGradient(x + w * 0.78, y + h * 0.75, 10, x + w * 0.78, y + h * 0.75, r2);
    g2.addColorStop(0, secondaryColor);
    g2.addColorStop(0.6, 'rgba(139, 92, 246, 0.03)');
    g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(x, y, w, h);

    // 2. Procedural Sinusoidal Water Wave Ribbons with Specular Refraction Edges
    const stepY = h / (waveCount + 1);
    for (let i = 1; i <= waveCount; i++) {
        const baseY = y + stepY * i;
        const amp = 8 + (i % 3) * 5;
        const freq = 0.012 + (i * 0.003) * speedFactor;
        const phase = i * 1.35;

        // Wave ribbon path
        ctx.beginPath();
        ctx.moveTo(x, baseY + Math.sin(phase) * amp);
        for (let px = x; px <= x + w; px += 16) {
            const py = baseY + Math.sin(px * freq + phase) * amp + Math.cos(px * freq * 0.5) * (amp * 0.4);
            ctx.lineTo(px, py);
        }

        // Luminous caustic highlight stroke
        ctx.strokeStyle = i % 2 === 0 ? highlightColor : primaryColor;
        ctx.lineWidth = 1.25 + (i % 2) * 0.5;
        ctx.stroke();

        // Secondary soft caustic dispersion line
        ctx.beginPath();
        ctx.moveTo(x, baseY + 6 + Math.sin(phase + 0.5) * amp);
        for (let px = x; px <= x + w; px += 24) {
            const py = baseY + 6 + Math.sin(px * freq + phase + 0.5) * amp;
            ctx.lineTo(px, py);
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // 3. Subtle Liquid Droplet / Caustic Ring Flares
    const flareCenters = [
        { cx: x + w * 0.35, cy: y + h * 0.3, rad: Math.min(w, h) * 0.18 },
        { cx: x + w * 0.82, cy: y + h * 0.65, rad: Math.min(w, h) * 0.22 },
    ];
    for (const fc of flareCenters) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(fc.cx, fc.cy, fc.rad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
        ctx.beginPath();
        ctx.arc(fc.cx, fc.cy, fc.rad * 0.6, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.restore();
}

/**
 * Draw studio satin obsidian neomorphic background with ambient image wash,
 * fluid water caustics, and subtle architectural frame
 */
export function drawNeoBackground(ctx, width, height, options = {}) {
    const {
        leftGlow = 'rgba(124, 92, 255, 0.18)',
        rightGlow = 'rgba(56, 189, 248, 0.15)',
        ambientImg = null,
        showHardware = true,
        enableWater = true,
    } = options;

    // 1. Deep Obsidian Base Gradient
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, NeoPalette.bgTop);
    bg.addColorStop(0.5, NeoPalette.bgMid);
    bg.addColorStop(1, NeoPalette.bgBot);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // 2. Ambient Image Reflection Infusion
    if (ambientImg) {
        ctx.save();
        ctx.globalAlpha = 0.13;
        const scale = Math.max(width / ambientImg.width, height / ambientImg.height);
        const dw = ambientImg.width * scale;
        const dh = ambientImg.height * scale;
        ctx.drawImage(ambientImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
        ctx.restore();

        const vignette = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.08, width * 0.5, height * 0.5, width * 0.68);
        vignette.addColorStop(0, 'rgba(16, 20, 32, 0.55)');
        vignette.addColorStop(1, 'rgba(10, 12, 20, 0.92)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, width, height);
    }

    // 3. Fluid Optical Caustic Flow Waves
    if (enableWater) {
        drawWaterWaveTexture(ctx, 0, 0, width, height, {
            primaryColor: 'rgba(56, 189, 248, 0.10)',
            secondaryColor: 'rgba(139, 92, 246, 0.08)',
            highlightColor: 'rgba(255, 255, 255, 0.14)',
            waveCount: 5,
        });
    }

    // 4. Studio Key Glows
    const g1 = ctx.createRadialGradient(width * 0.16, height * 0.2, 10, width * 0.16, height * 0.2, width * 0.5);
    g1.addColorStop(0, leftGlow);
    g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, width, height);

    const g2 = ctx.createRadialGradient(width * 0.85, height * 0.82, 10, width * 0.85, height * 0.82, width * 0.5);
    g2.addColorStop(0, rightGlow);
    g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, width, height);

    // 5. Subtle Technical Grid Lines
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.lineWidth = 1;
    for (let x = 48; x < width; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
    }
    for (let y = 48; y < height; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }
    ctx.restore();

    // 6. Micro-Grain Texture
    const noise = getNoiseCanvas();
    const pattern = ctx.createPattern(noise, 'repeat');
    if (pattern) {
        ctx.save();
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
    }

    // 7. Beveled Architectural Rim
    ctx.save();
    ctx.strokeStyle = NeoPalette.brutalInk;
    ctx.lineWidth = 3;
    roundRectPath(ctx, 6, 6, width - 12, height - 12, 24);
    ctx.stroke();

    const outerRim = ctx.createLinearGradient(0, 0, width, height);
    outerRim.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
    outerRim.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)');
    outerRim.addColorStop(1, 'rgba(0, 0, 0, 0.40)');
    ctx.strokeStyle = outerRim;
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, 9, 9, width - 18, height - 18, 22);
    ctx.stroke();
    ctx.restore();

    if (showHardware) {
        drawHardwarePin(ctx, 20, 20, 4.2);
        drawHardwarePin(ctx, width - 20, 20, 4.2);
        drawHardwarePin(ctx, 20, height - 20, 4.2);
        drawHardwarePin(ctx, width - 20, height - 20, 4.2);
    }
}

export function drawHardwarePin(ctx, cx, cy, r = 4.5) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(4, 6, 10, 0.85)';
    ctx.fill();

    const headGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    headGrad.addColorStop(0, '#64748B');
    headGrad.addColorStop(0.5, '#334155');
    headGrad.addColorStop(1, '#1E293B');
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = headGrad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(5, 7, 12, 0.85)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy - r * 0.35);
    ctx.lineTo(cx + r * 0.55, cy + r * 0.35);
    ctx.stroke();
    ctx.restore();
}

/**
 * Draw photorealistic extruded Neumorphic chassis card
 */
export function drawNeoExtrude(ctx, x, y, w, h, r = 20, opts = {}) {
    const {
        topColor = NeoPalette.surfaceTop,
        botColor = NeoPalette.surfaceBot,
        elevation = 1,
        brutalBorder = true,
        hardShadow = 0,
    } = opts;

    const dOff = 8 * elevation;
    const lOff = -5 * elevation;
    const blur = 18 * elevation;

    if (hardShadow > 0) {
        ctx.save();
        ctx.fillStyle = NeoPalette.brutalInk;
        roundRectPath(ctx, x + hardShadow, y + hardShadow, w, h, r);
        ctx.fill();
        ctx.restore();
    }

    ctx.save();
    ctx.shadowColor = NeoPalette.shadowContact;
    ctx.shadowBlur = 6 * elevation;
    ctx.shadowOffsetX = 2 * elevation;
    ctx.shadowOffsetY = 3 * elevation;
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = botColor;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = NeoPalette.shadowDark;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = dOff;
    ctx.shadowOffsetY = dOff;
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = botColor;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = NeoPalette.shadowLight;
    ctx.shadowBlur = blur * 0.85;
    ctx.shadowOffsetX = lOff;
    ctx.shadowOffsetY = lOff;
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.55, '#1C2130');
    grad.addColorStop(1, botColor);
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    drawInnerShadow(ctx, x, y, w, h, r, 'rgba(255, 255, 255, 0.08)', 2, 2, 6, 8);

    ctx.save();
    if (brutalBorder) {
        ctx.strokeStyle = 'rgba(6, 8, 14, 0.85)';
        ctx.lineWidth = 1.6;
        roundRectPath(ctx, x, y, w, h, r);
        ctx.stroke();
    }

    const rim = ctx.createLinearGradient(x, y, x + w, y + h);
    rim.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    rim.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)');
    rim.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1;
    roundRectPath(ctx, x + 1, y + 1, w - 2, h - 2, Math.max(0, r - 1));
    ctx.stroke();
    ctx.restore();
}

/**
 * Draw carved Neumorphic recessed well
 */
export function drawNeoInset(ctx, x, y, w, h, r = 16, opts = {}) {
    const {
        topColor = NeoPalette.insetTop,
        botColor = NeoPalette.insetBot,
    } = opts;

    ctx.save();
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, botColor);
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    drawInnerShadow(ctx, x, y, w, h, r, 'rgba(2, 4, 10, 0.94)', 4, 5, 10, 12);
    drawInnerShadow(ctx, x, y, w, h, r, 'rgba(180, 205, 255, 0.11)', -3, -3, 8, 10);

    ctx.save();
    const rim = ctx.createLinearGradient(x, y, x + w, y + h);
    rim.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    rim.addColorStop(0.6, 'rgba(255, 255, 255, 0.01)');
    rim.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
    ctx.stroke();
    ctx.restore();
}

export function drawNeoCircle(ctx, cx, cy, radius, inset = false) {
    if (inset) {
        ctx.save();
        const grad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
        grad.addColorStop(0, NeoPalette.insetTop);
        grad.addColorStop(1, NeoPalette.insetBot);
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();

        drawCircleInnerShadow(ctx, cx, cy, radius, 'rgba(2, 4, 10, 0.95)', 5, 5, 11, 14);
        drawCircleInnerShadow(ctx, cx, cy, radius, 'rgba(190, 210, 255, 0.12)', -4, -4, 9, 10);

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, radius - 0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return;
    }

    ctx.save();
    ctx.shadowColor = NeoPalette.shadowDark;
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = NeoPalette.surfaceBot;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = NeoPalette.shadowLight;
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = -5;
    ctx.shadowOffsetY = -5;
    const grad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    grad.addColorStop(0, NeoPalette.surfaceTop);
    grad.addColorStop(1, NeoPalette.surfaceBot);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    drawCircleInnerShadow(ctx, cx, cy, radius, 'rgba(255, 255, 255, 0.09)', 2, 2, 6, 8);
}

/**
 * ─── LIQUID GLASSMORPHISM ENGINE ──────────────────────────────────────────
 * High-translucency frosted glass, optical liquid caustics, and specular water reflections
 */

/**
 * Draw a Photorealistic Liquid Glass Surface (Replacing Clay Surface)
 * Features translucent frosted glass, internal water caustics, and razor-sharp specular meniscus
 */
export function drawLiquidGlassSurface(ctx, x, y, w, h, r = 18, themeOrOpts = 'violet', opts = {}) {
    const theme = resolveGlassTheme(themeOrOpts);
    const radius = Math.min(r, w / 2, h / 2);
    const {
        elevation = 1,
        waterTexture = true,
        glassAlpha = 1,
        borderWidth = 1.3,
    } = opts;

    // 1. Soft Physical Occlusion Drop Shadow
    ctx.save();
    ctx.shadowColor = 'rgba(2, 4, 10, 0.55)';
    ctx.shadowBlur = 14 * elevation;
    ctx.shadowOffsetX = 3 * elevation;
    ctx.shadowOffsetY = 6 * elevation;
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.fillStyle = 'rgba(10, 14, 24, 0.45)';
    ctx.fill();
    ctx.restore();

    // 2. Liquid Glass Frost Body (Translucent base with subtle dark refraction)
    ctx.save();
    ctx.globalAlpha = glassAlpha;
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.fillStyle = theme.glassFrost;
    ctx.fill();

    // 3. Optional Internal Water Caustic Wave Texture
    if (waterTexture) {
        drawWaterWaveTexture(ctx, x, y, w, h, {
            primaryColor: theme.waterWave,
            secondaryColor: 'rgba(255, 255, 255, 0.05)',
            highlightColor: 'rgba(255, 255, 255, 0.16)',
            waveCount: 3,
        });
    }

    // 4. Multi-Layer Liquid Glass Gradient Wash
    const glassWash = ctx.createLinearGradient(x, y, x + w * 0.8, y + h);
    glassWash.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    glassWash.addColorStop(0.3, theme.glassBg);
    glassWash.addColorStop(0.7, 'rgba(255, 255, 255, 0.02)');
    glassWash.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.fillStyle = glassWash;
    ctx.fill();

    // 5. Specular Optical Meniscus Sweep (Simulates curved glass/water reflection lens)
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.clip();

    const sweepH = Math.min(h * 0.48, 48);
    const sweep = ctx.createLinearGradient(x, y, x, y + sweepH);
    sweep.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    sweep.addColorStop(0.35, 'rgba(255, 255, 255, 0.12)');
    sweep.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(x, y, w, sweepH);

    // Diagonal Caustic Light Wedge
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.65, y);
    ctx.lineTo(x, y + Math.min(h, 90));
    ctx.closePath();
    const wedge = ctx.createLinearGradient(x, y, x + w * 0.45, y + 45);
    wedge.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    wedge.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = wedge;
    ctx.fill();
    ctx.restore();

    // 6. Liquid Inner Caustic Glow
    drawInnerShadow(ctx, x, y, w, h, radius, theme.glow, 0, 2, 8, 6);
    drawInnerShadow(ctx, x, y, w, h, radius, 'rgba(255, 255, 255, 0.22)', 1.5, 1.5, 4, 4);

    // 7. Dual Razor-Sharp Optical Refraction Rim
    ctx.save();
    const rimGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    rimGrad.addColorStop(0, theme.rimLight);
    rimGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
    rimGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0.08)');
    rimGrad.addColorStop(1, theme.rimDark);
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = borderWidth;
    roundRectPath(ctx, x + 0.6, y + 0.6, w - 1.2, h - 1.2, Math.max(0, radius - 0.6));
    ctx.stroke();
    ctx.restore();

    return theme;
}

// Backwards compatibility alias
export const drawClaySurface = drawLiquidGlassSurface;

/**
 * Draw a Sleek Liquid Glass Pill Badge
 */
export function drawLiquidGlassPill(ctx, x, y, w, h, text, themeName = 'slate', opts = {}) {
    const {
        fontSize = 11.5,
        icon = null,
        align = 'center',
        paddingX = 12,
        mono = false,
        borderWidth = 1.2,
    } = opts;

    const theme = drawLiquidGlassSurface(ctx, x, y, w, h, h / 2, themeName, {
        waterTexture: false,
        borderWidth,
    });
    const cy = y + h / 2;

    ctx.save();
    ctx.font = `bold ${fontSize}px ${mono ? FONT_MONO : FONT_FAMILY}`;
    ctx.fillStyle = theme.text;
    ctx.textBaseline = 'middle';

    if (icon) {
        const iconSize = Math.max(10, fontSize + 1);
        if (align === 'center') {
            const textWidth = ctx.measureText(text).width;
            const gap = 7;
            const totalW = iconSize + gap + textWidth;
            const startX = x + (w - totalW) / 2;
            drawVectorIcon(ctx, icon, startX + iconSize / 2, cy, iconSize, theme.accentLight || theme.text);
            ctx.textAlign = 'left';
            ctx.fillText(text, startX + iconSize + gap, cy + 0.5);
        } else {
            drawVectorIcon(ctx, icon, x + paddingX + iconSize / 2, cy, iconSize, theme.accentLight || theme.text);
            ctx.textAlign = 'left';
            ctx.fillText(text, x + paddingX + iconSize + 7, cy + 0.5);
        }
    } else if (align === 'center') {
        ctx.textAlign = 'center';
        ctx.fillText(text, x + w / 2, cy + 0.5);
    } else {
        ctx.textAlign = 'left';
        ctx.fillText(text, x + paddingX, cy + 0.5);
    }

    ctx.restore();
    return theme;
}

// Backwards compatibility alias
export const drawClayPill = drawLiquidGlassPill;

/**
 * Draw a Circular Liquid Glass Droplet Lens / Button
 */
export function drawLiquidGlassCircle(ctx, cx, cy, radius, themeOrOpts = 'violet') {
    const theme = resolveGlassTheme(themeOrOpts);

    ctx.save();
    ctx.shadowColor = 'rgba(2, 4, 10, 0.55)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = theme.glassFrost;
    ctx.fill();
    ctx.restore();

    ctx.save();
    const g = ctx.createRadialGradient(cx - radius * 0.35, cy - radius * 0.35, 2, cx, cy, radius);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.40)');
    g.addColorStop(0.45, theme.glassBg);
    g.addColorStop(1, 'rgba(0, 0, 0, 0.30)');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();

    drawCircleInnerShadow(ctx, cx, cy, radius, theme.glow, 0, 2, 7, 5);
    drawCircleInnerShadow(ctx, cx, cy, radius, 'rgba(255, 255, 255, 0.35)', 2, 2, 4, 3);

    const rim = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    rim.addColorStop(0, theme.rimLight);
    rim.addColorStop(0.5, 'rgba(255, 255, 255, 0.15)');
    rim.addColorStop(1, theme.rimDark);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    return theme;
}

export const drawClayCircle = drawLiquidGlassCircle;

/**
 * Draw Liquid Glass Progress Bar with Fluid Stream Fill
 */
export function drawLiquidGlassProgressBar(ctx, x, y, w, h, progressRatio, opts = {}) {
    const {
        showKnob = true,
        fillTheme = 'cyan',
        fillLeft = '#38BDF8',
        fillRight = '#8B5CF6',
    } = opts;

    const clamped = Math.max(0, Math.min(1, Number.isFinite(progressRatio) ? progressRatio : 0));
    const r = h / 2;

    drawNeoInset(ctx, x, y, w, h, r);

    const fillW = clamped > 0 ? Math.max(h + 2, w * clamped) : 0;
    const clampedFillW = Math.min(w - 2, fillW);

    if (clampedFillW > 0) {
        ctx.save();
        roundRectPath(ctx, x + 1, y + 1, clampedFillW, h - 2, (h - 2) / 2);
        ctx.clip();

        const grad = ctx.createLinearGradient(x, y, x + clampedFillW, y);
        grad.addColorStop(0, fillLeft);
        grad.addColorStop(1, fillRight);
        ctx.fillStyle = grad;
        ctx.fillRect(x + 1, y + 1, clampedFillW, h - 2);

        // Fluid specular gloss highlight along top of stream
        const sheen = ctx.createLinearGradient(x, y + 1, x, y + (h - 2) * 0.55);
        sheen.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
        sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(x + 1, y + 1, clampedFillW, (h - 2) * 0.55);

        ctx.restore();
    }

    if (showKnob) {
        const knobX = Math.max(x + h / 2, Math.min(x + w - h / 2, x + clampedFillW));
        const knobY = y + h / 2;
        const knobR = Math.max(7, h * 0.68);
        drawLiquidGlassCircle(ctx, knobX, knobY, knobR, fillTheme);

        ctx.save();
        ctx.beginPath();
        ctx.arc(knobX, knobY, Math.max(2.5, knobR * 0.36), 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.restore();
    }
}

export const drawClayProgressBar = drawLiquidGlassProgressBar;

/**
 * Draw Neo-Brutalist architectural tag
 */
export function drawBrutalistTag(ctx, x, y, w, h, text, opts = {}) {
    const {
        bgColor = '#F8FAFC',
        textColor = '#06080E',
        shadowColor = '#8B5CF6',
        borderColor = '#06080E',
        radius = 8,
        offset = 3,
        fontSize = 10.5,
        mono = true,
    } = opts;

    ctx.save();
    ctx.fillStyle = shadowColor;
    roundRectPath(ctx, x + offset, y + offset, w, h, radius);
    ctx.fill();

    ctx.fillStyle = bgColor;
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.fill();

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.stroke();

    ctx.font = `bold ${fontSize}px ${mono ? FONT_MONO : FONT_FAMILY}`;
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
}

export function drawBrutalistStripes(ctx, x, y, w, h, color = 'rgba(255, 255, 255, 0.06)', radius = 6) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.clip();

    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (let sx = x - h; sx < x + w + h; sx += 9) {
        ctx.beginPath();
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + h, y);
        ctx.stroke();
    }
    ctx.restore();
}

/**
 * Draw photorealistic spinning vinyl disc with light wedges & spindle
 */
export function drawPhotorealisticVinyl(ctx, vinylX, vinylY, vinylR, hubTheme = 'violet') {
    drawNeoCircle(ctx, vinylX, vinylY, vinylR + 8, true);

    ctx.save();
    const vinylGrad = ctx.createRadialGradient(vinylX, vinylY, 8, vinylX, vinylY, vinylR);
    vinylGrad.addColorStop(0, '#090B10');
    vinylGrad.addColorStop(0.35, '#161A26');
    vinylGrad.addColorStop(0.75, '#0E1018');
    vinylGrad.addColorStop(0.95, '#1A1E2C');
    vinylGrad.addColorStop(1, '#06070B');
    ctx.beginPath();
    ctx.arc(vinylX, vinylY, vinylR, 0, Math.PI * 2);
    ctx.fillStyle = vinylGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(vinylX, vinylY, vinylR, 0, Math.PI * 2);
    ctx.clip();

    const drawSpecularWedge = (angleStart, angleEnd, alpha) => {
        ctx.beginPath();
        ctx.moveTo(vinylX, vinylY);
        ctx.arc(vinylX, vinylY, vinylR, angleStart, angleEnd);
        ctx.closePath();
        const wg = ctx.createRadialGradient(vinylX, vinylY, vinylR * 0.25, vinylX, vinylY, vinylR);
        wg.addColorStop(0, 'rgba(255, 255, 255, 0)');
        wg.addColorStop(0.55, `rgba(215, 230, 255, ${alpha})`);
        wg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = wg;
        ctx.fill();
    };
    drawSpecularWedge(-0.65, -0.15, 0.14);
    drawSpecularWedge(Math.PI - 0.65, Math.PI - 0.15, 0.11);

    for (let r = 36; r < vinylR - 5; r += 5) {
        ctx.strokeStyle = r % 10 === 0 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(vinylX, vinylY, r, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(vinylX, vinylY, vinylR - 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawLiquidGlassCircle(ctx, vinylX, vinylY, 31, hubTheme);
    drawNeoCircle(ctx, vinylX, vinylY, 9, true);

    ctx.save();
    const pinGrad = ctx.createLinearGradient(vinylX - 4, vinylY - 4, vinylX + 4, vinylY + 4);
    pinGrad.addColorStop(0, '#E2E8F0');
    pinGrad.addColorStop(1, '#475569');
    ctx.beginPath();
    ctx.arc(vinylX, vinylY, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = pinGrad;
    ctx.fill();
    ctx.restore();
}

/**
 * Draw rounded image inside bezel with optical glass reflection
 */
export function drawNeoImageFrame(ctx, img, x, y, size, radius = 18, fallbackDraw = null) {
    drawNeoExtrude(ctx, x - 4, y - 4, size + 8, size + 8, radius + 4, { hardShadow: 3 });

    ctx.save();
    roundRectPath(ctx, x, y, size, size, radius);
    ctx.clip();

    if (img) {
        const scale = Math.max(size / img.width, size / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
    } else if (fallbackDraw) {
        fallbackDraw(ctx, x, y, size);
    } else {
        const fb = ctx.createLinearGradient(x, y, x + size, y + size);
        fb.addColorStop(0, '#262C3E');
        fb.addColorStop(1, '#141722');
        ctx.fillStyle = fb;
        ctx.fillRect(x, y, size, size);
    }

    const glass = ctx.createLinearGradient(x, y, x + size * 0.72, y + size * 0.55);
    glass.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    glass.addColorStop(0.45, 'rgba(255, 255, 255, 0.04)');
    glass.addColorStop(0.48, 'rgba(255, 255, 255, 0)');
    glass.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
    ctx.fillStyle = glass;
    ctx.fillRect(x, y, size, size);
    ctx.restore();

    drawInnerShadow(ctx, x, y, size, size, radius, 'rgba(0, 0, 0, 0.55)', 2, 2, 5, 6);

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 1.3;
    roundRectPath(ctx, x, y, size, size, radius);
    ctx.stroke();
    ctx.restore();
}

/**
 * Draw circular avatar with Liquid Glass Halo Ring & optical dome sheen
 */
export function drawNeoGlassAvatar(ctx, img, cx, cy, radius, ringTheme = 'violet', fallbackInitial = 'L') {
    drawNeoCircle(ctx, cx, cy, radius + 12, true);
    drawLiquidGlassCircle(ctx, cx, cy, radius + 6, ringTheme);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    if (img) {
        const size = radius * 2;
        const scale = Math.max(size / img.width, size / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    } else {
        const theme = resolveGlassTheme(ringTheme);
        const fb = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
        fb.addColorStop(0, '#262C3E');
        fb.addColorStop(1, '#141722');
        ctx.fillStyle = fb;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

        ctx.font = `bold ${Math.round(radius * 0.86)}px ${FONT_FAMILY}`;
        ctx.fillStyle = theme.accentLight || '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fallbackInitial.toUpperCase(), cx, cy + 2);
    }

    const dome = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius * 0.4, cy + radius * 0.2);
    dome.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
    dome.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
    dome.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
    dome.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
    ctx.fillStyle = dome;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.restore();

    drawCircleInnerShadow(ctx, cx, cy, radius, 'rgba(0, 0, 0, 0.50)', 2, 2, 6, 8);

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

export const drawNeoClayAvatar = drawNeoGlassAvatar;

/**
 * ─── HIGH-PRECISION GRAPH & GAUGE VISUALIZERS ─────────────────────────────
 */

/**
 * Draw a Photorealistic Bézier Curve Line Graph with Liquid Area Fill
 * Perfect for Lavalink node CPU timelines, ping graphs, and cluster activity
 */
export function drawLineGraph(ctx, x, y, w, h, dataPoints = [], options = {}) {
    const {
        strokeColor = '#38BDF8',
        fillColorTop = 'rgba(56, 189, 248, 0.40)',
        fillColorBot = 'rgba(56, 189, 248, 0.00)',
        lineWidth = 2.5,
        showGrid = true,
        showPoints = true,
        minVal = null,
        maxVal = null,
        unit = '',
    } = options;

    if (!Array.isArray(dataPoints) || dataPoints.length < 2) return;

    const values = dataPoints.map(p => (typeof p === 'number' ? p : (p?.value ?? 0)));
    const computedMin = minVal !== null ? minVal : Math.min(...values);
    const computedMax = maxVal !== null ? maxVal : Math.max(...values, computedMin + 1);
    const range = Math.max(computedMax - computedMin, 1);

    // 1. Grid Guidelines & Horizontal Reference Lines
    if (showGrid) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        const steps = 3;
        for (let i = 0; i <= steps; i++) {
            const gy = y + (h / steps) * i;
            ctx.beginPath();
            ctx.moveTo(x, gy);
            ctx.lineTo(x + w, gy);
            ctx.stroke();
        }
        ctx.restore();
    }

    // 2. Compute Coordinates
    const points = values.map((val, idx) => {
        const px = x + (idx / (values.length - 1)) * w;
        const norm = (val - computedMin) / range;
        const py = y + h - norm * h;
        return { x: px, y: py, val };
    });

    // 3. Smooth Catmull-Rom / Bézier Area Fill
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(points[0].x, y + h);
    ctx.lineTo(points[0].x, points[0].y);

    for (let i = 0; i < points.length - 1; i++) {
        const p0 = i > 0 ? points[i - 1] : points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = i < points.length - 2 ? points[i + 2] : p2;

        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;

        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }

    ctx.lineTo(points[points.length - 1].x, y + h);
    ctx.closePath();

    const areaGrad = ctx.createLinearGradient(x, y, x, y + h);
    areaGrad.addColorStop(0, fillColorTop);
    areaGrad.addColorStop(1, fillColorBot);
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // 4. Glowing Neon Line Path
    ctx.shadowColor = strokeColor;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = i > 0 ? points[i - 1] : points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = i < points.length - 2 ? points[i + 2] : p2;

        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;

        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
    ctx.stroke();
    ctx.restore();

    // 5. Data Points Glow Nodes
    if (showPoints) {
        for (let i = 0; i < points.length; i++) {
            const pt = points[i];
            ctx.save();
            ctx.shadowColor = strokeColor;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();

            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.restore();
        }
    }
}

/**
 * Draw a Futuristic Circular Arc Gauge
 * Ideal for real-time CPU %, RAM load, or ping index
 */
export function drawArcGauge(ctx, cx, cy, radius, value, max = 100, options = {}) {
    const {
        title = '',
        subtitle = '',
        theme = 'cyan',
        strokeWidth = 9,
        unit = '%',
    } = options;

    const gTheme = resolveGlassTheme(theme);
    const startAngle = Math.PI * 0.75;
    const endAngle = Math.PI * 2.25;
    const totalSweep = endAngle - startAngle;

    const clampedRatio = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
    const activeEndAngle = startAngle + totalSweep * clampedRatio;

    // 1. Recessed Track
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, endAngle);
    ctx.stroke();

    // 2. Active Glowing Liquid Arc
    if (clampedRatio > 0.01) {
        ctx.shadowColor = gTheme.glow;
        ctx.shadowBlur = 12;
        const arcGrad = ctx.createLinearGradient(cx - radius, cy + radius, cx + radius, cy - radius);
        arcGrad.addColorStop(0, gTheme.accentLight || '#38BDF8');
        arcGrad.addColorStop(1, gTheme.accent || '#8B5CF6');
        ctx.strokeStyle = arcGrad;
        ctx.lineWidth = strokeWidth;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, radius, startAngle, activeEndAngle);
        ctx.stroke();

        // Glowing indicator head
        const headX = cx + Math.cos(activeEndAngle) * radius;
        const headY = cy + Math.sin(activeEndAngle) * radius;
        ctx.beginPath();
        ctx.arc(headX, headY, strokeWidth * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
    }
    ctx.restore();

    // 3. Center Value Readout
    ctx.save();
    ctx.font = `bold 18px ${FONT_MONO}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const displayVal = typeof value === 'number' ? (Number.isInteger(value) ? `${value}${unit}` : `${value.toFixed(1)}${unit}`) : `${value}`;
    ctx.fillText(displayVal, cx, cy - 2);

    if (title) {
        ctx.font = `bold 9.5px ${FONT_MONO}`;
        ctx.fillStyle = gTheme.accentLight || NeoPalette.textMuted;
        ctx.fillText(title.toUpperCase(), cx, cy + 16);
    }
    ctx.restore();
}

/**
 * Draw Comparative Liquid Glass Multi-Bars
 */
export function drawLiquidBarGraph(ctx, x, y, w, h, bars = [], options = {}) {
    const { maxVal = 100 } = options;
    if (!Array.isArray(bars) || bars.length === 0) return;

    const count = bars.length;
    const gap = 12;
    const barW = (w - (count - 1) * gap) / count;

    bars.forEach((b, idx) => {
        const bx = x + idx * (barW + gap);
        const ratio = Math.max(0, Math.min(1, b.value / maxVal));
        const barH = Math.max(6, (h - 24) * ratio);
        const by = y + (h - 24) - barH;
        const theme = resolveGlassTheme(b.theme || 'cyan');

        // Track well
        drawNeoInset(ctx, bx, y, barW, h - 24, 8);

        // Fluid bar fill
        ctx.save();
        roundRectPath(ctx, bx + 1, by, barW - 2, barH, 7);
        ctx.clip();

        const grad = ctx.createLinearGradient(bx, by, bx, by + barH);
        grad.addColorStop(0, theme.accentLight);
        grad.addColorStop(1, theme.accent);
        ctx.fillStyle = grad;
        ctx.fillRect(bx + 1, by, barW - 2, barH);

        // Specular highlight
        const sheen = ctx.createLinearGradient(bx, by, bx, by + barH * 0.4);
        sheen.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
        sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(bx + 1, by, barW - 2, barH * 0.4);
        ctx.restore();

        // Label below
        ctx.save();
        ctx.font = `bold 10px ${FONT_MONO}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(b.label || '', bx + barW / 2, y + h - 16);
        ctx.restore();
    });
}

export function wrapTextLines(ctx, text, maxWidth, maxLines = 3) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let current = '';

    for (const word of words) {
        const next = current ? `${current} ${word}` : word;
        if (ctx.measureText(next).width <= maxWidth) {
            current = next;
        } else {
            if (current) lines.push(current);
            current = word;
            if (lines.length >= maxLines) break;
        }
    }
    if (current && lines.length < maxLines) {
        lines.push(current);
    }

    if (lines.length === maxLines) {
        const lastIdx = lines.length - 1;
        while (ctx.measureText(lines[lastIdx] + '...').width > maxWidth && lines[lastIdx].length > 3) {
            lines[lastIdx] = lines[lastIdx].slice(0, -1);
        }
        if (words.join(' ') !== lines.join(' ')) {
            if (!lines[lastIdx].endsWith('...')) {
                lines[lastIdx] = lines[lastIdx].replace(/[.,;:\s]+$/, '') + '...';
            }
        }
    }

    return lines;
}

export function drawVectorIcon(ctx, type, cx, cy, size = 14, color = '#FFFFFF') {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1.4, size * 0.13);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const r = size / 2;

    switch (type) {
        case 'play': {
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.55, cy - r * 0.72);
            ctx.lineTo(cx + r * 0.75, cy);
            ctx.lineTo(cx - r * 0.55, cy + r * 0.72);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'music': {
            ctx.beginPath();
            ctx.arc(cx - r * 0.38, cy + r * 0.45, r * 0.28, 0, Math.PI * 2);
            ctx.arc(cx + r * 0.45, cy + r * 0.3, r * 0.28, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.14, cy + r * 0.42);
            ctx.lineTo(cx - r * 0.14, cy - r * 0.58);
            ctx.lineTo(cx + r * 0.69, cy - r * 0.75);
            ctx.lineTo(cx + r * 0.69, cy + r * 0.25);
            ctx.stroke();
            break;
        }
        case 'volume': {
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.72, cy - r * 0.28);
            ctx.lineTo(cx - r * 0.35, cy - r * 0.28);
            ctx.lineTo(cx + r * 0.12, cy - r * 0.68);
            ctx.lineTo(cx + r * 0.12, cy + r * 0.68);
            ctx.lineTo(cx - r * 0.35, cy + r * 0.28);
            ctx.lineTo(cx - r * 0.72, cy + r * 0.28);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx + r * 0.22, cy, r * 0.42, -0.7, 0.7);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx + r * 0.22, cy, r * 0.72, -0.65, 0.65);
            ctx.stroke();
            break;
        }
        case 'loop': {
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.62, 0.3, Math.PI * 1.78);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx + r * 0.55, cy - r * 0.52);
            ctx.lineTo(cx + r * 0.72, cy - r * 0.15);
            ctx.lineTo(cx + r * 0.32, cy - r * 0.18);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'queue': {
            for (let i = -1; i <= 1; i++) {
                const ly = cy + i * r * 0.48;
                ctx.beginPath();
                ctx.moveTo(cx - r * 0.65, ly);
                ctx.lineTo(cx + r * 0.68, ly);
                ctx.stroke();
            }
            break;
        }
        case 'user': {
            ctx.beginPath();
            ctx.arc(cx, cy - r * 0.32, r * 0.34, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx, cy + r * 0.72, r * 0.62, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
            break;
        }
        case 'users': {
            ctx.beginPath();
            ctx.arc(cx - r * 0.24, cy - r * 0.32, r * 0.28, 0, Math.PI * 2);
            ctx.arc(cx + r * 0.36, cy - r * 0.24, r * 0.22, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx - r * 0.24, cy + r * 0.68, r * 0.52, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx + r * 0.36, cy + r * 0.68, r * 0.42, Math.PI * 1.2, Math.PI * 1.85);
            ctx.stroke();
            break;
        }
        case 'clock': {
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.74, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx, cy - r * 0.42);
            ctx.lineTo(cx, cy);
            ctx.lineTo(cx + r * 0.35, cy + r * 0.22);
            ctx.stroke();
            break;
        }
        case 'ping': {
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.78, cy + r * 0.08);
            ctx.lineTo(cx - r * 0.32, cy + r * 0.08);
            ctx.lineTo(cx - r * 0.12, cy - r * 0.58);
            ctx.lineTo(cx + r * 0.16, cy + r * 0.55);
            ctx.lineTo(cx + r * 0.38, cy - r * 0.12);
            ctx.lineTo(cx + r * 0.78, cy - r * 0.12);
            ctx.stroke();
            break;
        }
        case 'server': {
            roundRectPath(ctx, cx - r * 0.68, cy - r * 0.65, r * 1.36, r * 0.52, 2.5);
            ctx.stroke();
            roundRectPath(ctx, cx - r * 0.68, cy + r * 0.12, r * 1.36, r * 0.52, 2.5);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx + r * 0.38, cy - r * 0.39, r * 0.10, 0, Math.PI * 2);
            ctx.arc(cx + r * 0.38, cy + r * 0.38, r * 0.10, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'command': {
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.62, cy - r * 0.42);
            ctx.lineTo(cx - r * 0.12, cy);
            ctx.lineTo(cx - r * 0.62, cy + r * 0.42);
            ctx.moveTo(cx + r * 0.05, cy + r * 0.42);
            ctx.lineTo(cx + r * 0.65, cy + r * 0.42);
            ctx.stroke();
            break;
        }
        case 'search': {
            ctx.beginPath();
            ctx.arc(cx - r * 0.15, cy - r * 0.15, r * 0.52, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx + r * 0.24, cy + r * 0.24);
            ctx.lineTo(cx + r * 0.72, cy + r * 0.72);
            ctx.stroke();
            break;
        }
        case 'code': {
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.32, cy - r * 0.45);
            ctx.lineTo(cx - r * 0.74, cy);
            ctx.lineTo(cx - r * 0.32, cy + r * 0.45);
            ctx.moveTo(cx + r * 0.32, cy - r * 0.45);
            ctx.lineTo(cx + r * 0.74, cy);
            ctx.lineTo(cx + r * 0.32, cy + r * 0.45);
            ctx.moveTo(cx + r * 0.12, cy - r * 0.55);
            ctx.lineTo(cx - r * 0.12, cy + r * 0.55);
            ctx.stroke();
            break;
        }
        case 'shield': {
            ctx.beginPath();
            ctx.moveTo(cx, cy - r * 0.76);
            ctx.lineTo(cx + r * 0.64, cy - r * 0.46);
            ctx.quadraticCurveTo(cx + r * 0.64, cy + r * 0.36, cx, cy + r * 0.78);
            ctx.quadraticCurveTo(cx - r * 0.64, cy + r * 0.36, cx - r * 0.64, cy - r * 0.46);
            ctx.closePath();
            ctx.stroke();
            break;
        }
        case 'crown': {
            ctx.beginPath();
            ctx.moveTo(cx - r * 0.72, cy + r * 0.46);
            ctx.lineTo(cx - r * 0.72, cy - r * 0.32);
            ctx.lineTo(cx - r * 0.26, cy + r * 0.08);
            ctx.lineTo(cx, cy - r * 0.55);
            ctx.lineTo(cx + r * 0.26, cy + r * 0.08);
            ctx.lineTo(cx + r * 0.72, cy - r * 0.32);
            ctx.lineTo(cx + r * 0.72, cy + r * 0.46);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'sparkle': {
            ctx.beginPath();
            ctx.moveTo(cx, cy - r * 0.8);
            ctx.quadraticCurveTo(cx + r * 0.12, cy - r * 0.12, cx + r * 0.8, cy);
            ctx.quadraticCurveTo(cx + r * 0.12, cy + r * 0.12, cx, cy + r * 0.8);
            ctx.quadraticCurveTo(cx - r * 0.12, cy + r * 0.12, cx - r * 0.8, cy);
            ctx.quadraticCurveTo(cx - r * 0.12, cy - r * 0.12, cx, cy - r * 0.8);
            ctx.closePath();
            ctx.fill();
            break;
        }
        case 'dot':
        default: {
            ctx.beginPath();
            ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
    }

    ctx.restore();
}

export function drawFooterBranding(ctx, width, height, text = '♪ LyricFlow Audio Engine // Liquid Glassmorphism', xOffset = 34, yOffset = 20) {
    ctx.save();
    ctx.font = `bold 11px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textDim;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(text, width - xOffset, height - yOffset);
    ctx.restore();
}
