import { SlashCommandBuilder } from 'discord.js';
import { sendBotPanelReply } from '../../ui/BotPanel.js';

export default {
    data: new SlashCommandBuilder()
        .setName('botpanel')
        .setDescription('Display interactive bot panel with bot info, dev info, and support links'),
    aliases: ['panel', 'bpanel'],
    category: 'utility',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        await sendBotPanelReply({
            ctx: interaction,
            isSlash: true,
            client,
            activeTab: 'botinfo',
            guild: interaction.guild,
        });
    },

    async prefixExecute(message, args, client) {
        const cleanArgs = args.map(a => a.toLowerCase());
        const isDev = cleanArgs.some(a => ['dev', 'devinfo', 'developer', 'developers'].includes(a));
        const activeTab = isDev ? 'devinfo' : 'botinfo';

        await sendBotPanelReply({
            ctx: message,
            isSlash: false,
            client,
            activeTab,
            guild: message.guild,
        });
    }
};
