import { createCanvas } from 'canvas';
import {
    FONT_FAMILY,
    FONT_MONO,
    NeoPalette,
    drawNeoBackground,
    drawNeoExtrude,
    drawNeoInset,
    drawLiquidGlassSurface,
    drawLiquidGlassPill,
    drawBrutalistTag,
    drawBrutalistStripes,
    drawNeoGlassAvatar,
    safeLoadImage,
} from './CanvasTheme.js';
import { truncate } from '../utils/formatters.js';

/** Custom Discord Emoji IDs mapped from emojis.json tempvoice category */
const CUSTOM_EMOJI_IDS = {
    name: '1532015431370412034',
    limit: '1532013241197396078',
    privacy: '1532013289050210334',
    waitingroom: '1532013336802099251',
    chat: '1532013359862513807',
    trust: '1532013383291769058',
    untrust: '1532013407497359401',
    invite: '1532013431354298451',
    kick: '1532013454884474930',
    region: '1532013686644936916',
    block: '1532013710200016926',
    unblock: '1532013733482729533',
    claim: '1532013756563980571',
    transfer: '1532013780165328916',
    delete: '1532013803510698096',
};

const emojiImageCache = new Map();

async function getEmojiImage(emojiId) {
    if (!emojiId) return null;
    if (emojiImageCache.has(emojiId)) return emojiImageCache.get(emojiId);

    const url = `https://cdn.discordapp.com/emojis/${emojiId}.png`;
    const img = await safeLoadImage(url, 2000);
    if (img) {
        emojiImageCache.set(emojiId, img);
    }
    return img;
}

/**
 * Generate a Photorealistic Neomorphism + Claymorphism + Neo-Brutalist Temp Voice Card
 * @param {object} [options]
 * @param {string} [options.guildName] - Guild name
 * @param {string} [options.guildIcon] - Guild icon URL
 * @returns {Promise<Buffer>} PNG image buffer
 */
export async function generateTempVoiceCard(options = {}) {
    const {
        guildName = 'Discord Server',
        guildIcon = null,
    } = options;

    const WIDTH = 960;
    const HEIGHT = 540;
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    const guildImg = await safeLoadImage(guildIcon, 2800);

    // 1. Photorealistic Brushed-Slate Base + Ambient Reflection from Guild Icon
    drawNeoBackground(ctx, WIDTH, HEIGHT, {
        leftGlow: 'rgba(124, 92, 255, 0.17)',
        rightGlow: 'rgba(56, 189, 248, 0.15)',
        ambientImg: guildImg,
    });

    // 2. Top Header Extruded Neo-Brutalist Panel
    const hdrX = 32;
    const hdrY = 24;
    const hdrW = WIDTH - 64;
    const hdrH = 76;
    drawNeoExtrude(ctx, hdrX, hdrY, hdrW, hdrH, 22, { hardShadow: 4 });

    drawNeoGlassAvatar(ctx, guildImg, hdrX + 44, hdrY + 38, 22, 'violet', guildName.slice(0, 1) || 'S');

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `bold 20px ${FONT_FAMILY}`;
    ctx.fillStyle = NeoPalette.textPrimary;
    ctx.fillText('TEMP VOICE MASTER CONTROL', hdrX + 86, hdrY + 15);

    ctx.font = `600 12px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.fillText(`INTERACTIVE MATRIX  //  ${truncate(guildName, 34)}`, hdrX + 86, hdrY + 45);
    ctx.restore();

    drawBrutalistTag(ctx, hdrX + hdrW - 144, hdrY + 23, 126, 30, '15 // CONTROLS', {
        bgColor: '#F8FAFC',
        textColor: '#090B11',
        shadowColor: '#0284C7',
        fontSize: 10.5,
    });

    // 3. Three Photorealistic Neo-Brutalist Column Cards with Clay Headers & Recessed Item Wells
    const columns = [
        {
            title: 'SETUP & PRIVACY',
            theme: 'violet',
            icon: 'command',
            items: [
                { key: 'name', fallback: 'A', name: 'Name', desc: 'Rename your temporary VC' },
                { key: 'limit', fallback: '#', name: 'Limit', desc: 'Set max member capacity' },
                { key: 'privacy', fallback: 'P', name: 'Privacy', desc: 'Lock / Unlock / Hide / Unhide' },
                { key: 'waitingroom', fallback: 'W', name: 'Waiting Room', desc: 'Require permission to speak' },
                { key: 'chat', fallback: 'C', name: 'Chat', desc: 'Open text chat interface' },
            ],
        },
        {
            title: 'ACCESS & MODERATION',
            theme: 'cyan',
            icon: 'shield',
            items: [
                { key: 'trust', fallback: '+', name: 'Trust', desc: 'Grant trusted connect access' },
                { key: 'untrust', fallback: '-', name: 'Untrust', desc: 'Remove trusted status' },
                { key: 'invite', fallback: '>', name: 'Invite', desc: 'Send direct voice invite' },
                { key: 'kick', fallback: 'x', name: 'Kick', desc: 'Disconnect member from VC' },
                { key: 'region', fallback: 'R', name: 'Region', desc: 'Change voice server region' },
            ],
        },
        {
            title: 'SECURITY & OWNERSHIP',
            theme: 'coral',
            icon: 'crown',
            items: [
                { key: 'block', fallback: '!', name: 'Block', desc: 'Ban user from connecting' },
                { key: 'unblock', fallback: '✓', name: 'Unblock', desc: 'Remove block restriction' },
                { key: 'claim', fallback: '★', name: 'Claim', desc: 'Claim unowned voice channel' },
                { key: 'transfer', fallback: '⇄', name: 'Transfer', desc: 'Transfer channel ownership' },
                { key: 'delete', fallback: '×', name: 'Delete', desc: 'Instantly delete channel' },
            ],
        },
    ];

    const allKeys = columns.flatMap(c => c.items.map(i => i.key));
    const loadedImgs = await Promise.all(allKeys.map(k => getEmojiImage(CUSTOM_EMOJI_IDS[k])));
    const emojiMap = new Map(allKeys.map((k, idx) => [k, loadedImgs[idx]]));

    const colW = 286;
    const colGap = 19;
    const colY = 114;
    const colH = 378;

    for (let idx = 0; idx < columns.length; idx++) {
        const col = columns[idx];
        const colX = 32 + idx * (colW + colGap);
        drawColumnCard(ctx, colX, colY, colW, colH, col, emojiMap);
    }

    // 4. Footer Branding Strip with Brutalist Accents
    drawNeoInset(ctx, 32, 502, WIDTH - 64, 26, 13);
    drawBrutalistStripes(ctx, 38, 506, 48, 18, 'rgba(255, 255, 255, 0.05)', 8);
    drawBrutalistStripes(ctx, WIDTH - 86, 506, 48, 18, 'rgba(255, 255, 255, 0.05)', 8);

    ctx.save();
    ctx.font = `bold 10.5px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LYRICFLOW TEMP VOICE ENGINE  //  CLICK ANY CONTROL BUTTON BELOW TO MANAGE', WIDTH / 2, 515.5);
    ctx.restore();

    return canvas.toBuffer('image/png');
}

function drawColumnCard(ctx, x, y, width, height, data, emojiMap) {
    drawNeoExtrude(ctx, x, y, width, height, 20, { hardShadow: 3.5 });

    drawLiquidGlassPill(ctx, x + 14, y + 14, width - 28, 30, data.title, data.theme, {
        fontSize: 11.5,
        icon: data.icon,
    });

    let itemY = y + 56;
    const itemH = 54;
    const step = 61;

    for (const item of data.items) {
        drawNeoInset(ctx, x + 14, itemY, width - 28, itemH, 14);

        const badgeTheme = drawLiquidGlassSurface(ctx, x + 22, itemY + 9, 36, 36, 11, 'slate', {
            borderWidth: 1.2,
        });
        const emojiImg = emojiMap.get(item.key);
        if (emojiImg) {
            ctx.drawImage(emojiImg, x + 29, itemY + 16, 22, 22);
        } else {
            ctx.save();
            ctx.font = `bold 14px ${FONT_MONO}`;
            ctx.fillStyle = badgeTheme.text;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(item.fallback, x + 40, itemY + 27);
            ctx.restore();
        }

        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `bold 13.5px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textPrimary;
        ctx.fillText(item.name, x + 68, itemY + 10);

        ctx.font = `normal 11px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.fillText(truncate(item.desc, 29), x + 68, itemY + 30);
        ctx.restore();

        itemY += step;
    }
}
