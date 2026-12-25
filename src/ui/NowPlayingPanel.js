import {
    ContainerBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    MessageFlags,
    AttachmentBuilder,
} from 'discord.js';
import { Emoji, LoopMode, ButtonIds } from '../utils/constants.js';
import { safeEmoji } from '../utils/emoji.js';
import { truncate, formatDuration } from '../utils/formatters.js';
import AudioFilters from '../music/AudioFilters.js';

/**
 * Build the now-playing panel — unified single V2 container card with image (or simple text with thumbnail accessory if cardBuffer is null), filter dropdown, and 2 button rows
 * @param {object} options
 * @param {object} options.track - Current track
 * @param {QueueManager} options.queue - Queue manager
 * @param {Buffer|null} [options.cardBuffer] - Canvas card image buffer
 * @returns {{ components: Array, files: Array, flags: Array }}
 */
export function buildNowPlayingPanel({ track, queue, cardBuffer = null }) {
    const loopLabel = queue.loop === LoopMode.TRACK ? 'Track'
        : queue.loop === LoopMode.QUEUE ? 'Queue'
            : 'Off';

    const container = new ContainerBuilder();
    const files = [];

    if (cardBuffer) {
        const attachment = new AttachmentBuilder(cardBuffer, { name: 'nowplaying.png' });
        files.push(attachment);

        container.addMediaGalleryComponents(
            new MediaGalleryBuilder().addItems(
                new MediaGalleryItemBuilder().setURL('attachment://nowplaying.png')
            )
        );
    } else {
        const title = truncate(track?.info?.title || 'Unknown Title', 50);
        const author = truncate(track?.info?.author || 'Unknown Artist', 30);
        const duration = formatDuration(track?.info?.length || 0);
        const requesterTag = track?.requester?.tag || track?.requester?.username || 'Unknown';
        const rawArtworkUrl = track?.info?.artworkUrl || track?.info?.thumbnail;
        const artworkUrl = typeof rawArtworkUrl === 'string' && /^https?:\/\//i.test(rawArtworkUrl)
            ? rawArtworkUrl
            : null;

        const textContent =
            `## ${Emoji.HELP_MUSIC} **Now Playing**\n` +
            `${Emoji.MUSIC} **Track:** **${title}**\n` +
            `${Emoji.USER_ICON || Emoji.USER} **Author:** ${author}\n` +
            `${Emoji.CLOCK} **Duration:** \`${duration}\` • Requested by **${requesterTag}**`;

        if (artworkUrl) {
            const section = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(textContent))
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(artworkUrl));
            container.addSectionComponents(section);
        } else {
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(textContent)
            );
        }

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
    }

    // Audio Filter Select Dropdown Menu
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
            .setDefault(queue.activeFilter === f.id);
        const emo = safeEmoji(f.emoji);
        if (emo) opt.setEmoji(emo);
        return opt;
    });

    const filterSelect = new StringSelectMenuBuilder()
        .setCustomId(ButtonIds.FILTER_SELECT)
        .setPlaceholder(`⤷ . Select Audio Filter From Here!`)
        .addOptions(resetOpt, ...mappedFilterOptions);

    const filterRow = new ActionRowBuilder().addComponents(filterSelect);

    // Row 1: Playback Controls (3 buttons)
    const row1 = new ActionRowBuilder().addComponents(
        // Pause/Resume toggle
        (() => {
            const btn = new ButtonBuilder()
                .setCustomId(ButtonIds.PAUSE_RESUME)
                .setStyle(queue.paused ? ButtonStyle.Success : ButtonStyle.Secondary);
            const emo = safeEmoji(queue.paused ? Emoji.PLAY : Emoji.PAUSED);
            if (emo) btn.setEmoji(emo);
            else btn.setLabel(queue.paused ? 'Resume' : 'Pause');
            return btn;
        })(),
        // Skip
        (() => {
            const btn = new ButtonBuilder()
                .setCustomId(ButtonIds.SKIP)
                .setStyle(ButtonStyle.Secondary);
            const emo = safeEmoji(Emoji.SKIP);
            if (emo) btn.setEmoji(emo);
            else btn.setLabel('Skip');
            return btn;
        })(),
        // Stop
        (() => {
            const btn = new ButtonBuilder()
                .setCustomId(ButtonIds.STOP)
                .setStyle(ButtonStyle.Danger);
            const emo = safeEmoji(Emoji.STOPPED);
            if (emo) btn.setEmoji(emo);
            else btn.setLabel('Stop');
            return btn;
        })(),
    );

    // Row 2: Modes & Queue (3 buttons)
    const row2 = new ActionRowBuilder().addComponents(
        // Loop
        new ButtonBuilder()
            .setCustomId(ButtonIds.LOOP)
            .setLabel(`Loop: ${loopLabel}`)
            .setStyle(queue.loop !== LoopMode.OFF ? ButtonStyle.Success : ButtonStyle.Secondary),
        // Queue
        (() => {
            const btn = new ButtonBuilder()
                .setCustomId(ButtonIds.QUEUE)
                .setLabel('Queue')
                .setStyle(ButtonStyle.Primary);
            const emo = safeEmoji(Emoji.QUEUE);
            if (emo) btn.setEmoji(emo);
            return btn;
        })(),
        // Autoplay
        new ButtonBuilder()
            .setCustomId(ButtonIds.AUTOPLAY)
            .setLabel(`Autoplay: ${queue.autoplay ? 'On' : 'Off'}`)
            .setStyle(queue.autoplay ? ButtonStyle.Success : ButtonStyle.Secondary),
    );

    // Add all ActionRows INSIDE the single container so everything is unified in one component card
    container.addActionRowComponents(filterRow, row1, row2);

    return {
        components: [container],
        files,
        flags: [MessageFlags.IsComponentsV2],
    };
}

