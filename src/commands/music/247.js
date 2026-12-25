import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';
import { buildTwentyFourSevenPanel } from '../../ui/TwentyFourSevenPanel.js';

export default {
    data: new SlashCommandBuilder()
        .setName('247')
        .setDescription('Toggle 24/7 mode to keep bot in voice channel'),
    aliases: ['24/7', 'alwaysonline'],
    category: 'music',
    premium: true,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        const settings = client.guildSettings.get(interaction.guildId);
        const isEnabled = queue ? queue.twentyFourSeven : !!settings?.twenty_four_seven;

        const panel = buildTwentyFourSevenPanel({
            isEnabled,
            guild: interaction.guild,
            client,
        });

        await interaction.reply(panel);
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        const settings = client.guildSettings.get(message.guild.id);
        const isEnabled = queue ? queue.twentyFourSeven : !!settings?.twenty_four_seven;

        const panel = buildTwentyFourSevenPanel({
            isEnabled,
            guild: message.guild,
            client,
        });

        await message.reply(panel);
    }
};

