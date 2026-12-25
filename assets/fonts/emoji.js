/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Emoji Configuration & Helpers
 * Replace any emoji string or Discord emoji ID with your own here!
 * ═══════════════════════════════════════════════════════════════
 */

import { parseEmoji } from 'discord.js';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const emojiJsonPath = join(__dirname, '..', '..', 'emojis.json');

let jsonEmojis = {};
try {
    jsonEmojis = JSON.parse(readFileSync(emojiJsonPath, 'utf-8'));
} catch {
    jsonEmojis = {};
}

/**
 * Get emoji from emojis.json or fallback string
 * @param {string} category
 * @param {string} name
 * @param {string} [fallback='']
 * @returns {string}
 */
export function e(category, name, fallback = '') {
    return jsonEmojis?.[category]?.[name] ?? fallback;
}

/**
 * Safely parse custom animated/static Discord emoji strings (<:name:id> or <a:name:id>)
 * or standard unicode emojis for Discord.js builders.
 * @param {string} emojiStr
 * @returns {object|string|undefined}
 */
export function safeEmoji(emojiStr) {
    if (!emojiStr) return undefined;
    const parsed = parseEmoji(emojiStr);
    if (!parsed) return undefined;
    if (parsed.id) {
        return { name: parsed.name, id: parsed.id, animated: parsed.animated || false };
    }
    return parsed.name;
}

/**
 * Centralized Emoji Dictionary
 * YOU CAN REPLACE ANY EMOJI STRING OR CUSTOM DISCORD EMOJI ID WITH YOUR OWN HERE!
 */
export const Emoji = {
    // ─── Player & Playback Controls ─────────────────────────
    PLAYING: e('player', 'playing', '<a:4778musicrecordspin:1515296552841773176>'),
    PLAY: e('player', 'play', '<:play:1506522234800308315>'),
    PAUSE: e('player', 'pause', '<:pause:1506522112809107466>'),
    SKIP: e('player', 'skip', '<:next:1506522760405450904>'),
    STOP: e('player', 'stop', '<:whitesquare:1506522394628722829>'),
    STOPPED: e('player', 'stop', '<a:stop:1531637225132130465>'),
    PAUSED: e('player', 'pause', '<:pause:1506522112809107466>'),
    PREVIOUS: e('player', 'previous', '<:m_previous:1506522773156139059>'),
    REWIND: e('player', 'rewind', '<:Backward:1506522849634947213>'),
    FORWARD: e('player', 'forward', '<:skip:1506522728864419925>'),
    SHUFFLE: e('player', 'shuffle', '<:shuffle:1506523007097634869>'),
    QUEUE: e('player', 'queue', '<:queue:1506523081869365289>'),
    VOLUME: e('player', 'volume', '<:volume:1506531410822041699>'),
    VOLUME_MUTE: e('player', 'volume_mute', '<:music1:1531637695976181870>'),
    AUTOPLAY: e('custom', 'autoplay_btn', '<:autoplay:1506522935446212620>'),
    TWENTY_FOUR_SEVEN: e('custom', '247', '<:247:1531637934271234218>'),

    // ─── Loop Modes ──────────────────────────────────────────
    LOOP_TRACK: e('player', 'loop_track', '<:autoplay:1506522935446212620>'),
    LOOP_QUEUE: e('player', 'loop_queue', '<:autoplay:1506522935446212620>'),
    LOOP_OFF: e('player', 'loop_off', '<:offline_status:1515295966901702738>'),

    // ─── Custom Icons ────────────────────────────────────────
    MUSIC: e('custom', 'music_header', '<a:4778musicrecordspin:1515296552841773176>'),
    CROSS: e('custom', 'cross', '<:cross1:1506529323849617459>'),
    TICK: e('custom', 'tick', '<a:spider_tick:1531289276065648692>'),

    // ─── Status & Badges ─────────────────────────────────────
    SUCCESS: e('status', 'success', '<a:spider_tick:1531289276065648692>'),
    ERROR: e('status', 'error', '<:cross1:1506529323849617459>'),
    WARNING: e('status', 'warning', '<a:warning2:1515296417214894120>'),
    INFO: e('status', 'info', '<a:info:1515294471342788740>'),
    PREMIUM: e('status', 'premium', '<a:blue_diamond:1515294849094647938>'),
    LOADING: e('status', 'loading', '<a:loading_icon:1515294938307498025>'),
    ONLINE: e('status', 'online', '<a:node_online:1515295075293466796>'),
    OFFLINE: e('status', 'offline', '<:offline_status:1515295966901702738>'),
    IDLE: e('status', 'idle', '<:idle_status:1515295929635180595>'),
    DOT: e('status', 'dot', '<:Unq_bluedot:1515233537153044520>'),
    CHECK: e('status', 'success', '<:Tick:1506173200600535042>'),
    SEARCH: '🔍',

    // ─── Audio Filters ───────────────────────────────────────
    FILTER: '<:filters:1531640020530892962>',
    BASSBOOST: e('filters', 'bassboost', '<:bassboosted:1531638790333141012>'),
    NIGHTCORE: e('filters', 'nightcore', '<:NI_moon:1531638900689211664>'),
    VAPORWAVE: e('filters', 'vaporwave', '<a:wave_dance:1531639150644564038>'),
    KARAOKE: e('filters', 'karaoke', '<a:spider_sing:1531639309457821786>'),
    TREMOLO: e('filters', 'tremolo', '<a:cute_song_lover:1531639442740220096>'),
    VIBRATO: e('filters', 'vibrato', '<a:cute_vibrate:1531639621765693573>'),
    AUDIO_8D: e('filters', '8d', '<a:clock_rotate:1531638551089774592>'),
    POP: e('filters', 'pop', '<a:catChill:1531639745141018714>'),
    SOFT: e('filters', 'soft', '<a:musicop:1515296769737490542>'),
    EARRAPE: e('filters', 'earrape', '<a:rizz_skullspin:1531639831346544770>'),
    CLEAR: e('filters', 'clear', '<:clear:1531639926733537411>'),

    // ─── Branding & General ──────────────────────────────────
    LOGO: e('branding', 'logo', '<a:musicop:1515296769737490542>'),
    HEART: e('branding', 'heart', '<a:Heart_WB:1515295717957046313>'),
    STAR: e('branding', 'star', '⭐'),
    STATS: '<a:stats:1516683273173209159>',
    CLOCK: '⏱️',
    USER: '<:members:1516683359802097756>',
    DJ: '🎧',
    MEM: '<:RAM:1531634726308413610>',
};

export default Emoji;
