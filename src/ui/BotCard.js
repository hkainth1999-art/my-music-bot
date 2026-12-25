import { createCanvas } from 'canvas';
import {
    FONT_FAMILY,
    FONT_MONO,
    NeoPalette,
    roundRectPath,
    drawNeoBackground,
    drawNeoExtrude,
    drawNeoInset,
    drawLiquidGlassSurface,
    drawLiquidGlassPill,
    drawBrutalistTag,
    drawBrutalistStripes,
    drawNeoGlassAvatar,
    drawNeoImageFrame,
    drawVectorIcon,
    safeLoadImage,
    wrapTextLines,
} from './CanvasTheme.js';
import { truncate } from '../utils/formatters.js';

/**
 * Generate a Photorealistic Neomorphism + Liquid Glassmorphism Canvas Card for Bot Info
 * @param {object} options
 * @returns {Promise<Buffer>} PNG buffer
 */
export async function generateBotInfoCard(options = {}) {
    const {
        botName = 'LyricFlow',
        botTag = 'LyricFlow#0000',
        botAvatarUrl = null,
        botBannerUrl = null,
        guildIconUrl = null,
        uptime = '0s',
        ping = '0ms',
        guildCount = 0,
        userCount = 0,
        activePlayers = 0,
        commandCount = 52,
        prefix = '-',
        isPremium = false,
        guildName = 'Discord Server',
        aboutText = 'Next-Gen High-Quality Music Bot built for Discord with Lavalink v4, real-time audio filters, Spotify & Apple Music support, dynamic canvas cards, and 24/7 playback.',
    } = options;

    const WIDTH = 960;
    const HEIGHT = 540;
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    // Fetch real API images concurrently
    const [avatarImg, bannerImg, guildIconImg] = await Promise.all([
        safeLoadImage(botAvatarUrl, 3500),
        safeLoadImage(botBannerUrl, 3500),
        safeLoadImage(guildIconUrl, 2500),
    ]);

    // 1. Photorealistic Brushed-Slate Base + Ambient Reflection from Bot Banner/Avatar
    drawNeoBackground(ctx, WIDTH, HEIGHT, {
        leftGlow: 'rgba(124, 92, 255, 0.17)',
        rightGlow: 'rgba(56, 189, 248, 0.14)',
        ambientImg: bannerImg || avatarImg,
    });

    // 2. Left Hero Profile Card (Extruded Neumorphism + Brutalist Hard Shadow)
    const heroX = 32;
    const heroY = 32;
    const heroW = 290;
    const heroH = 476;
    drawNeoExtrude(ctx, heroX, heroY, heroW, heroH, 26, { hardShadow: 4 });

    // Subtle photographic banner header backdrop inside Hero Card if bot has a Discord banner
    if (bannerImg) {
        ctx.save();
        roundRectPath(ctx, heroX + 10, heroY + 10, heroW - 20, 108, 18);
        ctx.clip();
        ctx.globalAlpha = 0.42;
        const sc = Math.max((heroW - 20) / bannerImg.width, 108 / bannerImg.height);
        const bw = bannerImg.width * sc;
        const bh = bannerImg.height * sc;
        ctx.drawImage(bannerImg, heroX + 10 + ((heroW - 20) - bw) / 2, heroY + 10 + (108 - bh) / 2, bw, bh);
        ctx.restore();
    } else {
        drawBrutalistStripes(ctx, heroX + 14, heroY + 14, heroW - 28, 36, 'rgba(255, 255, 255, 0.03)', 12);
    }

    const heroCx = heroX + heroW / 2;

    // Photorealistic Avatar inside Machined Socket + Liquid Glass Halo
    drawNeoGlassAvatar(ctx, avatarImg, heroCx, 118, 56, 'violet', botName.slice(0, 1) || 'L');

    // Liquid Glass Online Status Pill
    drawLiquidGlassPill(ctx, heroCx - 54, 184, 108, 25, 'ONLINE', 'mint', {
        fontSize: 10.5,
        icon: 'dot',
        mono: true,
    });

    // Bot Name & Monospace Tag
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `bold 22px ${FONT_FAMILY}`;
    ctx.fillStyle = NeoPalette.textPrimary;
    ctx.fillText(truncate(botName, 18), heroCx, 220);

    ctx.font = `600 11.5px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.fillText(truncate(botTag, 26), heroCx, 249);
    ctx.restore();

    // Recessed Neo Tray for Server & Engine Specs
    const trayX = heroX + 18;
    const trayY = 278;
    const trayW = heroW - 36;
    const trayH = 156;
    drawNeoInset(ctx, trayX, trayY, trayW, trayH, 18);

    const specRows = [
        { label: 'PREFIX', value: truncate(prefix, 8), theme: 'violet', pillW: 84 },
        { label: 'TIER', value: isPremium ? 'PREMIUM' : 'STANDARD', theme: isPremium ? 'amber' : 'slate', pillW: 98 },
        { label: 'ENGINE', value: 'Lavalink v4', theme: 'cyan', pillW: 98 },
    ];

    specRows.forEach((row, i) => {
        const ry = trayY + 18 + i * 44;
        ctx.save();
        ctx.font = `bold 11px ${FONT_MONO}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(row.label, trayX + 16, ry + 14);
        ctx.restore();

        const isShort = String(row.value).length <= 3;
        drawLiquidGlassPill(ctx, trayX + trayW - row.pillW - 14, ry, row.pillW, 28, row.value, row.theme, {
            fontSize: isShort ? 15 : 11,
        });
    });

    // Guild Footer Bar with Real Server Icon if available
    if (guildIconImg) {
        drawNeoInset(ctx, heroX + 18, 448, heroW - 36, 42, 15);
        drawNeoImageFrame(ctx, guildIconImg, heroX + 26, 455, 28, 8);
        ctx.save();
        ctx.font = `bold 11.5px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textPrimary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(truncate(guildName, 21), heroX + 64, 469);
        ctx.restore();
    } else {
        drawLiquidGlassPill(ctx, heroX + 20, 450, heroW - 40, 36, truncate(guildName, 22), 'slate', {
            fontSize: 11.5,
            icon: 'server',
        });
    }

    // 3. Right Side — Top Overview Card
    const rightX = 342;
    const rightW = 586;
    drawNeoExtrude(ctx, rightX, 32, rightW, 118, 22, { hardShadow: 4 });
    drawBrutalistStripes(ctx, rightX + 170, 43, 240, 26, 'rgba(255, 255, 255, 0.035)', 8);

    drawBrutalistTag(ctx, rightX + 18, 43, 138, 26, 'BOT // OVERVIEW', {
        bgColor: '#F8FAFC',
        textColor: '#090B11',
        shadowColor: '#7C5CFF',
        fontSize: 10.5,
    });

    drawLiquidGlassPill(ctx, rightX + rightW - 156, 43, 138, 26, 'Components V2', 'slate', {
        fontSize: 11,
        icon: 'code',
    });

    ctx.save();
    ctx.font = `normal 12.5px ${FONT_FAMILY}`;
    ctx.fillStyle = NeoPalette.textSecondary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const aboutLines = wrapTextLines(ctx, aboutText, rightW - 40, 3);
    aboutLines.forEach((line, idx) => {
        ctx.fillText(line, rightX + 20, 80 + idx * 18);
    });
    ctx.restore();

    // 4. Right Side — 2x3 Photorealistic Neo + Liquid Glass Stat Tiles
    const cleanPing = String(ping).replace(/`/g, '').trim() || 'Connecting';
    const statItems = [
        { code: '01', label: 'UPTIME', value: truncate(uptime, 14), icon: 'clock', theme: 'violet' },
        { code: '02', label: 'LATENCY', value: truncate(cleanPing, 14), icon: 'ping', theme: 'mint' },
        { code: '03', label: 'SERVERS', value: Number(guildCount).toLocaleString(), icon: 'server', theme: 'cyan' },
        { code: '04', label: 'USERS', value: Number(userCount).toLocaleString(), icon: 'users', theme: 'coral' },
        { code: '05', label: 'PLAYERS', value: String(activePlayers), icon: 'music', theme: 'amber' },
        { code: '06', label: 'COMMANDS', value: String(commandCount), icon: 'command', theme: 'indigo' },
    ];

    const tileW = 182;
    const tileH = 104;
    const gapX = 20;
    const gapY = 18;
    const gridY = 166;

    statItems.forEach((item, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const sx = rightX + col * (tileW + gapX);
        const sy = gridY + row * (tileH + gapY);

        drawNeoExtrude(ctx, sx, sy, tileW, tileH, 20, { hardShadow: 3 });

        // Liquid Glass Icon Squircle
        const iconTheme = drawLiquidGlassSurface(ctx, sx + 16, sy + 16, 38, 38, 12, item.theme, {
            borderWidth: 1.2,
        });
        drawVectorIcon(ctx, item.icon, sx + 35, sy + 35, 18, '#FFFFFF');

        // Brutalist Monospace Index + Label
        ctx.save();
        ctx.font = `bold 10px ${FONT_MONO}`;
        ctx.fillStyle = NeoPalette.textDim;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText(`//${item.code}`, sx + tileW - 14, sy + 16);

        ctx.font = `bold 10.5px ${FONT_MONO}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.label, sx + 64, sy + 36);

        // Bold Metric Value
        ctx.font = `bold 21px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textPrimary;
        ctx.textBaseline = 'top';
        ctx.fillText(item.value, sx + 16, sy + 65);
        ctx.restore();
    });

    // 5. Right Side — Bottom Capabilities & Branding Well
    const stripY = 412;
    const stripH = 96;
    drawNeoInset(ctx, rightX, stripY, rightW, stripH, 20);

    ctx.save();
    ctx.font = `bold 10px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SYS.CAPABILITIES // HARDWARE_AUDIO', rightX + 20, stripY + 15);

    ctx.textAlign = 'right';
    ctx.fillStyle = NeoPalette.textDim;
    ctx.fillText('Powered by LyricFlow Devs', rightX + rightW - 20, stripY + 15);
    ctx.restore();

    const featurePills = [
        { label: 'Hi-Fi Audio', theme: 'cyan', icon: 'music', w: 126 },
        { label: 'Audio Filters', theme: 'violet', icon: 'sparkle', w: 132 },
        { label: '24/7 Mode', theme: 'mint', icon: 'clock', w: 126 },
        { label: 'Multi-Source', theme: 'coral', icon: 'play', w: 136 },
    ];

    let pillX = rightX + 18;
    for (const pill of featurePills) {
        drawLiquidGlassPill(ctx, pillX, stripY + 44, pill.w, 34, pill.label, pill.theme, {
            fontSize: 11.5,
            icon: pill.icon,
        });
        pillX += pill.w + 10;
    }

    return canvas.toBuffer('image/png');
}

/**
 * Generate a Photorealistic Neomorphism + Claymorphism + Neo-Brutalist Canvas Card for Developer Info
 * Strictly displays only stalin (1293104653650755604) and goatboost (1545852394254901324)
 * @param {object} options
 * @returns {Promise<Buffer>} PNG buffer
 */
export async function generateDevInfoCard(options = {}) {
    const {
        botName = 'LyricFlow',
        botTag = 'LyricFlow#0000',
        botAvatarUrl = null,
        developers = [],
    } = options;

    const WIDTH = 960;
    const HEIGHT = 540;
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    const devProfiles = developers.length > 0
        ? developers
        : [
            {
                name: 'stalin',
                id: '1293104653650755604',
                role: 'Lead Developer & System Creator',
                theme: 'violet',
                tags: [
                    { label: 'System Core', theme: 'violet' },
                    { label: 'Audio Engine', theme: 'indigo' },
                    { label: 'Architect', theme: 'slate' },
                ],
                avatarUrl: null,
                bannerUrl: null,
            },
            {
                name: 'goatboost',
                id: '1545852394254901324',
                role: 'Lead Developer & Bot Owner',
                theme: 'cyan',
                tags: [
                    { label: 'Bot Owner', theme: 'cyan' },
                    { label: 'UI & Systems', theme: 'mint' },
                    { label: 'Operations', theme: 'slate' },
                ],
                avatarUrl: null,
                bannerUrl: null,
            },
        ];

    // Load real API bot + developer avatars & banners concurrently
    const [botAvatarImg, ...devMedia] = await Promise.all([
        safeLoadImage(botAvatarUrl, 3500),
        ...devProfiles.map(async d => ({
            avatar: await safeLoadImage(d.avatarUrl, 3500),
            banner: await safeLoadImage(d.bannerUrl, 3500),
        })),
    ]);

    // 1. Photorealistic Brushed-Slate Base + Ambient Reflection from Bot/Dev Imagery
    drawNeoBackground(ctx, WIDTH, HEIGHT, {
        leftGlow: 'rgba(139, 92, 246, 0.18)',
        rightGlow: 'rgba(34, 211, 238, 0.16)',
        ambientImg: botAvatarImg || devMedia[0]?.avatar || null,
    });

    // 2. Top Header Extruded Neo + Brutalist Panel
    const hdrX = 32;
    const hdrY = 28;
    const hdrW = 896;
    const hdrH = 88;
    drawNeoExtrude(ctx, hdrX, hdrY, hdrW, hdrH, 22, { hardShadow: 4 });

    drawNeoGlassAvatar(ctx, botAvatarImg, hdrX + 48, hdrY + 44, 22, 'violet', botName.slice(0, 1) || 'L');

    drawBrutalistTag(ctx, hdrX + 92, hdrY + 15, 148, 25, 'DEV // ROSTER', {
        bgColor: '#F8FAFC',
        textColor: '#090B11',
        shadowColor: '#7C5CFF',
        fontSize: 10.5,
    });

    ctx.save();
    ctx.font = `bold 20px ${FONT_FAMILY}`;
    ctx.fillStyle = NeoPalette.textPrimary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`Meet the Creators Behind ${truncate(botName, 20)}`, hdrX + 92, hdrY + 49);
    ctx.restore();

    drawLiquidGlassPill(ctx, hdrX + hdrW - 282, hdrY + 27, 126, 34, '2 Architects', 'cyan', {
        fontSize: 11.5,
        icon: 'users',
    });
    drawLiquidGlassPill(ctx, hdrX + hdrW - 144, hdrY + 27, 126, 34, 'LyricFlow Devs', 'slate', {
        fontSize: 11.5,
        icon: 'sparkle',
    });

    // 3. Dual Side-by-Side Developer Cards (stalin & goatboost)
    const cardW = 436;
    const cardH = 314;
    const cardY = 134;

    devProfiles.slice(0, 2).forEach((dev, index) => {
        const cardX = index === 0 ? 32 : 492;
        const theme = dev.theme || (index === 0 ? 'violet' : 'cyan');
        const shadowHex = index === 0 ? '#7C5CFF' : '#0284C7';
        const avatarImg = devMedia[index]?.avatar || null;
        const bannerImg = devMedia[index]?.banner || null;

        // Main Extruded Neo Card with Brutalist Hard Shadow
        drawNeoExtrude(ctx, cardX, cardY, cardW, cardH, 24, { hardShadow: 4 });

        // Top Liquid Glass Ribbon inside Card
        drawLiquidGlassSurface(ctx, cardX + 18, cardY + 18, cardW - 36, 62, 18, theme, {
            waterTexture: true,
            borderWidth: 1.2,
        });
        drawBrutalistStripes(ctx, cardX + 24, cardY + 22, cardW - 48, 54, 'rgba(255, 255, 255, 0.09)', 14);

        // Overlay real Discord user banner faintly if present on user's profile
        if (bannerImg) {
            ctx.save();
            roundRectPath(ctx, cardX + 18, cardY + 18, cardW - 36, 62, 18);
            ctx.clip();
            ctx.globalAlpha = 0.45;
            const sc = Math.max((cardW - 36) / bannerImg.width, 62 / bannerImg.height);
            const bw = bannerImg.width * sc;
            const bh = bannerImg.height * sc;
            ctx.drawImage(bannerImg, cardX + 18 + ((cardW - 36) - bw) / 2, cardY + 18 + (62 - bh) / 2, bw, bh);
            ctx.restore();
        }

        // Top-right Brutalist Index Tag inside ribbon
        drawBrutalistTag(ctx, cardX + cardW - 134, cardY + 34, 98, 27, `DEV #0${index + 1}`, {
            bgColor: '#F8FAFC',
            textColor: '#090B11',
            shadowColor: shadowHex,
            fontSize: 10.5,
        });

        // Photorealistic Avatar Socket overlapping ribbon bottom-left
        const avCx = cardX + 76;
        const avCy = cardY + 80;
        drawNeoGlassAvatar(ctx, avatarImg, avCx, avCy, 42, theme, dev.name.slice(0, 1) || 'D');

        // Developer Name & Role
        const textX = cardX + 146;
        ctx.save();
        ctx.font = `bold 26px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textPrimary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(dev.name, textX, cardY + 92);

        ctx.font = `600 13px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textSecondary;
        ctx.fillText(truncate(dev.role || 'Core Developer', 36), textX, cardY + 127);
        ctx.restore();

        // Recessed Neo ID Well
        const idWellX = cardX + 20;
        const idWellY = cardY + 170;
        const idWellW = cardW - 40;
        const idWellH = 62;
        drawNeoInset(ctx, idWellX, idWellY, idWellW, idWellH, 16);

        // Liquid Glass Icon Badge inside ID Well
        const shieldTheme = drawLiquidGlassSurface(ctx, idWellX + 14, idWellY + 13, 36, 36, 11, theme, {
            borderWidth: 1.2,
        });
        drawVectorIcon(ctx, 'shield', idWellX + 32, idWellY + 31, 17, '#FFFFFF');

        ctx.save();
        ctx.font = `bold 10px ${FONT_MONO}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('DISCORD // ID', idWellX + 62, idWellY + 13);

        ctx.font = `bold 15.5px ${FONT_MONO}`;
        ctx.fillStyle = NeoPalette.textPrimary;
        ctx.fillText(String(dev.id), idWellX + 62, idWellY + 30);
        ctx.restore();

        drawLiquidGlassPill(ctx, idWellX + idWellW - 104, idWellY + 17, 90, 28, 'VERIFIED', 'mint', {
            fontSize: 10,
            mono: true,
        });

        // Bottom 3 Liquid Glass Tag Pills
        const tags = dev.tags || [
            { label: 'Core Dev', theme },
            { label: 'Bot Owner', theme: 'indigo' },
            { label: 'LyricFlow', theme: 'slate' },
        ];
        const tagY = cardY + 252;
        const tagW = 124;
        const tagGap = 12;
        tags.slice(0, 3).forEach((tag, tIdx) => {
            drawLiquidGlassPill(
                ctx,
                cardX + 20 + tIdx * (tagW + tagGap),
                tagY,
                tagW,
                34,
                tag.label,
                tag.theme,
                { fontSize: 11.5 }
            );
        });
    });

    // 4. Bottom Recessed Neo + Brutalist Footer Bar
    const footY = 466;
    drawNeoInset(ctx, 32, footY, 896, 44, 15);
    drawBrutalistStripes(ctx, 38, footY + 6, 44, 32, 'rgba(255, 255, 255, 0.05)', 10);

    ctx.save();
    ctx.font = `bold 11.5px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textSecondary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('POWERED BY LYRICFLOW DEVS  //  stalin & goatboost', 94, footY + 22);

    ctx.textAlign = 'right';
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.fillText(truncate(botTag, 32), WIDTH - 50, footY + 22);
    ctx.restore();

    return canvas.toBuffer('image/png');
}
