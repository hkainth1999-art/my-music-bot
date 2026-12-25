import { FilterPresets } from '../utils/constants.js';

const CLEAR_FILTER_PAYLOAD = {
    volume: 1.0,
    equalizer: [],
    karaoke: null,
    timescale: null,
    tremolo: null,
    vibrato: null,
    rotation: null,
    distortion: null,
    channelMix: null,
    lowPass: null,
};

class AudioFilters {
    /**
     * Get a filter preset by name
     * @param {string} name - Filter preset name
     * @returns {object|null} Filter preset or null
     */
    static getPreset(name) {
        if (typeof name !== 'string' || !name.trim()) return null;
        return FilterPresets[name.toLowerCase()] || null;
    }

    /**
     * Apply a filter to a Shoukaku player (non-stacking: resets prior filters first)
     * @param {Player} player - Shoukaku/Kazagumo player instance
     * @param {string} filterName - Name of the filter preset
     * @returns {Promise<boolean>} Whether the filter was applied
     */
    static async apply(player, filterName) {
        const preset = this.getPreset(filterName);
        if (!preset) return false;

        const target = player?.shoukaku || player;
        if (target && typeof target.setFilters === 'function') {
            try {
                await target.setFilters({ ...CLEAR_FILTER_PAYLOAD, ...preset.filters });
                return true;
            } catch {
                return false;
            }
        }
        return false;
    }

    /**
     * Reset all filters on a player
     * @param {Player} player
     */
    static async reset(player) {
        const target = player?.shoukaku || player;
        if (!target) return false;
        try {
            if (typeof target.clearFilters === 'function') {
                await target.clearFilters();
                return true;
            }
            if (typeof target.setFilters === 'function') {
                await target.setFilters({ ...CLEAR_FILTER_PAYLOAD });
                return true;
            }
        } catch {
            return false;
        }
        return false;
    }

    /**
     * Get all available filter names
     * @returns {string[]}
     */
    static getAvailableFilters() {
        return Object.keys(FilterPresets);
    }

    /**
     * Get filter display info (name + emoji) for all presets
     * @returns {Array<{id: string, name: string, emoji: string}>}
     */
    static getFilterOptions() {
        return Object.entries(FilterPresets).map(([id, preset]) => ({
            id,
            name: preset.name,
            emoji: preset.emoji,
        }));
    }
}

export default AudioFilters;
