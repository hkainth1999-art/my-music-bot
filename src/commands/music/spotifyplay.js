import { SlashCommandBuilder } from 'discord.js';
import { checkSameChannel, checkRestrictedSong } from '../../utils/validators.js';
import { formatDuration, truncate, parseLavalinkResult, isRealPlaylistOrAlbum } from '../../utils/formatters.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply, v2ReplyCtx } from '../../utils/v2Reply.js';
import Logger from '../../utils/logger.js';

export default {
    data: new SlashCommandBuilder()
        .setName('spotifyplay')
        .setDescription('Play a track, album, or playlist directly from Spotify')
        .addStringOption(opt =>
            opt.setName('query')
                .setDescription('Spotify link or track/artist name')
                .setRequired(true)
        ),
    aliases: ['spplay', 'spotplay', 'splay'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const query = interaction.options.getString('query');
        await handleSpotifyPlay({
            ctx: interaction,
            query,
            client,
            isSlash: true,
            member: interaction.member,
            guild: interaction.guild,
        });
    },

    async prefixExecute(message, args, client) {
        if (!args.length) {
            return message.reply(v2Reply(`${Emoji.CROSS} Please provide a Spotify track name or link. Usage: \`-spplay <query>\``, Colors.ERROR));
        }
        const query = args.join(' ');
        await handleSpotifyPlay({
            ctx: message,
            query,
            client,
            isSlash: false,
            member: message.member,
            guild: message.guild,
        });
    }
};

async function handleSpotifyPlay({ ctx, query, client, isSlash, member, guild }) {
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
            return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} You must be in a voice channel to play music!`, Colors.ERROR, true);
        }
    }

    // 2. Check if bot is already in another VC
    const existingQueue = client.music.getQueue(guildId);
    if (existingQueue) {
        const sameCheck = checkSameChannel(member, guild);
        if (!sameCheck.valid) {
            return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} ${sameCheck.message}`, Colors.ERROR, true);
        }
    }

    let searchMsg;
    if (isSlash) {
        await ctx.reply(v2Reply(`${Emoji.LOADING} Fetching from Spotify: **${truncate(query, 50)}**...`));
    } else {
        searchMsg = await ctx.reply(v2Reply(`${Emoji.LOADING} Fetching from Spotify: **${truncate(query, 50)}**...`));
    }

    try {
        // Force Spotify source if not already a URL or prefix
        const isUrl = /^https?:\/\//.test(query) || /^spotify:/.test(query);
        const searchQuery = isUrl ? query : (query.startsWith('spsearch:') ? query : `spsearch:${query}`);

        const result = await client.music.search(searchQuery, 'spsearch');
        const parsed = parseLavalinkResult(result);

        if (!parsed.tracks || parsed.tracks.length === 0) {
            const errorPayload = v2Reply(`${Emoji.CROSS} No Spotify results found for: **${truncate(query, 50)}**`, Colors.ERROR);
            if (isSlash) return ctx.editReply(errorPayload).catch(() => {});
            if (searchMsg) return searchMsg.edit(errorPayload).catch(() => {});
            return;
        }

        let tracks = [];
        const isPlaylistOrAlbum = isRealPlaylistOrAlbum(query, parsed);

        if (isPlaylistOrAlbum) {
            tracks = parsed.tracks;
        } else {
            tracks = [parsed.tracks[0]];
        }

        const requester = { id: member.user.id, tag: member.user.displayName || member.user.username };
        for (const track of tracks) {
            track.requester = requester;
        }
        const firstTrack = tracks[0];

        const textChannelId = isSlash ? ctx.channelId : ctx.channel.id;
        const queue = await client.music.createPlayer(
            guildId,
            voiceCheck.channel?.id || member.voice.channel.id,
            textChannelId,
            guild.shardId || 0
        );

        const isCurrentlyPlaying = Boolean(queue.current || queue.player?.playing);
        const positionInQueue = queue.tracks.length + 1;

        queue.add(tracks);

        const playlistTitle = parsed.playlistInfo?.name || 'Spotify Playlist';
        const spotEmoji = Emoji.SPOTIFY || '🟢';
        const trackTitle = truncate(firstTrack?.info?.title || 'Spotify Track', 50);
        const trackAuthor = truncate(firstTrack?.info?.author || 'Unknown Artist', 30);
        const trackLen = formatDuration(firstTrack?.info?.length || 0);

        if (!isCurrentlyPlaying) {
            await queue.play();
            const startText = isPlaylistOrAlbum
                ? `${spotEmoji} Started playback for Spotify Playlist **${truncate(playlistTitle, 50)}** \`[${tracks.length} tracks]\``
                : `${spotEmoji} Started Spotify playback for **${trackTitle}** — ${trackAuthor} \`[${trackLen}]\``;
            const playMsgPayload = v2Reply(startText, Colors.SPOTIFY);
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

        const requesterName = member.user.displayName || member.user.username;
        const cardText = isPlaylistOrAlbum
            ? `${spotEmoji} **Added Spotify Playlist to Queue:** **${truncate(playlistTitle, 50)}** \`[${tracks.length} tracks]\`\n` +
              `-# Position in queue: #${positionInQueue} • Requested by ${requesterName}`
            : `${spotEmoji} **Added to Queue (Spotify):** **${trackTitle}** — ${trackAuthor} \`[${trackLen}]\`\n` +
              `-# Position in queue: #${positionInQueue} • Requested by ${requesterName}`;

        const cardPayload = v2Reply(cardText, Colors.SPOTIFY);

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
        Logger.error('SpotifyPlay command error', err);
        const errorPayload = v2Reply(`${Emoji.CROSS} An error occurred while fetching Spotify track.`, Colors.ERROR);
        if (isSlash) return ctx.editReply(errorPayload).catch(() => {});
        if (searchMsg) return searchMsg.edit(errorPayload).catch(() => {});
    }
}
