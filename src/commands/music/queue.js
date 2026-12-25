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
        if (!queue) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR), flags: MessageFlags.Ephemeral });

        const page = interaction.options.getInteger('page') || 1;
        const panel = await buildQueuePanel(queue, page);
        await interaction.reply(panel).catch(async () => {
            const fallbackPanel = { components: panel.components, flags: panel.flags };
            await interaction.reply(fallbackPanel).catch(() => {});
        });
    },

    async prefixExecute(message, args, client) {
        const queue = client.music.getQueue(message.guild.id);
        if (!queue) return message.reply(v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR)).catch(() => {});

        const page = parseInt(args[0]) || 1;
        const panel = await buildQueuePanel(queue, page);
        await message.reply(panel).catch(async () => {
            // Fallback without file attachments if 50013 Missing Permissions (AttachFiles) occurs
            const textPanel = { components: panel.components, flags: panel.flags };
            await message.reply(textPanel).catch(async () => {
                await message.channel?.send(v2Reply(`${Emoji.CROSS} Missing permissions to display queue card image. Please grant **Attach Files** and **Embed Links** permissions in this channel.`, Colors.ERROR)).catch(() => {});
            });
        });
    }
};
