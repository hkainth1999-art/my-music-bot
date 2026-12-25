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
    drawLiquidGlassCircle,
    drawArcGauge,
    drawLineGraph,
    drawLiquidBarGraph,
    drawVectorIcon,
    drawFooterBranding,
} from './CanvasTheme.js';
import { formatBytes, formatUptime, truncate } from '../utils/formatters.js';

/**
 * Generate Photorealistic Cluster Overview Canvas Card for Lavalink Nodes
 * @param {object} clusterData
 * @returns {Promise<Buffer>} PNG Buffer
 */
export async function generateNodeOverviewCard(clusterData = {}) {
    const {
        nodes = [],
        totalPlayers = 0,
        totalPlaying = 0,
        avgPing = '18ms',
        clusterTimeline = [14, 18, 16, 22, 19, 25, 20, 18, 21, 17],
    } = clusterData;

    const WIDTH = 960;
    const HEIGHT = 540;
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    // 1. Deep Obsidian Neomorphic Backdrop with Fluid Caustics
    drawNeoBackground(ctx, WIDTH, HEIGHT, {
        leftGlow: 'rgba(56, 189, 248, 0.18)',
        rightGlow: 'rgba(139, 92, 246, 0.16)',
        enableWater: true,
    });

    // 2. Top Header Chassis
    const hdrX = 32;
    const hdrY = 28;
    const hdrW = 896;
    const hdrH = 76;
    drawNeoExtrude(ctx, hdrX, hdrY, hdrW, hdrH, 20, { hardShadow: 3 });

    ctx.save();
    ctx.font = `bold 22px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawVectorIcon(ctx, 'music', hdrX + 30, hdrY + hdrH / 2, 18, '#38BDF8');
    ctx.fillText('Lavalink Audio Cluster Monitor', hdrX + 50, hdrY + hdrH / 2 - 8);

    ctx.font = `bold 10px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.fillText('DISTRIBUTED LOAD BALANCING // LAVALINK v4 ENGINE', hdrX + 50, hdrY + hdrH / 2 + 13);
    ctx.restore();

    const onlineCount = nodes.filter(n => n.isConnected).length;
    drawLiquidGlassPill(ctx, hdrX + hdrW - 350, hdrY + 24, 116, 28, `${onlineCount}/${nodes.length} ONLINE`, 'mint', {
        fontSize: 10.5,
        mono: true,
        icon: 'dot',
    });

    drawLiquidGlassPill(ctx, hdrX + hdrW - 222, hdrY + 24, 108, 28, `${totalPlayers} PLAYERS`, 'violet', {
        fontSize: 10.5,
        mono: true,
        icon: 'play',
    });

    drawLiquidGlassPill(ctx, hdrX + hdrW - 102, hdrY + 24, 86, 28, `AVG ${avgPing}`, 'cyan', {
        fontSize: 10.5,
        mono: true,
        icon: 'ping',
    });

    // 3. Middle 3-Column Node Cards (Liquid Glass)
    const cardY = 120;
    const cardH = 208;
    const gap = 16;
    const cardW = (hdrW - gap * 2) / 3;

    nodes.forEach((node, idx) => {
        const cx = hdrX + idx * (cardW + gap);
        const isOnline = node.isConnected;
        const theme = node.theme || (idx === 0 ? 'cyan' : idx === 1 ? 'violet' : 'amber');

        // Neomorphic frame with interior liquid glass surface
        drawNeoExtrude(ctx, cx, cardY, cardW, cardH, 20, { hardShadow: 3 });
        drawLiquidGlassSurface(ctx, cx + 10, cardY + 10, cardW - 20, cardH - 20, 16, theme, {
            waterTexture: true,
            borderWidth: 1.2,
        });

        // Node Title & Role Badge
        ctx.save();
        ctx.font = `bold 14px ${FONT_FAMILY}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(truncate(node.name || `Node ${idx + 1}`, 16), cx + 22, cardY + 22, cardW - 124);

        ctx.font = `bold 9.5px ${FONT_MONO}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.fillText(truncate(node.role || 'Balanced Audio Node', 24), cx + 22, cardY + 41, cardW - 124);
        ctx.restore();

        // Status indicator pill
        drawLiquidGlassPill(ctx, cx + cardW - 96, cardY + 20, 76, 22, isOnline ? 'ONLINE' : 'OFFLINE', isOnline ? 'mint' : 'coral', {
            fontSize: 9,
            mono: true,
            icon: 'dot',
        });

        // Mini Gauges & Metrics inside Node Card
        const metricY = cardY + 68;
        const pingVal = node.ping >= 0 ? `${node.ping}ms` : 'Offline';
        const cpuVal = `${(node.cpuLoad || 0).toFixed(1)}%`;
        const ramVal = node.ramUsed ? formatBytes(node.ramUsed) : '0 MB';

        // Ping Row
        drawLiquidGlassPill(ctx, cx + 20, metricY, cardW - 40, 26, `Ping Latency: ${pingVal}`, isOnline ? 'cyan' : 'slate', {
            fontSize: 10,
            icon: 'ping',
            align: 'left',
            paddingX: 10,
        });

        // CPU Usage Row
        drawLiquidGlassPill(ctx, cx + 20, metricY + 32, cardW - 40, 26, `CPU Load: ${cpuVal}`, 'violet', {
            fontSize: 10,
            icon: 'sparkle',
            align: 'left',
            paddingX: 10,
        });

        // RAM Usage Row
        drawLiquidGlassPill(ctx, cx + 20, metricY + 64, cardW - 40, 26, `RAM Alloc: ${ramVal}`, 'slate', {
            fontSize: 10,
            icon: 'server',
            align: 'left',
            paddingX: 10,
        });

        // Bottom Players Stream Count
        ctx.save();
        ctx.font = `bold 10px ${FONT_MONO}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`ACTIVE STREAMS: ${node.players || 0} (${node.playing || 0} PLAYING)`, cx + cardW / 2, cardY + cardH - 18);
        ctx.restore();
    });

    // 4. Bottom Timeline Graph Chassis (Cluster Load Curve)
    const graphY = 344;
    const graphH = 162;
    drawNeoExtrude(ctx, hdrX, graphY, hdrW, graphH, 20, { hardShadow: 3 });

    ctx.save();
    ctx.font = `bold 11px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CLUSTER LOAD DISTRIBUTION TIMELINE // PACKET THROUGHPUT', hdrX + 22, graphY + 16);

    ctx.textAlign = 'right';
    ctx.fillStyle = NeoPalette.textDim;
    ctx.fillText('DYNAMIC ADAPTIVE AUDIO STREAMING', hdrX + hdrW - 22, graphY + 16);
    ctx.restore();

    // Recessed Well for Bézier Curve Graph
    const gWellX = hdrX + 16;
    const gWellY = graphY + 42;
    const gWellW = hdrW - 32;
    const gWellH = graphH - 58;
    drawNeoInset(ctx, gWellX, gWellY, gWellW, gWellH, 14);

    drawLineGraph(ctx, gWellX + 12, gWellY + 12, gWellW - 24, gWellH - 24, clusterTimeline, {
        strokeColor: '#38BDF8',
        fillColorTop: 'rgba(56, 189, 248, 0.35)',
        fillColorBot: 'rgba(139, 92, 246, 0.02)',
        lineWidth: 2.6,
        showGrid: true,
        showPoints: true,
        unit: '%',
    });

    // Watermark footer
    drawFooterBranding(ctx, WIDTH, HEIGHT, '♪ LyricFlow Audio Network // Liquid Cluster Monitor', 36, 12);

    return canvas.toBuffer('image/png');
}

/**
 * Generate Photorealistic Node Detail Canvas Card with Real-Time CPU Graph & Memory
 * @param {object} nodeData
 * @returns {Promise<Buffer>} PNG Buffer
 */
export async function generateNodeDetailCard(nodeData = {}) {
    const {
        name = 'LyricFlow-Node-1',
        role = 'Primary Master Node',
        theme = 'cyan',
        isConnected = true,
        ping = 16,
        stats = {},
        cpuTimeline = [12, 15, 14, 20, 18, 26, 22, 19, 21, 16],
    } = nodeData;

    const WIDTH = 960;
    const HEIGHT = 540;
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext('2d');

    // 1. Deep Obsidian Neomorphic Backdrop
    drawNeoBackground(ctx, WIDTH, HEIGHT, {
        leftGlow: 'rgba(56, 189, 248, 0.18)',
        rightGlow: 'rgba(139, 92, 246, 0.16)',
        enableWater: true,
    });

    // 2. Left Hero Column (Node Profile & Radial Gauges)
    const leftX = 32;
    const leftY = 32;
    const leftW = 320;
    const leftH = 476;
    drawNeoExtrude(ctx, leftX, leftY, leftW, leftH, 24, { hardShadow: 4 });

    // Node Title & Role
    const leftCx = leftX + leftW / 2;
    ctx.save();
    ctx.font = `bold 20px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(truncate(name, 22), leftCx, leftY + 26, leftW - 36);

    ctx.font = `bold 10.5px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.fillText(role.toUpperCase(), leftCx, leftY + 52);
    ctx.restore();

    // Status Pill
    drawLiquidGlassPill(ctx, leftCx - 64, leftY + 76, 128, 28, isConnected ? 'CONNECTED & ACTIVE' : 'DISCONNECTED', isConnected ? 'mint' : 'coral', {
        fontSize: 10,
        mono: true,
        icon: 'dot',
    });

    // Circular Arc Gauge for Lavalink CPU %
    const cpuLava = stats.cpu?.lavalinkLoad ? Math.round(stats.cpu.lavalinkLoad * 100) : 0;
    const gaugeY = leftY + 185;
    drawArcGauge(ctx, leftCx - 65, gaugeY, 52, cpuLava, 100, {
        title: 'Lavalink CPU',
        theme: 'cyan',
        strokeWidth: 9,
    });

    // Circular Arc Gauge for System CPU %
    const cpuSys = stats.cpu?.systemLoad ? Math.round(stats.cpu.systemLoad * 100) : 0;
    drawArcGauge(ctx, leftCx + 65, gaugeY, 52, cpuSys, 100, {
        title: 'System CPU',
        theme: 'violet',
        strokeWidth: 9,
    });

    // Node Metrics Inset Tray
    const trayX = leftX + 16;
    const trayY = leftY + 268;
    const trayW = leftW - 32;
    const trayH = 188;
    drawNeoInset(ctx, trayX, trayY, trayW, trayH, 18);

    const metrics = [
        { label: 'WebSocket Ping', val: ping >= 0 ? `${ping}ms` : 'Offline', theme: 'cyan', icon: 'ping' },
        { label: 'Active Players', val: `${stats.players || 0} (${stats.playingPlayers || 0} playing)`, theme: 'violet', icon: 'play' },
        { label: 'Node Uptime', val: stats.uptime ? formatUptime(stats.uptime) : 'Online', theme: 'mint', icon: 'clock' },
        { label: 'Memory In Use', val: stats.memory?.used ? formatBytes(stats.memory.used) : '0 MB', theme: 'amber', icon: 'server' },
    ];

    metrics.forEach((m, idx) => {
        const my = trayY + 12 + idx * 42;
        drawLiquidGlassSurface(ctx, trayX + 8, my, trayW - 16, 34, 10, 'slate', {
            waterTexture: false,
            borderWidth: 1,
        });

        ctx.save();
        ctx.font = `bold 10.5px ${FONT_FAMILY}`;
        ctx.fillStyle = NeoPalette.textSecondary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        drawVectorIcon(ctx, m.icon, trayX + 22, my + 17, 12, NeoPalette.textMuted);
        ctx.fillText(m.label, trayX + 38, my + 17.5);

        ctx.font = `bold 11px ${FONT_MONO}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'right';
        ctx.fillText(m.val, trayX + trayW - 20, my + 17.5);
        ctx.restore();
    });

    // 3. Right Side Top: Real-Time CPU Bézier Graph (Liquid Glass)
    const rightX = 372;
    const rightY = 32;
    const rightW = 556;
    const graphH = 224;
    drawNeoExtrude(ctx, rightX, rightY, rightW, graphH, 24, { hardShadow: 4 });

    ctx.save();
    ctx.font = `bold 11px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CPU LOAD TIMELINE GRAPH // CONTINUOUS SAMPLING', rightX + 22, rightY + 18);
    ctx.restore();

    drawLiquidGlassPill(ctx, rightX + rightW - 146, rightY + 14, 126, 24, `CURRENT: ${cpuLava}%`, 'cyan', {
        fontSize: 10,
        mono: true,
    });

    const gWellX2 = rightX + 16;
    const gWellY2 = rightY + 48;
    const gWellW2 = rightW - 32;
    const gWellH2 = graphH - 64;
    drawNeoInset(ctx, gWellX2, gWellY2, gWellW2, gWellH2, 16);

    drawLineGraph(ctx, gWellX2 + 12, gWellY2 + 12, gWellW2 - 24, gWellH2 - 24, cpuTimeline, {
        strokeColor: '#38BDF8',
        fillColorTop: 'rgba(56, 189, 248, 0.40)',
        fillColorBot: 'rgba(139, 92, 246, 0.02)',
        lineWidth: 2.8,
        showGrid: true,
        showPoints: true,
        unit: '%',
    });

    // 4. Right Side Bottom: Memory Allocation & Frame Stats (Liquid Glass Wells)
    const memH = 234;
    const memY = rightY + graphH + 18;
    drawNeoExtrude(ctx, rightX, memY, rightW, memH, 24, { hardShadow: 4 });

    ctx.save();
    ctx.font = `bold 11px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('MEMORY ALLOCATION & AUDIO FRAME PERFORMANCE', rightX + 22, memY + 18);
    ctx.restore();

    // 4 Liquid Glass Cards for Memory Breakdown & Audio Frames
    const mem = stats.memory || {};
    const frames = stats.frameStats || {};

    const subCards = [
        { title: 'Allocated RAM', val: mem.allocated ? formatBytes(mem.allocated) : '0 MB', theme: 'cyan' },
        { title: 'Reservable RAM', val: mem.reservable ? formatBytes(mem.reservable) : '0 MB', theme: 'mint' },
        { title: 'Frames Sent', val: `${frames.sent || 0}`, theme: 'violet' },
        { title: 'Frames Deficit', val: `${frames.deficit || 0}`, theme: (frames.deficit > 0 ? 'coral' : 'slate') },
    ];

    const cardGridW = (rightW - 32 - 16) / 2;
    const cardGridH = 68;

    subCards.forEach((c, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const scx = rightX + 16 + col * (cardGridW + 16);
        const scy = memY + 48 + row * (cardGridH + 12);

        drawLiquidGlassSurface(ctx, scx, scy, cardGridW, cardGridH, 14, c.theme, {
            waterTexture: false,
            borderWidth: 1.2,
        });

        ctx.save();
        ctx.font = `bold 10px ${FONT_MONO}`;
        ctx.fillStyle = NeoPalette.textMuted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(c.title.toUpperCase(), scx + 16, scy + 14);

        ctx.font = `bold 18px ${FONT_MONO}`;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(c.val, scx + 16, scy + 34);
        ctx.restore();
    });

    // Bottom Audio Transport Badge
    const btmPillY = memY + memH - 32;
    ctx.save();
    ctx.font = `bold 10px ${FONT_MONO}`;
    ctx.fillStyle = NeoPalette.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('TRANSPORT: WebSocket RFC 6455 // OPUS AUDIO STREAM // ZERO LATENCY LOSS', rightX + 22, btmPillY);
    ctx.restore();

    drawFooterBranding(ctx, WIDTH, HEIGHT, '♪ LyricFlow Audio Network // Liquid Node Inspector', 36, 12);

    return canvas.toBuffer('image/png');
}

