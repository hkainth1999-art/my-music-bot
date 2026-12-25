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
    drawNeoGlassAvatar,
    drawArcGauge,
    drawLineGraph,
    drawVectorIcon,
    safeLoadImage,
    drawFooterBranding,
} from './CanvasTheme.js';
import { formatBytes } from '../utils/formatters.js';

/**
 * Generate a Photorealistic Liquid Glassmorphism + Neomorphism Canvas Card for Bot Statistics
 * @param {object} statsData
 * @returns {Promise<Buffer>} PNG Buffer
 */
export async function generateStatsCard(statsData = {}) {
    const {
        botName = 'LyricFlow',
        botTag = 'LyricFlow#0000',
        botAvatarUrl = null,
        botBannerUrl = null,
        uptime = '0s',
        wsPing = '0ms',
        restPing = '0ms',
        mongoLatency = 'Connected',
        guildCount = 0,
        userCount = 0,
        activePlayers = 0,
        commandCount = 52,
        usedSystemMem = 0,
        totalSystemMem = 1,
        freeSystemMem = 0,
        memUsage = { rss: 0, heapUsed: 0, heapTotal: 0 },
        onlineNodes = 0,
        totalNodes = 1,
        avgLavalinkPing = '0ms',
        clusterHistory = [18, 22, 19, 25, 21, 28, 24, 20, 22, 19],
    } = statsData;

    const WIDTH = 960;
    const HEIGHT = 540;
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    // Fetch real bot avatar/banner
    const [avatarImg, bannerImg] = await Promise.all([
        safeLoadImage(botAvatarUrl, 3500),
        safeLoadImage(botBannerUrl, 3500),
    ]);

    // 1. Satin Obsidian Base with Ambient Reflection & Procedural Water Caustics
    drawNeoBackground(ctx, WIDTH, HEIGHT, {
        leftGlow: 'rgba(56, 189, 248, 0.18)',
        rightGlow: 'rgba(139, 92, 246, 0.16)',
        ambientImg: bannerImg || avatarImg,
        enableWater: true,
    });

    // 2. Left Hero Panel (Neomorphic Extrusion + Liquid Glass Elements)
    const leftX = 32;
    const leftY = 32;
    const leftW = 310;
    const leftH = 476;
    drawNeoExtrude(ctx, leftX, leftY, leftW, leftH, 24, { hardShadow: 4 });

    // Avatar in Liquid Glass Halo Ring
    const leftCx = leftX + leftW / 2;
    drawNeoGlassAvatar(ctx, avatarImg, leftCx, leftY + 70, 48, 'cyan', botName.slice(0, 1) || 'L');

    // Bot Title & Online Badge
    ctx.save();
    ctx.font = `bold 20px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(botName, leftCx, leftY + 128);

    ctx.font = `bold 10px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.fillText('SYSTEM ANALYTICS // REALTIME', leftCx, leftY + 152);
    ctx.restore();

    // Liquid Glass Status Badge
    drawLiquidGlassPill(ctx, leftCx - 58, leftY + 172, 116, 26, 'ALL SYSTEMS GO', 'mint', {
        fontSize: 10,
        icon: 'dot',
        mono: true,
    });

    // Inset Metrics Tray for Latencies & Uptime
    const trayX = leftX + 16;
    const trayY = leftY + 212;
    const trayW = leftW - 32;
    const trayH = 152;
    drawNeoInset(ctx, trayX, trayY, trayW, trayH, 16);

    const latencies = [
        { label: 'Gateway WS', val: wsPing, theme: 'cyan', icon: 'ping' },
        { label: 'REST API', val: restPing, theme: 'violet', icon: 'clock' },
        { label: 'MongoDB', val: mongoLatency, theme: 'mint', icon: 'sparkle' },
        { label: 'Bot Uptime', val: uptime, theme: 'amber', icon: 'clock' },
    ];

    latencies.forEach((row, idx) => {
        const ry = trayY + 10 + idx * 34;

        ctx.save();
        ctx.font = `bold 11px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textSecondary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        drawVectorIcon(ctx, row.icon, trayX + 18, ry + 12, 12, NeoPalette.textMuted);
        ctx.fillText(row.label, trayX + 34, ry + 12.5);
        ctx.restore();

        drawLiquidGlassPill(ctx, trayX + trayW - 98, ry, 88, 24, row.val, row.theme, {
            fontSize: 10.5,
            mono: true,
        });
    });

    // Bottom Network Summary Well (Guilds, Users, Players)
    const netY = leftY + 376;
    const netH = 84;
    drawLiquidGlassSurface(ctx, trayX, netY, trayW, netH, 16, 'slate', { waterTexture: false });

    const netCols = [
        { label: 'SERVERS', val: `${guildCount}`, icon: 'server' },
        { label: 'USERS', val: userCount > 9999 ? `${(userCount / 1000).toFixed(1)}k` : `${userCount}`, icon: 'users' },
        { label: 'PLAYERS', val: `${activePlayers}`, icon: 'music' },
    ];
    const colW = trayW / 3;
    netCols.forEach((col, idx) => {
        const cx = trayX + idx * colW + colW / 2;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        drawVectorIcon(ctx, col.icon, cx, netY + 24, 14, '#38BDF8');

        ctx.font = `bold 15px ${FONT_MONO}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(col.val, cx, netY + 45);

        ctx.font = `bold 8.5px ${FONT_MONO}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.fillText(col.label, cx, netY + 63);
        ctx.restore();
    });

    // 3. Right Side Top Panel: Memory Allocation Gauges (Extrusion + Liquid Glass)
    const rightX = 360;
    const rightY = 32;
    const rightW = 568;
    const topH = 226;
    drawNeoExtrude(ctx, rightX, rightY, rightW, topH, 24, { hardShadow: 4 });

    // Section Header
    ctx.save();
    ctx.font = `bold 11px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('MEMORY ALLOCATION // SYSTEM & PROCESS', rightX + 22, rightY + 18);
    ctx.restore();

    drawLiquidGlassPill(ctx, rightX + rightW - 146, rightY + 14, 126, 24, 'REAL-TIME HEAP', 'slate', {
        fontSize: 10,
        mono: true,
    });

    // Gauge 1: System RAM Load %
    const sysRatio = totalSystemMem > 0 ? (usedSystemMem / totalSystemMem) : 0;
    const sysPercent = Math.round(sysRatio * 100);
    const gauge1Cx = rightX + 110;
    const gauge1Cy = rightY + 120;
    drawArcGauge(ctx, gauge1Cx, gauge1Cy, 56, sysPercent, 100, {
        title: 'System RAM',
        theme: 'cyan',
        strokeWidth: 9,
    });

    // Gauge 2: Process Memory Heap Load %
    const heapRatio = memUsage.heapTotal > 0 ? (memUsage.heapUsed / memUsage.heapTotal) : 0;
    const heapPercent = Math.round(heapRatio * 100);
    const gauge2Cx = rightX + 260;
    const gauge2Cy = rightY + 120;
    drawArcGauge(ctx, gauge2Cx, gauge2Cy, 56, heapPercent, 100, {
        title: 'V8 Heap',
        theme: 'violet',
        strokeWidth: 9,
    });

    // Detailed Memory Metrics Cards on Right of Gauges
    const memDetailX = rightX + 350;
    const memDetailW = rightW - 370;
    const memCards = [
        { label: 'System RAM Used', val: `${formatBytes(usedSystemMem)} / ${formatBytes(totalSystemMem)}`, theme: 'cyan' },
        { label: 'Free RAM Available', val: formatBytes(freeSystemMem), theme: 'mint' },
        { label: 'Process RSS Memory', val: formatBytes(memUsage.rss), theme: 'violet' },
        { label: 'V8 Heap Used', val: formatBytes(memUsage.heapUsed), theme: 'indigo' },
    ];

    memCards.forEach((c, idx) => {
        const my = rightY + 54 + idx * 38;
        drawLiquidGlassSurface(ctx, memDetailX, my, memDetailW, 32, 10, 'slate', {
            waterTexture: false,
            borderWidth: 1,
        });

        ctx.save();
        ctx.font = `bold 10px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textSecondary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.label, memDetailX + 12, my + 16);

        ctx.font = `bold 10.5px ${FONT_MONO}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'right';
        ctx.fillText(c.val, memDetailX + memDetailW - 12, my + 16);
        ctx.restore();
    });

    // 4. Right Side Bottom Panel: Lavalink Cluster Audio Latency & Throughput Graph
    const botH = 232;
    const botY = rightY + topH + 18;
    drawNeoExtrude(ctx, rightX, botY, rightW, botH, 24, { hardShadow: 4 });

    // Header
    ctx.save();
    ctx.font = `bold 11px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('LAVALINK AUDIO CLUSTER // LOAD & LATENCY', rightX + 22, botY + 18);
    ctx.restore();

    drawLiquidGlassPill(ctx, rightX + rightW - 220, botY + 14, 110, 24, `${onlineNodes}/${totalNodes} NODES ONLINE`, 'mint', {
        fontSize: 10,
        mono: true,
        icon: 'dot',
    });

    drawLiquidGlassPill(ctx, rightX + rightW - 100, botY + 14, 82, 24, `AVG: ${avgLavalinkPing}`, 'cyan', {
        fontSize: 10,
        mono: true,
    });

    // Graph Container Well (Recessed with Liquid Glass)
    const graphX = rightX + 18;
    const graphY = botY + 50;
    const graphW = rightW - 36;
    const graphH = 142;
    drawNeoInset(ctx, graphX, graphY, graphW, graphH, 16);

    // Render Bézier curve line graph
    drawLineGraph(ctx, graphX + 12, graphY + 14, graphW - 24, graphH - 38, clusterHistory, {
        strokeColor: '#38BDF8',
        fillColorTop: 'rgba(56, 189, 248, 0.35)',
        fillColorBot: 'rgba(139, 92, 246, 0.02)',
        lineWidth: 2.8,
        showGrid: true,
        showPoints: true,
        unit: 'ms',
    });

    // Bottom Graph Legend
    ctx.save();
    ctx.font = `bold 9.5px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('NODE 1 (PRIMARY) ──── NODE 2 (MAIN BALANCED) ──── NODE 3 (STANDBY)', graphX + 16, graphY + graphH - 8);

    ctx.textAlign = 'right';
    ctx.fillText('LAVALINK v4 HIGH-PERFORMANCE AUDIO PIPELINE', graphX + graphW - 16, graphY + graphH - 8);
    ctx.restore();

    // 5. Watermark Footer
    drawFooterBranding(ctx, WIDTH, HEIGHT, '♪ LyricFlow Analytics Engine // Liquid Glassmorphism v2', 36, 14);

    return canvas.toBuffer('image/png');
}

