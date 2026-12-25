/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Instant Discord Gateway WebSocket Ping Command
 * Provides immediate response measuring WebSocket latency & RTT
 * ═══════════════════════════════════════════════════════════════
 */

import { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags } from 'discord.js';
import { Emoji } from '../../utils/constants.js';

export default {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Check instant Discord Gateway WebSocket latency & bot response time'),
    aliases: ['latency', 'gateway'],
    category: 'utility',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const rtt = Math.max(0, Date.now() - interaction.createdTimestamp);
        const panel = buildPingPanel(client, rtt);
        if (interaction.deferred || interaction.replied) {
            await interaction.editReply(panel).catch(() => {});
        } else {
            await interaction.reply(panel).catch(async (err) => {
                if (err.code === 10062) return;
                throw err;
            });
        }
    },

    async prefixExecute(message, args, client) {
        const rtt = Math.max(0, Date.now() - message.createdTimestamp);
        const panel = buildPingPanel(client, rtt);
        await message.reply(panel);
    }
};

function buildPingPanel(client, rttMs) {
    const wsPing = client.getFormattedPing ? client.getFormattedPing() : (client.ws?.ping >= 0 ? `${client.ws.ping}ms` : 'Connecting...');
    const status = client.getPingStatus ? client.getPingStatus() : { label: 'Good', emoji: Emoji.ONLINE };

    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## Discord Gateway Connection`)
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `> **Gateway WebSocket Ping:** ${wsPing.includes('`') ? wsPing : `\`${wsPing}\``}\n` +
            `> **Instant Response (RTT):** \`${rttMs}ms\`\n` +
            `> **Connection Status:** ${status.emoji} **${status.label}**`
        )
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`-# Powered By LyricsFlow Devs`)
    );

    return {
        components: [container],
        flags: [MessageFlags.IsComponentsV2],
    };
}
