import 'dotenv/config';

const TIMEOUT_MS = 5000;

/**
 * Collect configured Lavalink nodes from environment variables.
 */
function getConfiguredNodes() {
    const nodes = [
        {
            name: process.env.LAVALINK_NAME || 'LyricFlow-Node-1',
            host: process.env.LAVALINK_HOST || 'localhost',
            port: process.env.LAVALINK_PORT || '2333',
            auth: process.env.LAVALINK_PASSWORD || 'youshallnotpass',
            secure: process.env.LAVALINK_SECURE === 'true',
        },
    ];

    if (process.env.LAVALINK_NODE2_HOST) {
        nodes.push({
            name: process.env.LAVALINK_NODE2_NAME || 'LyricFlow-Backup-1',
            host: process.env.LAVALINK_NODE2_HOST,
            port: process.env.LAVALINK_NODE2_PORT || '2333',
            auth: process.env.LAVALINK_NODE2_PASSWORD || process.env.LAVALINK_PASSWORD || 'youshallnotpass',
            secure: process.env.LAVALINK_NODE2_SECURE === 'true',
        });
    }

    if (process.env.LAVALINK_NODE3_HOST) {
        nodes.push({
            name: process.env.LAVALINK_NODE3_NAME || 'LyricFlow-Backup-2',
            host: process.env.LAVALINK_NODE3_HOST,
            port: process.env.LAVALINK_NODE3_PORT || '2333',
            auth: process.env.LAVALINK_NODE3_PASSWORD || process.env.LAVALINK_PASSWORD || 'youshallnotpass',
            secure: process.env.LAVALINK_NODE3_SECURE === 'true',
        });
    }

    return nodes;
}

/**
 * Fetch a Lavalink REST endpoint with timeout and error formatting.
 */
async function fetchEndpoint(url, headers = {}) {
    const start = Date.now();
    try {
        const res = await fetch(url, {
            headers,
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const latency = Date.now() - start;
        const text = await res.text();
        let data = text;
        try {
            data = JSON.parse(text);
        } catch {
            // Plain-text response (e.g., /version)
        }
        return { ok: res.ok, status: res.status, latency, data };
    } catch (err) {
        const code = typeof err?.cause?.code === 'string'
            ? err.cause.code
            : (typeof err?.code === 'string' ? err.code : null);
        const reason = err?.name === 'TimeoutError'
            ? `Timed out after ${TIMEOUT_MS}ms`
            : (code || err?.message || 'Request failed');
        return { ok: false, status: 0, latency: Date.now() - start, error: reason };
    }
}

/**
 * Verify WebSocket handshake and Lavalink v4 ready event.
 */
async function testWebSocket(wsUrl, auth) {
    let WebSocket;
    try {
        ({ default: WebSocket } = await import('ws'));
    } catch {
        return { ok: false, skipped: true, error: 'ws module not available' };
    }

    return new Promise((resolve) => {
        const start = Date.now();
        let settled = false;

        const ws = new WebSocket(wsUrl, {
            headers: {
                Authorization: auth,
                'User-Id': process.env.CLIENT_ID || '100000000000000000',
                'Client-Name': 'LyricFlow-HealthCheck/1.0.0',
            },
            handshakeTimeout: TIMEOUT_MS,
        });

        const finish = (result, graceful = false) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (graceful) {
                let doneCalled = false;
                const done = () => {
                    if (doneCalled) return;
                    doneCalled = true;
                    try { ws.terminate(); } catch {}
                    resolve(result);
                };
                ws.once('close', done);
                setTimeout(done, 150).unref?.();
                try { ws.close(1000, 'Health check complete'); } catch { done(); }
            } else {
                try { ws.terminate(); } catch {}
                resolve(result);
            }
        };

        const timer = setTimeout(() => {
            finish({ ok: false, error: `Timed out after ${TIMEOUT_MS}ms` });
        }, TIMEOUT_MS);

        ws.on('message', (raw) => {
            try {
                const msg = JSON.parse(raw.toString());
                if (msg.op === 'ready') {
                    finish({ ok: true, latency: Date.now() - start, sessionId: msg.sessionId }, true);
                }
            } catch {
                // Ignore non-JSON frames
            }
        });

        ws.on('unexpected-response', (_req, res) => {
            finish({ ok: false, error: `HTTP ${res.statusCode} ${res.statusMessage || ''}`.trim() });
        });

        ws.on('error', (err) => {
            finish({ ok: false, error: err?.code || err?.message || 'Socket error' });
        });

        ws.on('close', (code, reason) => {
            if (!settled) {
                finish({ ok: false, error: `Closed early (code ${code}${reason ? `: ${reason}` : ''})` });
            }
        });
    });
}

/**
 * Run REST, auth, stats, and WebSocket checks against one Lavalink node.
 */
async function checkNode(node) {
    const httpProto = node.secure ? 'https' : 'http';
    const wsProto = node.secure ? 'wss' : 'ws';
    const baseHttp = `${httpProto}://${node.host}:${node.port}`;
    const wsUrl = `${wsProto}://${node.host}:${node.port}/v4/websocket`;
    const authHeaders = { Authorization: node.auth };

    console.log(`\nChecking ${node.name} (${baseHttp})...`);

    const versionRes = await fetchEndpoint(`${baseHttp}/version`, authHeaders);
    if (!versionRes.ok && versionRes.status === 0) {
        console.log(`  [FAIL] Cannot reach server (${versionRes.error})`);
        console.log(`  Status: NOT RUNNING or unreachable`);
        return false;
    }

    if (versionRes.ok) {
        const version = typeof versionRes.data === 'string' ? versionRes.data.trim() : 'unknown';
        console.log(`  [PASS] REST reachable (${versionRes.latency}ms) | Version: ${version}`);
    } else {
        console.log(`  [WARN] REST reachable (${versionRes.latency}ms) | /version returned HTTP ${versionRes.status}`);
    }

    const infoRes = await fetchEndpoint(`${baseHttp}/v4/info`, authHeaders);
    if (!infoRes.ok) {
        const hint = infoRes.status === 401 || infoRes.status === 403 ? ' (check LAVALINK_PASSWORD)' : '';
        console.log(`  [FAIL] Auth / v4 info failed: HTTP ${infoRes.status}${hint}`);
        return false;
    }

    const sources = Array.isArray(infoRes.data?.sourceManagers)
        ? infoRes.data.sourceManagers.join(', ')
        : 'none';
    console.log(`  [PASS] Auth valid | Sources: ${sources}`);

    const statsRes = await fetchEndpoint(`${baseHttp}/v4/stats`, authHeaders);
    if (statsRes.ok && statsRes.data) {
        const { players = 0, playingPlayers = 0, uptime = 0 } = statsRes.data;
        const uptimeSec = Math.floor(uptime / 1000);
        console.log(`  [INFO] Players: ${playingPlayers}/${players} active | Uptime: ${uptimeSec}s`);
    }

    const wsRes = await testWebSocket(wsUrl, node.auth);
    if (wsRes.ok) {
        console.log(`  [PASS] WebSocket ready (${wsRes.latency}ms) | Session: ${wsRes.sessionId}`);
        console.log(`  Status: RUNNING`);
        return true;
    }

    if (wsRes.skipped) {
        console.log(`  [WARN] WebSocket check skipped (${wsRes.error})`);
        console.log(`  Status: RUNNING (REST verified)`);
        return true;
    }

    console.log(`  [FAIL] WebSocket failed: ${wsRes.error}`);
    console.log(`  Status: DEGRADED (REST up, WebSocket failed)`);
    return false;
}

async function main() {
    const nodes = getConfiguredNodes();
    let allPassed = true;

    for (const node of nodes) {
        const ok = await checkNode(node);
        if (!ok) allPassed = false;
    }

    console.log('');
    if (!allPassed) {
        process.exitCode = 1;
    }
}

main();
