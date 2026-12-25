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
 * or standard unicode emojis for Discord.js component builders (Buttons, Select Menus).
 * @param {string} emojiStr
 * @param {string} [fallback]
 * @returns {object|string|undefined}
 */
export function safeEmoji(emojiStr, fallback = undefined) {
    const parsedFallback = fallback ? safeEmoji(fallback, undefined) : undefined;
    if (!emojiStr || typeof emojiStr !== 'string') return parsedFallback;
    const parsed = parseEmoji(emojiStr.trim());
    if (!parsed || !parsed.name) return parsedFallback;
    if (parsed.id) {
        if (!/^\d{17,20}$/.test(parsed.id)) return parsedFallback;
        return { name: parsed.name, id: parsed.id, animated: Boolean(parsed.animated) };
    }
    // Reject plain ASCII strings that are not real Unicode emojis (e.g. "abc")
    if (/^[\x20-\x7E]+$/.test(parsed.name)) return parsedFallback;
    return { name: parsed.name };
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
    STOP: e('player', 'stop', '<a:stop:1531637225132130465>'),
    STOPPED: e('player', 'stop', '<a:stop:1531637225132130465>'),
    PAUSED: e('player', 'pause', '<:pause:1506522112809107466>'),
    PREVIOUS: e('pagination', 'previous', '<:icon_3:1532740290757267558>'),
    NEXT: e('pagination', 'next', '<:icon_2:1532740267118035076>'),
    REWIND: e('player', 'rewind', '<:Backward:1506522849634947213>'),
    FORWARD: e('player', 'forward', '<:skip:1506522728864419925>'),
    SHUFFLE: e('player', 'shuffle', '<:shuffle:1506523007097634869>'),
    QUEUE: e('player', 'queue', '<:queue:1506523081869365289>'),
    VOLUME: e('player', 'volume', '<:volume:1506531410822041699>'),
    VOLUME_MUTE: e('player', 'volume_mute', '<:music1:1531637695976181870>'),
    AUTOPLAY: e('custom', 'autoplay_btn', '<:autoplay:1506522935446212620>'),
    TWENTY_FOUR_SEVEN: e('custom', '247', '<:247:1531637934271234218>'),

    // ─── Pagination Emojis (emojis.json) ─────────────────────
    PAGINATION_FIRST: e('pagination', 'first', '<:icon_6:1532740337641193603>'),
    PAGINATION_PREV: e('pagination', 'previous', '<:icon_3:1532740290757267558>'),
    PAGINATION_NEXT: e('pagination', 'next', '<:icon_2:1532740267118035076>'),
    PAGINATION_LAST: e('pagination', 'last', '<:icon_5:1532740314098438326>'),
    PAGINATION_PAGE: e('pagination', 'page', '<:icon_7:1532740361087221820>'),

    // ─── Loop Modes ──────────────────────────────────────────
    LOOP_TRACK: e('player', 'loop_track', '<:autoplay:1506522935446212620>'),
    LOOP_QUEUE: e('player', 'loop_queue', '<:autoplay:1506522935446212620>'),
    LOOP_OFF: e('player', 'loop_off', '<a:offline_status:1586050205453656256>'),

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
    OFFLINE: e('status', 'offline', '<a:offline_status:1586050205453656256>'),
    IDLE: e('status', 'idle', '<:idle_status:1515295929635180595>'),
    DOT: e('status', 'dot', '<a:Dot:1531667706288541840>'),
    CHECK: e('status', 'success', '<a:spider_tick:1531289276065648692>'),
    SPARKLE: e('branding', 'sparkle', '<a:sparkles_gif:1531668272661922034>'),
    SETTINGS: e('tempvoice', 'settings', '<:discotools_xyz_icon_20:1532013896548749382>'),
    SEARCH: e('sources', 'search', '<a:G_Search:1532732700077592716>'),

    // ─── Music Sources ──────────────────────────────────────────
    SPOTIFY: e('sources', 'spotify', '<:lyf_spotify:1532731819630264340>'),
    APPLE_MUSIC: e('sources', 'apple', '<a:apple_music:1586050203327398078>'),
    YOUTUBE: e('sources', 'youtube', '<:Youtube_logo:1532732173281661050>'),
    GAANA: e('sources', 'gaana', '<a:4778musicrecordspin:1515296552841773176>'),
    AUDIOMACK: e('sources', 'audiomack', '<:volume:1531657662742134836>'),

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

    // ─── Help Menu Emojis ──────────────────────────────────
    HELP_PREFIX: e('help', 'prefix', '🪄'),
    HELP_COMMANDS: e('help', 'total_commands', '<:Commands:1532030820934746312>'),
    HELP_PING: e('help', 'ping', '<a:ping:1532626915700113559>'),
    HELP_SUPPORT: e('help', 'support', '<:support:1532030681306366152>'),
    HELP_INVITE: e('help', 'invite', '<:discotools_xyz_icon_9:1532013431354298451>'),
    HELP_WEBSITE: e('help', 'website', '<:discotools_xyz_icon_11:1532013686644936916>'),
    HELP_OVERVIEW: e('help', 'overview', '<:discotools_xyz_icon_27:1532268317870395534>'),
    HELP_MUSIC: e('help', 'music', '<:discotools_xyz_icon_22:1532267809365557354>'),
    HELP_J2C: e('help', 'j2c', '<:discotools_xyz_icon_24:1532267856484368565>'),
    HELP_PREMIUM: e('help', 'premium', '<:discotools_xyz_icon_21:1532267786380902531>'),
    HELP_UTILITY: e('help', 'utility', '<:discotools_xyz_icon_26:1532267903263572040>'),
    HELP_NOPREFIX: e('help', 'noprefix', '<:discotools_xyz_icon_25:1532267879922143312>'),

    // ─── Branding & General ──────────────────────────────────
    LOGO: e('branding', 'logo', '<a:musicop:1515296769737490542>'),
    HEART: e('branding', 'heart', '<a:Heart_WB:1515295717957046313>'),
    STAR: e('branding', 'star', '<:Star:1531667941937119332>'),
    STATS: e('status', 'stats', '<a:stats:1516683273173209159>'),
    HISTORY: e('custom', 'history', '🕒'),
    CLOCK: e('filters', 'rotation', '<a:clock_rotate:1531638551089774592>'),
    USER: '<:members:1516683359802097756>',
    DJ: e('help', 'support', '🎧'),
    MEM: e('custom', 'mem', '<:RAM:1531634726308413610>'),
    CPU: e('custom', 'cpu', '<:cpu:1532627991128178708>'),
    NOPREFIX: e('custom', 'noprefix', '<a:Snowflake_Smokeheart:1531650644430032948>'),
    BOTPROFILE: e('custom', 'botprofile', '<:PROFILE:1531651176112586882>'),
    SERVER: e('custom', 'server', '<:servers:1531651224473043126>'),
    USER_ICON: e('custom', 'user_icon', '<:user:1531651285294645380>'),
    AVATAR: e('custom', 'avatar', '<:avatar:1531650962068869160>'),
    BANNER: e('custom', 'banner', '<:banner:1531651013147365396>'),
    BIO: e('custom', 'bio', '<a:Bio:1531651055832535050>'),
    REFRESH: e('status', 'refresh', '<:refresh:1531652728391208970>'),

    // ─── TempVoice / JTC Controls ──────────────────────────────
    JTC_NAME: e('tempvoice', 'name', '✏️'),
    JTC_LIMIT: e('tempvoice', 'limit', '👥'),
    JTC_PRIVACY: e('tempvoice', 'privacy', '🔒'),
    JTC_WAITINGROOM: e('tempvoice', 'waitingroom', '⏳'),
    JTC_CHAT: e('tempvoice', 'chat', '💬'),
    JTC_TRUST: e('tempvoice', 'trust', '🛡️'),
    JTC_UNTRUST: e('tempvoice', 'untrust', '🚫'),
    JTC_INVITE: e('tempvoice', 'invite', '✉️'),
    JTC_KICK: e('tempvoice', 'kick', '👢'),
    JTC_REGION: e('tempvoice', 'region', '🌐'),
    JTC_BLOCK: e('tempvoice', 'block', '⛔'),
    JTC_UNBLOCK: e('tempvoice', 'unblock', '✅'),
    JTC_CLAIM: e('tempvoice', 'claim', '👑'),
    JTC_TRANSFER: e('tempvoice', 'transfer', '🔄'),
    JTC_DELETE: e('tempvoice', 'delete', '🗑️'),
    JTC_OWNER: e('tempvoice', 'owner', '👑'),
    JTC_LOCK: e('tempvoice', 'lock', '🔒'),
    JTC_UNLOCK: e('tempvoice', 'unlock', '🔓'),
    JTC_HIDE: e('tempvoice', 'hide', '👁️‍🗨️'),
    JTC_UNHIDE: e('tempvoice', 'unhide', '👁️'),
    JTC_VOICE: e('tempvoice', 'voice', '🔊'),
    JTC_CATEGORY: e('tempvoice', 'category', '📁'),
    JTC_SETTINGS: e('tempvoice', 'settings', '⚙️'),
};

export default Emoji;
