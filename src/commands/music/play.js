import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel, checkRestrictedSong } from '../../utils/validators.js';
import { formatDuration, truncate, parseLavalinkResult, isRealPlaylistOrAlbum } from '../../utils/formatters.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply, v2ReplyCtx } from '../../utils/v2Reply.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('play')
        .setDescription('Play a song or playlist in your voice channel')
        .addStringOption(opt =>
            opt.setName('query')
                .setDescription('Song title, artist, or URL (YouTube, Spotify, Apple Music, SoundCloud, Deezer, etc.)')
                .setRequired(true)
        )
        .addStringOption(opt =>
            opt.setName('source')
                .setDescription('Search platform (Lavalink v4)')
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
    aliases: ['p'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        if (!interaction.deferred && !interaction.replied) {
            await interaction.deferReply().catch(() => {});
        }
        const query = interaction.options.getString('query');
        const source = interaction.options.getString('source') || 'ytsearch';
        await handlePlay({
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
        if (!args.length) {
            return message.reply(v2Reply(`${Emoji.CROSS} Please provide a song name or link. Usage: \`-p <query>\``, Colors.ERROR));
        }
        const query = args.join(' ');
        await handlePlay({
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

async function handlePlay({ ctx, query, source = 'ytsearch', client, isSlash, member, guild }) {
    const guildId = guild.id;

    // 0. Restricted Song Check
    const restriction = checkRestrictedSong(query);
    if (restriction.restricted) {
        return v2ReplyCtx(ctx, isSlash, restriction.message, Colors.ERROR, true);
    }

    // 1. Voice Channel Check
    const voiceCheck = checkSameChannel(member, guild);
    if (!voiceCheck.valid) {
        // If user is not in a VC, block
        if (!member.voice?.channel) {
            return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} You must be in a voice channel to play music!`, Colors.ERROR, true);
        }
    }

    // 2. Check if bot is already in another VC in this guild
    const existingQueue = client.music.getQueue(guildId);
    if (existingQueue) {
        const sameCheck = checkSameChannel(member, guild);
        if (!sameCheck.valid) {
            return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} ${sameCheck.message}`, Colors.ERROR, true);
        }
    }

    // Send searching message
    let searchMsg;
    if (isSlash) {
        if (!ctx.deferred && !ctx.replied) {
            await ctx.deferReply().catch(() => {});
        }
    } else {
        searchMsg = await ctx.reply(v2Reply(`${Emoji.LOADING} Searching for **${truncate(query, 50)}**...`));
    }

    try {
        const result = await client.music.search(query, source);
        const parsed = parseLavalinkResult(result);

        if (!parsed.tracks || parsed.tracks.length === 0) {
            const errorPayload = v2Reply(`${Emoji.CROSS} No results found for: **${truncate(query, 50)}**`, Colors.ERROR);
            if (isSlash) return ctx.editReply(errorPayload).catch(() => {});
            if (searchMsg) return searchMsg.edit(errorPayload).catch(() => {});
            return;
        }

        const textChannelId = isSlash ? ctx.channelId : ctx.channel.id;
        const queue = await client.music.createPlayer(
            guildId,
            voiceCheck.channel?.id || member.voice.channel.id,
            textChannelId,
            guild.shardId || 0
        );

        let tracks = [];
        const isPlaylistOrAlbum = isRealPlaylistOrAlbum(query, parsed);

        if (isPlaylistOrAlbum) {
            tracks = parsed.tracks;
        } else {
            // For search or single track result, take the first track
            tracks = [parsed.tracks[0]];
        }

        const requester = { id: member.user.id, tag: member.user.displayName || member.user.username };
        for (const track of tracks) {
            track.requester = requester;
        }
        const firstTrack = tracks[0];

        const trackCheck = checkRestrictedSong(firstTrack?.info?.title);
        if (trackCheck.restricted) {
            const errorPayload = v2Reply(trackCheck.message, Colors.ERROR);
            if (isSlash) return ctx.editReply(errorPayload).catch(() => {});
            if (searchMsg) return searchMsg.edit(errorPayload).catch(() => {});
            return;
        }

        if (tracks.length === 0) {
            const errorPayload = v2Reply(`${Emoji.CROSS} No playable tracks found.`, Colors.ERROR);
            if (isSlash) return ctx.editReply(errorPayload).catch(() => {});
            if (searchMsg) return searchMsg.edit(errorPayload).catch(() => {});
            return;
        }

        const isCurrentlyPlaying = Boolean(queue.current || queue.player?.playing);
        const positionInQueue = queue.tracks.length + 1;

        queue.add(tracks);

        const playlistTitle = parsed.playlistInfo?.name || 'Playlist';
        const requesterName = member.user.displayName || member.user.username;
        const spotEmoji = query.includes('spotify.com') ? (Emoji.SPOTIFY || '🟢') : Emoji.MUSIC;
        const embedColor = query.includes('spotify.com') ? Colors.SPOTIFY : Colors.PRIMARY;

        if (!isCurrentlyPlaying) {
            await queue.play();
            const startText = isPlaylistOrAlbum
                ? `${spotEmoji} Started playback for Playlist **${truncate(playlistTitle, 50)}** \`[${tracks.length} tracks]\``
                : `${spotEmoji} Started playback for **${truncate(firstTrack?.info?.title || 'Track', 50)}**`;

            const playMsgPayload = v2Reply(startText, embedColor);
            let startMsg;
            if (isSlash) {
                startMsg = await ctx.editReply(playMsgPayload).catch(() => {});
            } else if (searchMsg) {
                startMsg = await searchMsg.edit(playMsgPayload).catch(() => {});
            }
            if (startMsg && typeof startMsg.delete === 'function') {
                setTimeout(() => startMsg.delete().catch(() => {}), 4000);
            }
            return;
        }

        // Add to Queue Payload
        const trackTitle = truncate(firstTrack?.info?.title || 'Unknown Title', 50);
        const trackAuthor = truncate(firstTrack?.info?.author || 'Unknown Artist', 30);
        const trackLen = formatDuration(firstTrack?.info?.length || 0);

        const cardText = isPlaylistOrAlbum
            ? `${spotEmoji} **Added Playlist to Queue:** **${truncate(playlistTitle, 50)}** \`[${tracks.length} tracks]\`\n` +
              `-# Position in queue: #${positionInQueue} • Requested by ${requesterName}`
            : `${spotEmoji} **Added to Queue:** **${trackTitle}** — ${trackAuthor} \`[${trackLen}]\`\n` +
              `-# Position in queue: #${positionInQueue} • Requested by ${requesterName}`;

        const cardPayload = v2Reply(cardText, embedColor);

        let queuedMsg;
        if (isSlash) {
            queuedMsg = await ctx.editReply(cardPayload).catch(() => {});
        } else if (searchMsg) {
            queuedMsg = await searchMsg.edit(cardPayload).catch(() => {});
        }

        if (queuedMsg && typeof queuedMsg.delete === 'function') {
            setTimeout(() => {
                queuedMsg.delete().catch(() => {});
            }, 5000);
        }

    } catch (err) {
        Logger.error('Play command error', err);
        const errorPayload = v2Reply(`${Emoji.CROSS} An error occurred while trying to play that track.`, Colors.ERROR);
        if (isSlash) return ctx.editReply(errorPayload).catch(() => {});
        if (searchMsg) return searchMsg.edit(errorPayload).catch(() => {});
    }
}
