import {
    ContainerBuilder,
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
import { generateQueueShowerCard } from './QueueCard.js';
import { ButtonIds, Emoji, safeEmoji } from '../utils/constants.js';
import { formatDuration, truncate, totalDuration } from '../utils/formatters.js';

/**
 * Build the full queue shower panel with canvas image card (or text fallback), page select menu, and Components V2
 * @param {QueueManager} queue
 * @param {number} page - Page number (1-indexed)
 * @param {object} [options]
 * @param {boolean} [options.includeCanvas=true]
 * @returns {Promise<{ components: Array, files: Array, flags: Array }>}
 */
export async function buildQueuePanel(queue, page = 1, { includeCanvas = true } = {}) {
    const pageSize = 5;
    const totalTracks = queue.tracks.length;
    const totalPages = Math.max(Math.ceil(totalTracks / pageSize), 1);
    const currentPage = Math.max(1, Math.min(page, totalPages));

    let cardBuffer = null;
    if (includeCanvas) {
        cardBuffer = await generateQueueShowerCard(queue, currentPage, pageSize).catch(() => null);
    }

    const container = new ContainerBuilder();
    const files = [];

    if (cardBuffer) {
        const attachment = new AttachmentBuilder(cardBuffer, { name: 'queueshower.png' });
        files.push(attachment);
        container.addMediaGalleryComponents(
            new MediaGalleryBuilder().addItems(
                new MediaGalleryItemBuilder().setURL('attachment://queueshower.png')
            )
        );
    } else {
        const currentTitle = truncate(queue.current?.info?.title || 'Nothing Playing', 45);
        const currentLen = formatDuration(queue.current?.info?.length || 0);
        const startIdx = (currentPage - 1) * pageSize;
        const pageTracks = queue.tracks.slice(startIdx, startIdx + pageSize);

        const queueLines = pageTracks.length > 0
            ? pageTracks.map((t, i) => `**${startIdx + i + 1}.** **${truncate(t.info?.title || 'Unknown', 45)}** \`[${formatDuration(t.info?.length || 0)}]\``).join('\n')
            : '*No upcoming tracks in queue.*';

        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `## ${Emoji.QUEUE || '🎶'} **Server Queue** (Page ${currentPage}/${totalPages})\n` +
                `**Now Playing:** **${currentTitle}** \`[${currentLen}]\`\n` +
                `**Upcoming:** ${totalTracks} track(s) • **Total Duration:** \`${totalDuration(queue.tracks)}\``
            )
        );
        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(queueLines));
    }

    // 2. Add Page Select Menu & Navigation Buttons if totalPages > 1 (more than 5 songs)
    if (totalPages > 1) {
        const pageOptions = [];
        const windowSize = 25;
        let windowStart = Math.max(1, currentPage - Math.floor(windowSize / 2));
        let windowEnd = Math.min(totalPages, windowStart + windowSize - 1);
        if (windowEnd - windowStart + 1 < windowSize) {
            windowStart = Math.max(1, windowEnd - windowSize + 1);
        }

        const queueEmo = safeEmoji(Emoji.QUEUE);
        for (let p = windowStart; p <= windowEnd; p++) {
            const startIdx = (p - 1) * pageSize + 1;
            const endIdx = Math.min(p * pageSize, totalTracks);
            const opt = new StringSelectMenuOptionBuilder()
                .setLabel(`Page ${p} of ${totalPages} (Tracks #${startIdx} - #${endIdx})`)
                .setValue(`queue_page_${p}`)
                .setDescription(`View queue tracks ${startIdx} to ${endIdx}`)
                .setDefault(p === currentPage);
            if (queueEmo) opt.setEmoji(queueEmo);
            pageOptions.push(opt);
        }

        const pageSelect = new StringSelectMenuBuilder()
            .setCustomId('lyricflow_queue_page_select')
            .setPlaceholder(`Jump to Queue Page (Page ${currentPage}/${totalPages})...`)
            .addOptions(pageOptions);

        const selectRow = new ActionRowBuilder().addComponents(pageSelect);

        const prevBtn = new ButtonBuilder()
            .setCustomId(`${ButtonIds.QUEUE_PREV}_${currentPage}`)
            .setLabel('Previous Page')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(currentPage <= 1);
        const prevEmo = safeEmoji(Emoji.PAGINATION_PREV);
        if (prevEmo) prevBtn.setEmoji(prevEmo);

        const nextBtn = new ButtonBuilder()
            .setCustomId(`${ButtonIds.QUEUE_NEXT}_${currentPage}`)
            .setLabel('Next Page')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(currentPage >= totalPages);
        const nextEmo = safeEmoji(Emoji.PAGINATION_NEXT);
        if (nextEmo) nextBtn.setEmoji(nextEmo);

        const buttonRow = new ActionRowBuilder().addComponents(prevBtn, nextBtn);

        container.addActionRowComponents(selectRow, buttonRow);
    }

    return {
        components: [container],
        files,
        flags: [MessageFlags.IsComponentsV2],
    };
}
