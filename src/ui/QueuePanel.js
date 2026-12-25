import {
    ContainerBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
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

/**
 * Build the full queue shower panel with canvas image card, page select menu, and Components V2
 * @param {QueueManager} queue
 * @param {number} page - Page number (1-indexed)
 * @returns {Promise<{ components: Array, files: Array, flags: Array }>}
 */
export async function buildQueuePanel(queue, page = 1) {
    const pageSize = 5;
    const totalTracks = queue.tracks.length;
    const totalPages = Math.max(Math.ceil(totalTracks / pageSize), 1);
    const currentPage = Math.max(1, Math.min(page, totalPages));

    const cardBuffer = await generateQueueShowerCard(queue, currentPage, pageSize);
    const attachment = new AttachmentBuilder(cardBuffer, { name: 'queueshower.png' });

    const container = new ContainerBuilder();

    // 1. Canvas Queue Shower Card Image
    container.addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems(
            new MediaGalleryItemBuilder().setURL('attachment://queueshower.png')
        )
    );

    // 2. Add Page Select Menu & Navigation Buttons if totalPages > 1 (more than 5 songs)
    if (totalPages > 1) {
        const pageOptions = [];
        const maxSelectPages = Math.min(totalPages, 25);
        for (let p = 1; p <= maxSelectPages; p++) {
            const startIdx = (p - 1) * pageSize + 1;
            const endIdx = Math.min(p * pageSize, totalTracks);
            pageOptions.push(
                new StringSelectMenuOptionBuilder()
                    .setLabel(`Page ${p} of ${totalPages} (Tracks #${startIdx} - #${endIdx})`)
                    .setValue(`queue_page_${p}`)
                    .setDescription(`View queue tracks ${startIdx} to ${endIdx}`)
                    .setEmoji(safeEmoji(Emoji.QUEUE))
                    .setDefault(p === currentPage)
            );
        }

        const pageSelect = new StringSelectMenuBuilder()
            .setCustomId('lyricflow_queue_page_select')
            .setPlaceholder(`${Emoji.QUEUE} Jump to Queue Page (Page ${currentPage}/${totalPages})...`)
            .addOptions(pageOptions);

        const selectRow = new ActionRowBuilder().addComponents(pageSelect);

        const buttonRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`${ButtonIds.QUEUE_PREV}_${currentPage}`)
                .setEmoji(safeEmoji(Emoji.PAGINATION_PREV))
                .setLabel('Previous Page')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(currentPage <= 1),
            new ButtonBuilder()
                .setCustomId(`${ButtonIds.QUEUE_NEXT}_${currentPage}`)
                .setEmoji(safeEmoji(Emoji.PAGINATION_NEXT))
                .setLabel('Next Page')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(currentPage >= totalPages)
        );

        container.addActionRowComponents(selectRow, buttonRow);
    }

    return {
        components: [container],
        files: [attachment],
        flags: [MessageFlags.IsComponentsV2],
    };
}
