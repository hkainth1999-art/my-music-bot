import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('shuffle')
        .setDescription('Shuffle the queue'),
    aliases: ['sh'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        if (!queue || queue.size < 2) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Need at least **2** tracks in the queue to shuffle.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        queue.shuffle();
        await interaction.reply(v2Reply(`${Emoji.SHUFFLE} Shuffled **${queue.size}** tracks in the queue.`));
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        if (!queue || queue.size < 2) return message.reply(v2Reply(`${Emoji.CROSS} Need at least **2** tracks in the queue to shuffle.`, Colors.ERROR));

        queue.shuffle();
        await message.reply(v2Reply(`${Emoji.SHUFFLE} Shuffled **${queue.size}** tracks in the queue.`));
    }
};
