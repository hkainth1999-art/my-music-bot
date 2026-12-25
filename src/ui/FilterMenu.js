import {
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    MessageFlags,
} from 'discord.js';
import { Colors, ButtonIds, Emoji, safeEmoji } from '../utils/constants.js';
import AudioFilters from '../music/AudioFilters.js';

/**
 * Build the filter selection panel
 * @param {string|null} activeFilter - Currently active filter name
 * @returns {{ components: Array, flags: Array }}
 */
export function buildFilterMenu(activeFilter = null) {
    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
        new TextDisplayBuilder()
            .setContent(
                `## ${Emoji.FILTER} Audio Filters\n` +
                `Currently active: **${activeFilter ? AudioFilters.getPreset(activeFilter)?.name || 'None' : 'None'}**`
            )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    container.addTextDisplayComponents(
        new TextDisplayBuilder()
            .setContent(
                `${Emoji.APPLE_MUSIC} **Apple Music Clarity** — Crisp studio vocal & harmonic clarity\n` +
                `${Emoji.SPARKLE} **High Fidelity (Hi-Fi)** — Crystal clear high-definition audio\n` +
                `${Emoji.BASSBOOST} **Bass Boost** — Enhanced low frequencies & deep bass\n` +
                `${Emoji.NIGHTCORE} **Nightcore** — Sped up with higher pitch\n` +
                `${Emoji.VAPORWAVE} **Vaporwave** — Slowed down and dreamy vibe\n` +
                `${Emoji.AUDIO_8D} **8D Audio** — Rotating 360° spatial audio\n` +
                `${Emoji.KARAOKE} **Karaoke** — Vocal suppressor filter\n` +
                `${Emoji.TREMOLO} **Tremolo** — Rapid volume wavering effect\n` +
                `${Emoji.VIBRATO} **Vibrato** — Smooth pitch wavering effect\n` +
                `${Emoji.POP} **Pop** — Vocal & treble optimized EQ\n` +
                `${Emoji.SOFT} **Soft** — Warm low-pass acoustic smoothing\n` +
                `${Emoji.EARRAPE} **Earrape** — Full band mega boost (careful!)\n\n` +
                `-# Powered By LyricFlow Engine `
            )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder().setDivider(true)
    );

    const filterOptions = AudioFilters.getFilterOptions();
    const resetOpt = new StringSelectMenuOptionBuilder()
        .setLabel('Reset All Filters')
        .setValue('reset')
        .setDescription('Remove all active audio effects');
    const resetEmo = safeEmoji(Emoji.CLEAR);
    if (resetEmo) resetOpt.setEmoji(resetEmo);

    const mappedFilterOptions = filterOptions.map(f => {
        const opt = new StringSelectMenuOptionBuilder()
            .setLabel(f.name)
            .setValue(f.id)
            .setDefault(activeFilter === f.id);
        const emo = safeEmoji(f.emoji);
        if (emo) opt.setEmoji(emo);
        return opt;
    });

    const select = new StringSelectMenuBuilder()
        .setCustomId(ButtonIds.FILTER_SELECT)
        .setPlaceholder('Select an audio filter preset...')
        .addOptions(resetOpt, ...mappedFilterOptions);

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(select)
    );

    return {
        components: [container],
        flags: [MessageFlags.IsComponentsV2],
    };
}
