import { Emoji, e, safeEmoji } from './emoji.js';
export { Emoji, e, safeEmoji };

/** Brand color palette */
export const Colors = {
    PRIMARY: 0x7C3AED,
    ACCENT: 0x06B6D4,
    SUCCESS: 0x10B981,
    WARNING: 0xF59E0B,
    ERROR: 0xEF4444,
    PREMIUM: 0xF59E0B,
    INFO: 0x3B82F6,
    DARK: 0x1E1B2E,
    DARKER: 0x13111C,
    SPOTIFY: 0x1DB954,
    APPLE_MUSIC: 0xFA243C,
};

/** Canvas color palette (hex strings) */
export const CanvasColors = {
    BG_START: '#1E1B2E',
    BG_END: '#13111C',
    PRIMARY: '#7C3AED',
    ACCENT: '#06B6D4',
    TEXT_PRIMARY: '#FFFFFF',
    TEXT_SECONDARY: 'rgba(255, 255, 255, 0.6)',
    TEXT_DIM: 'rgba(255, 255, 255, 0.35)',
    PROGRESS_BG: 'rgba(255, 255, 255, 0.1)',
    PROGRESS_FILL_START: '#7C3AED',
    PROGRESS_FILL_END: '#06B6D4',
    GLOW: 'rgba(124, 58, 237, 0.4)',
    SHADOW: 'rgba(0, 0, 0, 0.5)',
};

/** Loop modes */
export const LoopMode = {
    OFF: 'off',
    TRACK: 'track',
    QUEUE: 'queue',
};

/** Default configuration */
export const Defaults = {
    PREFIX: '-',
    VOLUME: 80,
    MAX_VOLUME: 150,
    IDLE_TIMEOUT: 300000,
    MAX_QUEUE_SIZE: 500,
    MAX_HISTORY: 10,
    ANTI_SPAM_MAX: 2,
    ANTI_SPAM_WINDOW: 3000,
    QUEUE_PAGE_SIZE: 10,
};

export const FilterPresets = {
    clarity: {
        name: 'Apple Music Clarity',
        emoji: Emoji.APPLE_MUSIC,
        filters: {
            equalizer: [
                { band: 0, gain: -0.15 },
                { band: 1, gain: -0.10 },
                { band: 2, gain: -0.05 },
                { band: 3, gain: 0.0 },
                { band: 4, gain: 0.0 },
                { band: 5, gain: 0.03 },
                { band: 6, gain: 0.06 },
                { band: 7, gain: 0.09 },
                { band: 8, gain: 0.12 },
                { band: 9, gain: 0.15 },
                { band: 10, gain: 0.15 },
                { band: 11, gain: 0.12 },
                { band: 12, gain: 0.08 },
                { band: 13, gain: 0.05 },
            ]
        }
    },

    hifi: {
        name: 'High Fidelity',
        emoji: Emoji.SPARKLE,
        filters: {
            equalizer: [
                { band: 0, gain: -0.12 },
                { band: 1, gain: -0.08 },
                { band: 2, gain: -0.04 },
                { band: 3, gain: 0.0 },
                { band: 4, gain: 0.0 },
                { band: 5, gain: 0.05 },
                { band: 6, gain: 0.1 },
                { band: 7, gain: 0.15 },
                { band: 8, gain: 0.2 },
                { band: 9, gain: 0.25 },
                { band: 10, gain: 0.3 },
                { band: 11, gain: 0.35 },
                { band: 12, gain: 0.3 },
                { band: 13, gain: 0.25 },
            ]
        }
    },
    bassboost: {
        name: 'Bass Boost',
        emoji: Emoji.BASSBOOST,
        filters: {
            equalizer: [
                { band: 0, gain: 0.6 },
                { band: 1, gain: 0.67 },
                { band: 2, gain: 0.67 },
                { band: 3, gain: 0.4 },
                { band: 4, gain: -0.5 },
                { band: 5, gain: 0.15 },
                { band: 6, gain: -0.45 },
                { band: 7, gain: 0.23 },
                { band: 8, gain: 0.35 },
                { band: 9, gain: 0.45 },
                { band: 10, gain: 0.55 },
                { band: 11, gain: 0.6 },
                { band: 12, gain: 0.55 },
                { band: 13, gain: 0.0 },
            ]
        }
    },
    nightcore: {
        name: 'Nightcore',
        emoji: Emoji.NIGHTCORE,
        filters: {
            timescale: { speed: 1.165, pitch: 1.125, rate: 1.0 }
        }
    },
    vaporwave: {
        name: 'Vaporwave',
        emoji: Emoji.VAPORWAVE,
        filters: {
            timescale: { speed: 0.85, pitch: 0.9, rate: 1.0 },
            equalizer: [
                { band: 0, gain: 0.3 },
                { band: 1, gain: 0.3 },
            ]
        }
    },
    '8d': {
        name: '8D Audio',
        emoji: Emoji.AUDIO_8D,
        filters: {
            rotation: { rotationHz: 0.2 }
        }
    },
    karaoke: {
        name: 'Karaoke',
        emoji: Emoji.KARAOKE,
        filters: {
            karaoke: { level: 1.0, monoLevel: 1.0, filterBand: 220.0, filterWidth: 100.0 }
        }
    },
    tremolo: {
        name: 'Tremolo',
        emoji: Emoji.TREMOLO,
        filters: {
            tremolo: { frequency: 4.0, depth: 0.75 }
        }
    },
    vibrato: {
        name: 'Vibrato',
        emoji: Emoji.VIBRATO,
        filters: {
            vibrato: { frequency: 4.0, depth: 0.75 }
        }
    },
    pop: {
        name: 'Pop',
        emoji: Emoji.POP,
        filters: {
            equalizer: [
                { band: 0, gain: -0.25 },
                { band: 1, gain: 0.48 },
                { band: 2, gain: 0.59 },
                { band: 3, gain: 0.72 },
                { band: 4, gain: 0.56 },
                { band: 5, gain: 0.15 },
                { band: 6, gain: -0.24 },
                { band: 7, gain: -0.35 },
                { band: 8, gain: -0.4 },
                { band: 9, gain: -0.42 },
                { band: 10, gain: -0.45 },
                { band: 11, gain: -0.48 },
                { band: 12, gain: -0.53 },
                { band: 13, gain: -0.58 },
            ]
        }
    },
    soft: {
        name: 'Soft',
        emoji: Emoji.SOFT,
        filters: {
            lowPass: { smoothing: 20.0 }
        }
    },
    earrape: {
        name: 'Earrape',
        emoji: Emoji.EARRAPE,
        filters: {
            equalizer: Array.from({ length: 14 }, (_, i) => ({ band: i, gain: 0.5 }))
        }
    },
};

/** Button custom ID prefixes */
export const ButtonIds = {
    PAUSE_RESUME: 'lyricflow_pause_resume',
    PAUSE: 'lyricflow_pause',
    RESUME: 'lyricflow_resume',
    SKIP: 'lyricflow_skip',
    PREVIOUS: 'lyricflow_previous',
    STOP: 'lyricflow_stop',
    LOOP: 'lyricflow_loop',
    SHUFFLE: 'lyricflow_shuffle',
    AUTOPLAY: 'lyricflow_autoplay',
    VOL_UP: 'lyricflow_volup',
    VOL_DOWN: 'lyricflow_voldown',
    QUEUE: 'lyricflow_queue',
    QUEUE_PREV: 'lyricflow_queue_prev',
    QUEUE_NEXT: 'lyricflow_queue_next',
    FILTERS: 'lyricflow_filters',
    FILTER_SELECT: 'lyricflow_filter_select',
    FILTER_RESET: 'lyricflow_filter_reset',
    LOOP_SELECT: 'lyricflow_loop_select',
    AUTOPLAY_SELECT: 'lyricflow_autoplay_select',
    PREMIUM_INFO: 'lyricflow_premium_info',
};
