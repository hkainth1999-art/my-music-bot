import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('pause')
        .setDescription('Pause the current track'),
    aliases: [],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        if (!queue?.current) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        if (queue.paused) return interaction.reply({ ...v2Reply(`${Emoji.PAUSED} Already paused.`), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        await interaction.deferReply().catch(() => {});
        await queue.pause();
        await interaction.editReply(v2Reply(`${Emoji.PAUSED} Paused the current track.`));
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        if (!queue?.current) return message.reply(v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR));
        if (queue.paused) return message.reply(v2Reply(`${Emoji.PAUSED} Already paused.`));

        await queue.pause();
        await message.reply(v2Reply(`${Emoji.PAUSED} Paused the current track.`));
    }
};
