/**
 * LyricFlow — Generate & Upload Animated Application Emojis (Apple Music & Offline Status)
 * Encodes smooth 64x64 transparent GIF89a sprites using node-canvas + built-in LZW GIF encoder
 * and uploads them to the Discord Application Emojis endpoint.
 *
 * Usage: node scripts/emoji-gen.js
 */

import 'dotenv/config';
import { createCanvas } from 'canvas';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const emojisJsonPath = join(__dirname, '..', 'emojis.json');

/**
 * Minimal self-contained GIF89a LZW encoder supporting transparent frames (alpha < 96 -> transparent index 0)
 * Uses a 255-color palette per-emoji with nearest-color mapping.
 */
function encodeAnimatedGif(width, height, framesRgba, paletteRgb, delayCs = 6) {
    const out = [];
    const pushBytes = (...bytes) => out.push(...bytes);
    const pushStr = (s) => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
    const pushU16 = (v) => { out.push(v & 0xff, (v >> 8) & 0xff); };

    // Palette size = 256 colors (8-bit, index 0 reserved for transparency)
    const fullPalette = new Array(256).fill([0, 0, 0]);
    for (let i = 0; i < Math.min(255, paletteRgb.length); i++) {
        fullPalette[i + 1] = paletteRgb[i];
    }

    // GIF Header + Logical Screen Descriptor (256 global colors)
    pushStr('GIF89a');
    pushU16(width);
    pushU16(height);
    pushBytes(0xF7, 0x00, 0x00); // GCT flag=1, color res=7 (8bit), sort=0, size=7 (2^(7+1)=256)

    // Global Color Table (256 * 3 bytes)
    for (const [r, g, b] of fullPalette) {
        pushBytes(r & 0xff, g & 0xff, b & 0xff);
    }

    // Netscape 2.0 Looping Application Extension (loop forever = 0)
    pushBytes(0x21, 0xFF, 0x0B);
    pushStr('NETSCAPE2.0');
    pushBytes(0x03, 0x01, 0x00, 0x00, 0x00);

    // Nearest palette color lookup with fast quantization key cache
    const cache = new Map();
    const mapPixel = (r, g, b, a) => {
        if (a < 96) return 0; // transparent
        const qr = r >> 2;
        const qg = g >> 2;
        const qb = b >> 2;
        const key = (qr << 12) | (qg << 6) | qb;
        const cached = cache.get(key);
        if (cached !== undefined) return cached;

        let bestIdx = 1;
        let bestDist = Infinity;
        for (let i = 1; i <= Math.min(255, paletteRgb.length); i++) {
            const [pr, pg, pb] = fullPalette[i];
            const dr = r - pr;
            const dg = g - pg;
            const db = b - pb;
            const d = dr * dr + dg * dg + db * db;
            if (d < bestDist) {
                bestDist = d;
                bestIdx = i;
                if (d === 0) break;
            }
        }
        cache.set(key, bestIdx);
        return bestIdx;
    };

    // LZW compressor for minCodeSize = 8
    const lzwEncode = (indices) => {
        const minCodeSize = 8;
        const clearCode = 1 << minCodeSize;
        const eoiCode = clearCode + 1;

        const bytes = [];
        let curByte = 0;
        let curBits = 0;

        const writeCode = (code, bits) => {
            curByte |= (code << curBits);
            curBits += bits;
            while (curBits >= 8) {
                bytes.push(curByte & 0xff);
                curByte >>= 8;
                curBits -= 8;
            }
        };

        let codeSize = minCodeSize + 1;
        let nextCode = eoiCode + 1;
        let dict = new Map();

        const resetDict = () => {
            dict = new Map();
            codeSize = minCodeSize + 1;
            nextCode = eoiCode + 1;
        };

        writeCode(clearCode, codeSize);
        let prefix = indices[0];

        for (let i = 1; i < indices.length; i++) {
            const k = indices[i];
            const dictKey = (prefix << 9) | k;
            const existing = dict.get(dictKey);
            if (existing !== undefined) {
                prefix = existing;
            } else {
                writeCode(prefix, codeSize);
                if (nextCode < 4096) {
                    dict.set(dictKey, nextCode++);
                    if (nextCode > (1 << codeSize) && codeSize < 12) {
                        codeSize++;
                    }
                } else {
                    writeCode(clearCode, codeSize);
                    resetDict();
                }
                prefix = k;
            }
        }

        writeCode(prefix, codeSize);
        writeCode(eoiCode, codeSize);
        if (curBits > 0) bytes.push(curByte & 0xff);
        return bytes;
    };

    for (const rgba of framesRgba) {
        const indices = new Uint8Array(width * height);
        for (let p = 0; p < width * height; p++) {
            const off = p * 4;
            indices[p] = mapPixel(rgba[off], rgba[off + 1], rgba[off + 2], rgba[off + 3]);
        }

        // Graphic Control Extension: disposal=2 (restore bg/transparent), transparent flag=1
        pushBytes(0x21, 0xF9, 0x04, 0x09);
        pushU16(delayCs);
        pushBytes(0x00, 0x00);

        // Image Descriptor
        pushBytes(0x2C);
        pushU16(0);
        pushU16(0);
        pushU16(width);
        pushU16(height);
        pushBytes(0x00);

        // LZW Image Data
        pushBytes(8); // LZW minimum code size
        const lzwBytes = lzwEncode(indices);
        for (let offset = 0; offset < lzwBytes.length; offset += 255) {
            const slice = lzwBytes.slice(offset, offset + 255);
            pushBytes(slice.length, ...slice);
        }
        pushBytes(0x00); // Block terminator
    }

    pushBytes(0x3B); // GIF Trailer
    return Buffer.from(out);
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function buildPaletteFromFrames(framesRgba) {
    // 6x7x6 quantized color histogram + crisp greys/whites
    const counts = new Map();
    for (const rgba of framesRgba) {
        for (let i = 0; i < rgba.length; i += 4) {
            if (rgba[i + 3] < 96) continue;
            const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
            const qr = Math.round(r / 8) * 8;
            const qg = Math.round(g / 8) * 8;
            const qb = Math.round(b / 8) * 8;
            const key = `${Math.min(255, qr)},${Math.min(255, qg)},${Math.min(255, qb)}`;
            counts.set(key, (counts.get(key) || 0) + 1);
        }
    }
    const sorted = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 250)
        .map(([k]) => k.split(',').map(Number));
    // Ensure pure white and dark base are always available
    sorted.unshift([255, 255, 255], [24, 24, 32], [250, 36, 60], [239, 68, 68]);
    return sorted.slice(0, 255);
}

function generateAppleMusicGif() {
    const size = 64;
    const totalFrames = 16;
    const frames = [];
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');

    for (let f = 0; f < totalFrames; f++) {
        ctx.clearRect(0, 0, size, size);
        const phase = (f / totalFrames) * Math.PI * 2;
        const pulse = (Math.sin(phase) + 1) / 2; // 0..1

        // Subtle outer beat pulse glow
        const pad = 7 - pulse * 1.8;
        ctx.save();
        roundRect(ctx, pad - 2, pad - 2, size - (pad - 2) * 2, size - (pad - 2) * 2, 16);
        ctx.fillStyle = `rgba(255, 65, 95, ${(0.22 + pulse * 0.28).toFixed(2)})`;
        ctx.fill();
        ctx.restore();

        // Main glossy Apple Music rounded badge
        ctx.save();
        roundRect(ctx, 7, 7, 50, 50, 14);
        ctx.clip();

        const bgGrad = ctx.createLinearGradient(7, 7, 57, 57);
        bgGrad.addColorStop(0, '#FF4D6A');
        bgGrad.addColorStop(0.55, '#FA243C');
        bgGrad.addColorStop(1, '#C8102E');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(7, 7, 50, 50);

        // Moving diagonal specular glass shine
        const shineX = -30 + (f / totalFrames) * 124;
        const shineGrad = ctx.createLinearGradient(shineX, 7, shineX + 26, 57);
        shineGrad.addColorStop(0, 'rgba(255,255,255,0)');
        shineGrad.addColorStop(0.5, 'rgba(255,255,255,0.34)');
        shineGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = shineGrad;
        ctx.fillRect(7, 7, 50, 50);
        ctx.restore();

        // Subtle inner rim highlight
        ctx.save();
        roundRect(ctx, 7.5, 7.5, 49, 49, 13.5);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        // Animated Apple Music beamed eighth note glyph (bobs smoothly with beat)
        const bobY = Math.sin(phase) * 1.8;
        const noteScale = 1 + Math.sin(phase) * 0.04;
        ctx.save();
        ctx.translate(32, 32 + bobY);
        ctx.scale(noteScale, noteScale);
        ctx.translate(-32, -32);

        ctx.fillStyle = '#FFFFFF';

        // Left note head
        ctx.beginPath();
        ctx.ellipse(24.5, 42, 5.2, 4.0, -0.32, 0, Math.PI * 2);
        ctx.fill();

        // Right note head
        ctx.beginPath();
        ctx.ellipse(40.5, 39.5, 5.2, 4.0, -0.32, 0, Math.PI * 2);
        ctx.fill();

        // Stems + tilted beam
        ctx.beginPath();
        ctx.moveTo(27.2, 41.5);
        ctx.lineTo(27.2, 22.5);
        ctx.lineTo(43.5, 19.0);
        ctx.lineTo(43.5, 39.0);
        ctx.lineTo(39.3, 39.0);
        ctx.lineTo(39.3, 24.5);
        ctx.lineTo(31.2, 26.2);
        ctx.lineTo(31.2, 41.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        frames.push(new Uint8ClampedArray(ctx.getImageData(0, 0, size, size).data));
    }

    const palette = buildPaletteFromFrames(frames);
    return encodeAnimatedGif(size, size, frames, palette, 6);
}

function generateOfflineStatusGif() {
    const size = 64;
    const totalFrames = 16;
    const frames = [];
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');

    for (let f = 0; f < totalFrames; f++) {
        ctx.clearRect(0, 0, size, size);
        const t = f / totalFrames;
        const phase = t * Math.PI * 2;
        const pulse = (Math.sin(phase) + 1) / 2;

        // Expanding fading radar ping ring
        const ringRadius = 15 + t * 14;
        const ringAlpha = (1 - t) * 0.72;
        if (ringAlpha > 0.06) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(32, 32, ringRadius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(239, 68, 68, ${ringAlpha.toFixed(2)})`;
            ctx.lineWidth = 3.2;
            ctx.stroke();
            ctx.restore();
        }

        // Dark charcoal core ring
        ctx.save();
        ctx.beginPath();
        ctx.arc(32, 32, 18, 0, Math.PI * 2);
        ctx.fillStyle = '#1E1F29';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = `rgb(${Math.round(210 + pulse * 45)}, ${Math.round(52 + pulse * 24)}, ${Math.round(60 + pulse * 24)})`;
        ctx.stroke();
        ctx.restore();

        // Inner breathing red core with offline ring cutout
        ctx.save();
        const innerR = 9.5 + pulse * 1.6;
        ctx.beginPath();
        ctx.arc(32, 32, innerR, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(${Math.round(225 + pulse * 30)}, ${Math.round(48 + pulse * 22)}, ${Math.round(58 + pulse * 20)})`;
        ctx.fill();

        // Crisp dark inner circle (classic Discord offline ring look)
        ctx.beginPath();
        ctx.arc(32, 32, 4.4, 0, Math.PI * 2);
        ctx.fillStyle = '#1E1F29';
        ctx.fill();
        ctx.restore();

        frames.push(new Uint8ClampedArray(ctx.getImageData(0, 0, size, size).data));
    }

    const palette = buildPaletteFromFrames(frames);
    return encodeAnimatedGif(size, size, frames, palette, 7);
}

async function upsertApplicationEmoji(appId, token, name, gifBuffer, existing) {
    const dataUri = `data:image/gif;base64,${gifBuffer.toString('base64')}`;
    const existingItem = existing.find((item) => item.name === name);
    if (existingItem && existingItem.animated) {
        return existingItem;
    }

    if (existingItem && !existingItem.animated) {
        await fetch(`https://discord.com/api/v10/applications/${appId}/emojis/${existingItem.id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bot ${token}` },
        }).catch(() => {});
    }

    const res = await fetch(`https://discord.com/api/v10/applications/${appId}/emojis`, {
        method: 'POST',
        headers: {
            Authorization: `Bot ${token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, image: dataUri }),
    });

    const data = await res.json();
    if (!res.ok) {
        throw new Error(`Discord API ${res.status} for ${name}: ${JSON.stringify(data)}`);
    }
    return data;
}

async function main() {
    const appId = process.env.CLIENT_ID;
    const token = process.env.DISCORD_TOKEN;
    if (!appId || !token) {
        throw new Error('CLIENT_ID and DISCORD_TOKEN must be set in .env');
    }

    const listRes = await fetch(`https://discord.com/api/v10/applications/${appId}/emojis`, {
        headers: { Authorization: `Bot ${token}` },
    });
    const listData = await listRes.json();
    const existing = Array.isArray(listData?.items) ? listData.items : [];

    const appleGif = generateAppleMusicGif();
    const offlineGif = generateOfflineStatusGif();

    console.log(`Generated GIFs — apple_music: ${appleGif.length} bytes, offline_status: ${offlineGif.length} bytes`);

    const appleEmoji = await upsertApplicationEmoji(appId, token, 'apple_music', appleGif, existing);
    const offlineEmoji = await upsertApplicationEmoji(appId, token, 'offline_status', offlineGif, existing);

    const appleTag = `<${appleEmoji.animated ? 'a' : ''}:${appleEmoji.name}:${appleEmoji.id}>`;
    const offlineTag = `<${offlineEmoji.animated ? 'a' : ''}:${offlineEmoji.name}:${offlineEmoji.id}>`;

    console.log('Uploaded Application Emojis:', { appleTag, offlineTag });

    const json = JSON.parse(readFileSync(emojisJsonPath, 'utf-8'));
    json.sources = json.sources || {};
    json.status = json.status || {};
    json.sources.apple = appleTag;
    json.status.offline = offlineTag;
    writeFileSync(emojisJsonPath, JSON.stringify(json, null, 2) + '\n', 'utf-8');
    console.log('Updated emojis.json successfully.');
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
