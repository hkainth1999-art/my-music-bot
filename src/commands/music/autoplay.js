import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('autoplay')
        .setDescription('Toggle automatic track recommendations'),
    aliases: ['ap'],
    category: 'music',
    premium: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        if (!queue) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} No active player.`, Colors.ERROR), flags: MessageFlags.Ephemeral });

        const state = queue.toggleAutoplay();
        await client.guildSettings.set(interaction.guildId, 'autoplay', state ? 1 : 0);
        await interaction.reply(v2Reply(`${state ? Emoji.CHECK : Emoji.CROSS} Autoplay is now **${state ? 'enabled' : 'disabled'}**.`, state ? Colors.SUCCESS : Colors.PRIMARY));
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        if (!queue) return message.reply(v2Reply(`${Emoji.CROSS} No active player.`, Colors.ERROR));

        const state = queue.toggleAutoplay();
        await client.guildSettings.set(message.guild.id, 'autoplay', state ? 1 : 0);
        await message.reply(v2Reply(`${state ? Emoji.CHECK : Emoji.CROSS} Autoplay is now **${state ? 'enabled' : 'disabled'}**.`, state ? Colors.SUCCESS : Colors.PRIMARY));
    }
};
