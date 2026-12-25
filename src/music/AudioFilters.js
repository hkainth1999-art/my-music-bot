import { FilterPresets } from '../utils/constants.js';

class AudioFilters {
    /**
     * Get a filter preset by name
     * @param {string} name - Filter preset name
     * @returns {object|null} Filter preset or null
     */
    static getPreset(name) {
        return FilterPresets[name.toLowerCase()] || null;
    }

    /**
     * Apply a filter to a Shoukaku player
     * @param {Player} player - Shoukaku player instance
     * @param {string} filterName - Name of the filter preset
     * @returns {boolean} Whether the filter was applied
     */
    static async apply(player, filterName) {
        const preset = this.getPreset(filterName);
        if (!preset) return false;

        const target = player?.shoukaku || player;
        if (target && typeof target.setFilters === 'function') {
            await target.setFilters(preset.filters).catch(() => {});
            return true;
        }
        return false;
    }

    /**
     * Reset all filters on a player
     * @param {Player} player
     */
    static async reset(player) {
        const target = player?.shoukaku || player;
        if (target && typeof target.setFilters === 'function') {
            await target.setFilters({}).catch(() => {});
        }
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
