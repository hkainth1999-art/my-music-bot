import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { buildNowPlayingPanel } from '../../ui/NowPlayingPanel.js';
import { generateMusicCard } from '../../ui/MusicCard.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('nowplaying')
        .setDescription('Show the current now-playing panel'),
    aliases: ['now'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const queue = client.music.getQueue(interaction.guildId);
        if (!queue?.current) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR), flags: MessageFlags.Ephemeral });

        await interaction.deferReply();
        const panel = await buildPanel(queue, true);
        await queue.deleteNowPlayingMessage();
        let msg = await interaction.editReply(panel).catch(async () => {
            const fallbackPanel = await buildPanel(queue, false);
            return await interaction.editReply(fallbackPanel).catch(() => null);
        });
        if (msg) queue.nowPlayingMessage = msg;
    },

    async prefixExecute(message, args, client) {
        const queue = client.music.getQueue(message.guild.id);
        if (!queue?.current) return message.reply(v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR)).catch(() => {});

        const panel = await buildPanel(queue, true);
        await queue.deleteNowPlayingMessage();
        let msg = await message.reply(panel).catch(async () => {
            // Fallback to text-only panel if attachment sending fails (50013 Missing Permissions)
            const fallbackPanel = await buildPanel(queue, false);
            return await message.reply(fallbackPanel).catch(async () => {
                const simplePanel = buildNowPlayingPanel({ track: queue.current, queue, cardBuffer: null });
                return await message.channel.send({ components: simplePanel.components, flags: simplePanel.flags }).catch(() => null);
            });
        });
        if (msg) queue.nowPlayingMessage = msg;
    }
};

async function buildPanel(queue, allowAttachments = true) {
    let cardBuffer = null;
    if (allowAttachments) {
        cardBuffer = await generateMusicCard({
            title: queue.current?.info?.title || 'Unknown',
            author: queue.current?.info?.author || 'Unknown',
            duration: queue.current?.info?.length || 0,
            thumbnail: queue.current?.info?.artworkUrl || null,
            requester: queue.current?.requester?.tag || 'Unknown',
            volume: queue.volume,
            loop: queue.loop,
            position: queue.player?.position || 0,
            queueSize: queue.size,
        }).catch(() => null);
    }

    return buildNowPlayingPanel({ track: queue.current, queue, cardBuffer });
}
