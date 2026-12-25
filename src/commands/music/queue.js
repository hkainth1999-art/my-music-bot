import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { buildQueuePanel } from '../../ui/QueuePanel.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('queue')
        .setDescription('Show the current music queue')
        .addIntegerOption(opt =>
            opt.setName('page')
                .setDescription('Page number')
                .setRequired(false)
                .setMinValue(1)
        ),
    aliases: ['q'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const queue = client.music.getQueue(interaction.guildId);
        if (!queue) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        await interaction.deferReply().catch(() => {});
        const page = interaction.options.getInteger('page') || 1;
        const panel = await buildQueuePanel(queue, page);
        await interaction.editReply(panel).catch(async () => {
            const fallbackPanel = await buildQueuePanel(queue, page, { includeCanvas: false });
            await interaction.editReply(fallbackPanel).catch(() => {});
        });
    },

    async prefixExecute(message, args, client) {
        const queue = client.music.getQueue(message.guild.id);
        if (!queue) return message.reply(v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR)).catch(() => {});

        const page = Math.max(1, parseInt(args[0], 10) || 1);
        const panel = await buildQueuePanel(queue, page);
        await message.reply(panel).catch(async () => {
            const fallbackPanel = await buildQueuePanel(queue, page, { includeCanvas: false });
            await message.reply(fallbackPanel).catch(() => {});
        });
    }
};
