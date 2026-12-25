import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { truncate } from '../../utils/formatters.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('skipto')
        .setDescription('Skip to a specific track position in the queue')
        .addIntegerOption(opt =>
            opt.setName('position')
                .setDescription('Track position in queue (1, 2, 3...)')
                .setRequired(true)
                .setMinValue(1)
        ),
    aliases: ['st', 'jump', 'jumpto'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        if (!queue?.current) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        if (queue.tracks.length === 0) {
            return interaction.reply({ ...v2Reply(`${Emoji.CROSS} There are no upcoming tracks in the queue to skip to.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const position = interaction.options.getInteger('position');
        if (position < 1 || position > queue.tracks.length) {
            return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Invalid position. Please enter a position between **1** and **${queue.tracks.length}**.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        await interaction.deferReply().catch(() => {});
        const targetTrack = await queue.skipto(position);
        const title = truncate(targetTrack?.info?.title || 'Track', 40);
        await interaction.editReply(v2Reply(`${Emoji.SKIP} Skipped to track **#${position}**: **${title}**`));
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        if (!queue?.current) return message.reply(v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR));

        if (queue.tracks.length === 0) {
            return message.reply(v2Reply(`${Emoji.CROSS} There are no upcoming tracks in the queue to skip to.`, Colors.ERROR));
        }

        if (!args.length || !/^\d+$/.test(args[0])) {
            return message.reply(v2Reply(`${Emoji.CROSS} Please specify a valid queue position. Usage: \`-skipto <position>\` (e.g. \`-skipto 3\`)`, Colors.ERROR));
        }

        const position = parseInt(args[0], 10);
        if (position < 1 || position > queue.tracks.length) {
            return message.reply(v2Reply(`${Emoji.CROSS} Invalid position. Please enter a position between **1** and **${queue.tracks.length}**.`, Colors.ERROR));
        }

        const targetTrack = await queue.skipto(position);
        const title = truncate(targetTrack?.info?.title || 'Track', 40);
        await message.reply(v2Reply(`${Emoji.SKIP} Skipped to track **#${position}**: **${title}**`));
    }
};
