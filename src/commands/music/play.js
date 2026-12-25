import { SlashCommandBuilder, ChannelType, PermissionsBitField } from 'discord.js';
import { checkSameChannel, checkRestrictedSong } from '../../utils/validators.js';
import { formatDuration, truncate, parseLavalinkResult, isRealPlaylistOrAlbum } from '../../utils/formatters.js';
import { Emoji, Colors, Defaults } from '../../utils/constants.js';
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
            const prefix = client.guildSettings?.getPrefix(message.guild.id) || '-';
            return message.reply(v2Reply(`${Emoji.CROSS} Please provide a song name or link. Usage: \`${prefix}p <query>\``, Colors.ERROR));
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

    // 1. Voice Channel & Same-Channel Check
    const voiceCheck = checkSameChannel(member, guild);
    if (!voiceCheck.valid) {
        return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} ${voiceCheck.message}`, Colors.ERROR, true);
    }

    // 2. Bot VC Permission Check
    const targetVc = voiceCheck.channel;
    const botPerms = targetVc.permissionsFor(guild.members.me);
    if (!botPerms?.has([PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.Connect, PermissionsBitField.Flags.Speak])) {
        return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} I need **View Channel**, **Connect**, and **Speak** permissions in <#${targetVc.id}>.`, Colors.ERROR, true);
    }
    if (targetVc.full && !botPerms.has(PermissionsBitField.Flags.MoveMembers) && guild.members.me?.voice?.channelId !== targetVc.id) {
        return v2ReplyCtx(ctx, isSlash, `${Emoji.CROSS} <#${targetVc.id}> is full.`, Colors.ERROR, true);
    }

    // Send searching / defer immediately before network calls
    let searchMsg = null;
    if (isSlash) {
        if (!ctx.deferred && !ctx.replied) {
            const deferred = await ctx.deferReply().then(() => true).catch(() => false);
            if (!deferred) return;
        }
    } else {
        searchMsg = await ctx.reply(v2Reply(`${Emoji.LOADING} Searching for **${truncate(query, 50)}**...`)).catch(() => null);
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

        const isPlaylistOrAlbum = isRealPlaylistOrAlbum(query, parsed);
        let tracks = isPlaylistOrAlbum ? parsed.tracks : [parsed.tracks[0]];

        // Filter out restricted songs across all resolved tracks
        tracks = tracks.filter(t => !checkRestrictedSong(t?.info?.title).restricted);
        if (tracks.length === 0) {
            const errorPayload = v2Reply(`${Emoji.CROSS} This music was restricted and cannot be played.`, Colors.ERROR);
            if (isSlash) return ctx.editReply(errorPayload).catch(() => {});
            if (searchMsg) return searchMsg.edit(errorPayload).catch(() => {});
            return;
        }

        const textChannelId = isSlash ? ctx.channelId : ctx.channel.id;
        const queue = await client.music.createPlayer(
            guildId,
            targetVc.id,
            textChannelId,
            guild.shardId || 0
        );

        if (targetVc.type === ChannelType.GuildStageVoice) {
            try {
                await guild.members.me?.voice?.setSuppressed(false);
            } catch {
                await guild.members.me?.voice?.setRequestToSpeak(true).catch(() => {});
            }
        }

        const maxQueue = Defaults.MAX_QUEUE_SIZE || 500;
        if (queue.tracks.length >= maxQueue) {
            const fullPayload = v2Reply(`${Emoji.CROSS} Queue is full (max **${maxQueue}** tracks).`, Colors.ERROR);
            if (isSlash) return ctx.editReply(fullPayload).catch(() => {});
            if (searchMsg) return searchMsg.edit(fullPayload).catch(() => {});
            return;
        }

        const requester = { id: member.user.id, tag: member.user.displayName || member.user.username };
        for (const track of tracks) {
            track.requester = requester;
        }
        const firstTrack = tracks[0];

        const isCurrentlyPlaying = Boolean(queue.current);
        queue.add(tracks);
        const positionInQueue = Math.max(1, queue.tracks.length - tracks.length + 1);

        const playlistTitle = parsed.playlistInfo?.name || 'Playlist';
        const requesterName = member.user.displayName || member.user.username;
        const isApple = /music\.apple\.com|apple:/i.test(query) || source === 'amsearch' || firstTrack?.info?.sourceName === 'applemusic';
        const isSpotify = /spotify\.com|spotify:/i.test(query) || source === 'spsearch' || firstTrack?.info?.sourceName === 'spotify';
        const spotEmoji = isApple ? (Emoji.APPLE_MUSIC || Emoji.MUSIC) : (isSpotify ? (Emoji.SPOTIFY || '🟢') : Emoji.MUSIC);
        const embedColor = isApple ? Colors.APPLE_MUSIC : (isSpotify ? Colors.SPOTIFY : Colors.PRIMARY);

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

        queue.updateNowPlayingPanel().catch(() => {});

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
