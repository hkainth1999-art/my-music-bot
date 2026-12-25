import {
    SlashCommandBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    ComponentType,
    AttachmentBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    MessageFlags,
} from 'discord.js';
import { checkSameChannel, checkRestrictedSong } from '../../utils/validators.js';
import { formatDuration, truncate, parseLavalinkResult } from '../../utils/formatters.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { safeEmoji } from '../../utils/emoji.js';
import { v2Reply, v2ReplyCtx } from '../../utils/v2Reply.js';
import { generateSearchCard } from '../../ui/SearchCard.js';
import Logger from '../../utils/logger.js';

const cooldowns = new Map();
const COOLDOWN_MS = 10000; // 10 seconds cooldown

export default {
    data: new SlashCommandBuilder()
        .setName('search')
        .setDescription('Search for tracks and pick one to play')
        .addStringOption(opt =>
            opt.setName('query')
                .setDescription('Song title, artist, or track keywords')
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName('source')
                .setDescription('Platform to search on (Lavalink v4 Multi-Source)')
                .setRequired(false)
                .addChoices(
                    { name: 'YouTube (Primary)', value: 'ytsearch' },
                    { name: 'Auto (Multi-Source)', value: 'auto' },
                    { name: 'Spotify', value: 'spsearch' },
                    { name: 'Apple Music', value: 'amsearch' },
                    { name: 'SoundCloud', value: 'scsearch' },
                    { name: 'Deezer (320kbps MP3)', value: 'dzsearch' },
                    { name: 'Bandcamp', value: 'bcsearch' }
                )
        ),
    aliases: ['find', 'ssearch'],
    category: 'music',
    premium: false,
    djOnly: false,
    cooldown: 10,

    async execute(interaction, client) {
        if (checkCooldown(interaction.user.id, interaction, true)) return;
        const query = interaction.options.getString('query');
        const source = interaction.options.getString('source') || 'ytsearch';
        await handleSearch({
            ctx: interaction,
            query,
            source,
            client,
            isSlash: true,
            member: interaction.member,
            guild: interaction.guild,
        });
    },

    async prefixExecute(message, args, client) {
        if (checkCooldown(message.author.id, message, false)) return;
        if (!args.length) {
            return message.reply(v2Reply(`${Emoji.CROSS} Please provide a search query. Usage: \`-search <query>\``, Colors.ERROR));
        }
        const query = args.join(' ');
        await handleSearch({
            ctx: message,
            query,
            source: 'ytsearch',
            client,
            isSlash: false,
            member: message.member,
            guild: message.guild,
        });
    }
};

function checkCooldown(userId, ctx, isSlash) {
    const lastUse = cooldowns.get(userId);
    if (lastUse && Date.now() - lastUse < COOLDOWN_MS) {
        const remaining = Math.ceil((COOLDOWN_MS - (Date.now() - lastUse)) / 1000);
        v2ReplyCtx(ctx, isSlash, `${Emoji.WARNING || '⏳'} Please wait **${remaining}s** before searching again.`, Colors.WARNING, true);
        return true;
    }
    cooldowns.set(userId, Date.now());
    return false;
}

export async function handleSearch({ ctx, query, source = 'ytsearch', client, isSlash, member, guild }) {
    const guildId = guild.id;

    // 0. Restricted Song Check
    const restriction = checkRestrictedSong(query);
    if (restriction.restricted) {
        return v2ReplyCtx(ctx, isSlash, restriction.message, Colors.ERROR, true);
    }

    // 1. Voice Channel Check
    const voiceCheck = checkSameChannel(member, guild);
    if (!voiceCheck.valid) {
        if (!member.voice?.channel) {
            return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} You must be in a voice channel to search and play music!`, Colors.ERROR, true);
        }
    }

    // 2. Check if bot is in another VC
    const existingQueue = client.music.getQueue(guildId);
    if (existingQueue) {
        const sameCheck = checkSameChannel(member, guild);
        if (!sameCheck.valid) {
            return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} ${sameCheck.message}`, Colors.ERROR, true);
        }
    }

    // Initial searching state in Components V2
    let searchMsg;
    const initialPayload = v2Reply(`${Emoji.LOADING || '🔎'} Searching for **${truncate(query, 50)}**...`);
    if (isSlash) {
        await ctx.reply(initialPayload);
    } else {
        searchMsg = await ctx.reply(initialPayload);
    }

    try {
        const result = await client.music.search(query, source);
        const parsed = parseLavalinkResult(result);
        const tracks = parsed.tracks.slice(0, 10);

        if (tracks.length === 0) {
            const errorPayload = v2Reply(`${Emoji.CROSS} No results found for: **${truncate(query, 50)}**`, Colors.ERROR);
            if (isSlash) return ctx.editReply(errorPayload).catch(() => { });
            if (searchMsg) return searchMsg.edit(errorPayload).catch(() => { });
            return;
        }

        let currentPage = 1;
        const pageSize = 5;
        const totalPages = Math.max(1, Math.ceil(tracks.length / pageSize));

        const sourceEmojis = {
            ytsearch: Emoji.YOUTUBE,
            auto: Emoji.SEARCH || '🔍',
            spsearch: Emoji.SPOTIFY,
            amsearch: Emoji.APPLE_MUSIC,
            scsearch: '☁️',
            dzsearch: '🎵',
            bcsearch: '💿',
        };
        const optionEmojiStr = sourceEmojis[source] || Emoji.SEARCH;
        const optionEmoji = safeEmoji(optionEmojiStr, '🎵');
        const headerEmoji = sourceEmojis[source] || Emoji.SEARCH || '🔍';

        const buildPagePayload = async (page) => {
            const cardBuffer = await generateSearchCard({ query, tracks, page, pageSize, source }).catch(err => {
                Logger.error('Failed to generate search card canvas:', err);
                return null;
            });

            const startIdx = (page - 1) * pageSize;
            const pageTracks = tracks.slice(startIdx, startIdx + pageSize);

            const menuOptions = pageTracks.map((tr, index) => {
                const globalIndex = startIdx + index + 1;
                const title = truncate(tr.info?.title || 'Unknown Title', 50);
                const author = truncate(tr.info?.author || 'Unknown Artist', 30);
                const duration = formatDuration(tr.info?.length || 0);

                const optPayload = {
                    label: `${globalIndex}. ${title}`.slice(0, 100),
                    description: `${author} • ${duration}`.slice(0, 100),
                    value: (startIdx + index).toString()
                };
                if (optionEmoji) optPayload.emoji = optionEmoji;
                return optPayload;
            });

            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId(`search_select_${ctx.id || Date.now()}`)
                .setPlaceholder('Select a song from the dropdown to play...')
                .addOptions(menuOptions);

            const selectRow = new ActionRowBuilder().addComponents(selectMenu);

            const prevEmoji = safeEmoji(Emoji.PAGINATION_PREV) || '◀️';
            const nextEmoji = safeEmoji(Emoji.PAGINATION_NEXT) || '▶️';

            const buttonRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('search_prev')
                    .setEmoji(prevEmoji)
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === 1),
                new ButtonBuilder()
                    .setCustomId('search_page_info')
                    .setLabel(`Page ${page}/${totalPages}`)
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(true),
                new ButtonBuilder()
                    .setCustomId('search_next')
                    .setEmoji(nextEmoji)
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === totalPages)
            );

            const container = new ContainerBuilder();
            const files = [];

            if (cardBuffer) {
                files.push(new AttachmentBuilder(cardBuffer, { name: 'searchcard.png' }));
                container.addMediaGalleryComponents(
                    new MediaGalleryBuilder().addItems(
                        new MediaGalleryItemBuilder().setURL('attachment://searchcard.png')
                    )
                );
            }

            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${headerEmoji} **Search Results for:** \`${truncate(query, 40)}\`\n-# Select a song from the dropdown menu below within 2 minutes.`
                )
            );

            container.addActionRowComponents(selectRow, buttonRow);

            return {
                components: [container],
                flags: MessageFlags.IsComponentsV2,
                files,
            };
        };

        const initialSearchPayload = await buildPagePayload(currentPage);

        let responseMsg;
        if (isSlash) {
            responseMsg = await ctx.editReply(initialSearchPayload).catch(err => {
                Logger.error('Failed to edit slash search reply:', err);
            });
        } else if (searchMsg) {
            responseMsg = await searchMsg.edit(initialSearchPayload).catch(err => {
                Logger.error('Failed to edit search message:', err);
            });
        }

        if (!responseMsg) return;

        // Interactive Collector for 2 minutes (120,000 ms)
        const userId = isSlash ? ctx.user.id : ctx.author.id;
        const collector = responseMsg.createMessageComponentCollector({
            filter: (i) => i.user.id === userId,
            time: 120000, // 2 minutes
        });

        collector.on('collect', async (interaction) => {
            try {
                if (interaction.isButton()) {
                    await interaction.deferUpdate();
                    if (interaction.customId === 'search_prev' && currentPage > 1) {
                        currentPage--;
                    } else if (interaction.customId === 'search_next' && currentPage < totalPages) {
                        currentPage++;
                    }
                    const newPayload = await buildPagePayload(currentPage);
                    if (isSlash) {
                        await ctx.editReply(newPayload).catch(() => { });
                    } else if (searchMsg) {
                        await searchMsg.edit(newPayload).catch(() => { });
                    }
                    return;
                }

                if (interaction.isStringSelectMenu()) {
                    await interaction.deferUpdate();
                    const selectedIndex = parseInt(interaction.values[0], 10);
                    const selectedTrack = tracks[selectedIndex];

                    if (!selectedTrack) {
                        return interaction.followUp(v2Reply(`${Emoji.CROSS} Invalid selection.`, Colors.ERROR, true));
                    }

                    selectedTrack.requester = {
                        id: member.user.id,
                        tag: member.user.displayName || member.user.username
                    };

                    const textChannelId = isSlash ? ctx.channelId : ctx.channel.id;
                    const queue = await client.music.createPlayer(
                        guildId,
                        voiceCheck.channel?.id || member.voice.channel.id,
                        textChannelId,
                        guild.shardId || 0
                    );

                    const isCurrentlyPlaying = Boolean(queue.current || queue.player?.playing);
                    const positionInQueue = queue.tracks.length + 1;

                    queue.add([selectedTrack]);

                    const trackTitle = truncate(selectedTrack.info?.title || 'Unknown Title', 50);
                    const trackAuthor = truncate(selectedTrack.info?.author || 'Unknown Artist', 30);
                    const trackLen = formatDuration(selectedTrack.info?.length || 0);

                    collector.stop('selected');

                    // Delete original search menu message
                    if (isSlash) {
                        ctx.deleteReply().catch(() => { });
                    } else if (searchMsg) {
                        searchMsg.delete().catch(() => { });
                    }

                    // Send play confirmation message
                    if (!isCurrentlyPlaying) {
                        await queue.play();
                        const successPayload = v2Reply(
                            `${Emoji.MUSIC} Started playback for **${trackTitle}** — ${trackAuthor} \`[${trackLen}]\``
                        );
                        if (isSlash) {
                            await ctx.followUp(successPayload).catch(() => { });
                        } else {
                            await ctx.channel.send(successPayload).catch(() => { });
                        }
                    } else {
                        const queuedPayload = v2Reply(
                            `${Emoji.MUSIC} **Added to Queue:** **${trackTitle}** — ${trackAuthor} \`[${trackLen}]\`\n` +
                            `-# Position in queue: #${positionInQueue} • Requested by ${member.user.displayName || member.user.username}`
                        );
                        if (isSlash) {
                            await ctx.followUp(queuedPayload).catch(() => { });
                        } else {
                            await ctx.channel.send(queuedPayload).catch(() => { });
                        }
                    }
                }
            } catch (err) {
                Logger.error('Search interaction selection error', err);
                interaction.followUp(v2Reply(`${Emoji.CROSS} Failed to process selection.`, Colors.ERROR, true)).catch(() => { });
            }
        });

        collector.on('end', (_, reason) => {
            if (reason !== 'selected') {
                // Delete original search menu message
                if (isSlash) {
                    ctx.deleteReply().catch(() => { });
                } else if (searchMsg) {
                    searchMsg.delete().catch(() => { });
                }
                // Send "Search menu closed" message in V2 container
                const closedPayload = v2Reply(`${Emoji.INFO || 'ℹ️'} Search menu now closed.`);
                if (isSlash) {
                    ctx.followUp(closedPayload).catch(() => { });
                } else {
                    ctx.channel.send(closedPayload).catch(() => { });
                }
            }
        });

    } catch (err) {
        Logger.error('Search command error', err);
        const errorPayload = v2Reply(`${Emoji.CROSS} An error occurred while searching.`, Colors.ERROR);
        if (isSlash) return ctx.editReply(errorPayload).catch(() => { });
        if (searchMsg) return searchMsg.edit(errorPayload).catch(() => { });
    }
}
