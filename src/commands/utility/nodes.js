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
        await interaction.deferReply().catch(() => {});
        if (!interaction.deferred && !interaction.replied) return;
        try {
            const panel = await buildLavalinkPanel({ client, activeTab: 'overview' });
            await interaction.editReply(panel);
        } catch (err) {
            const fallback = await buildLavalinkPanel({ client, activeTab: 'overview', includeCanvas: false }).catch(() => null);
            if (fallback) await interaction.editReply(fallback).catch(() => {});
        }
    },

    async prefixExecute(message, args, client) {
        try {
            const panel = await buildLavalinkPanel({ client, activeTab: 'overview' });
            await message.reply(panel);
        } catch (err) {
            const fallback = await buildLavalinkPanel({ client, activeTab: 'overview', includeCanvas: false }).catch(() => null);
            if (fallback) await message.reply(fallback).catch(() => {});
        }
    }
};
