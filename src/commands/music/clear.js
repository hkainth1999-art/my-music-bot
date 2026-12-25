import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('clear')
        .setDescription('Clear all tracks from the queue'),
    aliases: ['cls', 'clearqueue'],
    category: 'music',
    premium: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        if (!queue || queue.size === 0) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} The queue is already empty.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const count = queue.size;
        queue.clear();
        await interaction.reply(v2Reply(`${Emoji.CHECK} Cleared **${count}** ${count === 1 ? 'track' : 'tracks'} from the queue.`, Colors.SUCCESS));
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        if (!queue || queue.size === 0) return message.reply(v2Reply(`${Emoji.CROSS} The queue is already empty.`, Colors.ERROR));

        const count = queue.size;
        queue.clear();
        await message.reply(v2Reply(`${Emoji.CHECK} Cleared **${count}** ${count === 1 ? 'track' : 'tracks'} from the queue.`, Colors.SUCCESS));
    }
};
