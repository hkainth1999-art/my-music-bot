import { SlashCommandBuilder } from 'discord.js';
import { sendBotPanelReply } from '../../ui/BotPanel.js';

export default {
    data: new SlashCommandBuilder()
        .setName('botinfo')
        .setDescription('Display bot information, statistics, and server details'),
    aliases: ['bi', 'bot'],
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
        await sendBotPanelReply({
            ctx: message,
            isSlash: false,
            client,
            activeTab: 'botinfo',
            guild: message.guild,
        });
    }
};
