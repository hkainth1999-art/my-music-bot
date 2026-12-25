import { SlashCommandBuilder } from 'discord.js';
import { sendBotPanelReply } from '../../ui/BotPanel.js';

export default {
    data: new SlashCommandBuilder()
        .setName('devinfo')
        .setDescription('Display developer details for stalin and goatboost'),
    aliases: ['dev', 'developer', 'developers', 'di'],
    category: 'utility',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        await sendBotPanelReply({
            ctx: interaction,
            isSlash: true,
            client,
            activeTab: 'devinfo',
            guild: interaction.guild,
        });
    },

    async prefixExecute(message, args, client) {
        await sendBotPanelReply({
            ctx: message,
            isSlash: false,
            client,
            activeTab: 'devinfo',
            guild: message.guild,
        });
    }
};
