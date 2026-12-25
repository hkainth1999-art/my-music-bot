/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Logger Utility
 * Color-coded console logging with timestamps
 * ═══════════════════════════════════════════════════════════════
 */

const COLORS = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    dim: '\x1b[2m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    white: '\x1b[37m',
    bgRed: '\x1b[41m',
    bgGreen: '\x1b[42m',
    bgYellow: '\x1b[43m',
    bgBlue: '\x1b[44m',
    bgMagenta: '\x1b[45m',
    bgCyan: '\x1b[46m',
};

/**
 * Returns a formatted timestamp string [HH:MM:SS]
 */
function getTimestamp() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    return `${COLORS.dim}[${h}:${m}:${s}]${COLORS.reset}`;
}

const Logger = {
    info(message) {
        console.log(`${getTimestamp()} ${COLORS.bgBlue}${COLORS.white} INFO ${COLORS.reset} ${COLORS.blue}${message}${COLORS.reset}`);
    },

    success(message) {
        console.log(`${getTimestamp()} ${COLORS.bgGreen}${COLORS.white} OK ${COLORS.reset} ${COLORS.green}${message}${COLORS.reset}`);
    },

    warn(message) {
        console.log(`${getTimestamp()} ${COLORS.bgYellow}${COLORS.white} WARN ${COLORS.reset} ${COLORS.yellow}${message}${COLORS.reset}`);
    },

    error(message, error = null) {
        console.log(`${getTimestamp()} ${COLORS.bgRed}${COLORS.white} ERR ${COLORS.reset} ${COLORS.red}${message}${COLORS.reset}`);
        if (error?.stack) {
            console.error(`${COLORS.dim}${error.stack}${COLORS.reset}`);
        } else if (error) {
            const detail = typeof error === 'string' ? error : (error.message || JSON.stringify(error));
            console.error(`${COLORS.dim}${detail}${COLORS.reset}`);
        }
    },

    debug(message) {
        if (process.env.DEBUG === 'true') {
            console.log(`${getTimestamp()} ${COLORS.bgMagenta}${COLORS.white} DBG ${COLORS.reset} ${COLORS.magenta}${message}${COLORS.reset}`);
        }
    },

    music(message) {
        console.log(`${getTimestamp()} ${COLORS.bgCyan}${COLORS.white} ♪ ${COLORS.reset} ${COLORS.cyan}${message}${COLORS.reset}`);
    },

    lavalink(message) {
        console.log(`${getTimestamp()} ${COLORS.bgMagenta}${COLORS.white} LAVA ${COLORS.reset} ${COLORS.magenta}${message}${COLORS.reset}`);
    },

    lava(message) {
        console.log(`${getTimestamp()} ${COLORS.bgMagenta}${COLORS.white} LAVA ${COLORS.reset} ${COLORS.magenta}${message}${COLORS.reset}`);
    },

    ready(message) {
        console.log(`\n${COLORS.bright}${COLORS.cyan}╔══════════════════════════════════════════╗${COLORS.reset}`);
        console.log(`${COLORS.bright}${COLORS.cyan}║${COLORS.reset}  ${COLORS.bright}${COLORS.white}♪ LyricFlow${COLORS.reset} ${COLORS.dim}— ${message}${COLORS.reset}`);
        console.log(`${COLORS.bright}${COLORS.cyan}╚══════════════════════════════════════════╝${COLORS.reset}\n`);
    }
};

export default Logger;
