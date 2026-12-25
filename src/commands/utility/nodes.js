import { SlashCommandBuilder } from 'discord.js';
import { buildLavalinkPanel } from '../../ui/LavalinkPanel.js';

export default {
    data: new SlashCommandBuilder()
        .setName('nodes')
        .setDescription('Show interactive Lavalink nodes status & load balancing panel with Liquid Glass graphs'),
    aliases: ['lavalink', 'node', 'nodesinfo', 'nodestats'],
    category: 'utility',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const panel = await buildLavalinkPanel({ client, activeTab: 'overview' });
        await interaction.reply(panel);
    },

    async prefixExecute(message, args, client) {
        const panel = await buildLavalinkPanel({ client, activeTab: 'overview' });
        await message.reply(panel);
    }
};
