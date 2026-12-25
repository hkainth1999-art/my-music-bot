import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('leave')
        .setDescription('Leave the voice channel'),
    aliases: ['dis', 'bye'],
    category: 'music',
    premium: false,

    async execute(interaction, client) {
        const queue = client.music.getQueue(interaction.guildId);
        if (!queue) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} I'm not in a voice channel.`, Colors.ERROR), flags: MessageFlags.Ephemeral });

        await queue.deleteNowPlayingMessage();
        await client.music.destroyPlayer(interaction.guildId);
        await interaction.reply(v2Reply(`${Emoji.CHECK} Left the voice channel.`, Colors.SUCCESS));
    },

    async prefixExecute(message, args, client) {
        const queue = client.music.getQueue(message.guild.id);
        if (!queue) return message.reply(v2Reply(`${Emoji.CROSS} I'm not in a voice channel.`, Colors.ERROR));

        await queue.deleteNowPlayingMessage();
        await client.music.destroyPlayer(message.guild.id);
        await message.reply(v2Reply(`${Emoji.CHECK} Left the voice channel.`, Colors.SUCCESS));
    }
};
