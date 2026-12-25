import { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags } from 'discord.js';
import { Emoji } from '../../utils/constants.js';
import { formatDuration, truncate } from '../../utils/formatters.js';

export default {
    data: new SlashCommandBuilder()
        .setName('history')
        .setDescription('Show recently played tracks')
        .addIntegerOption(opt =>
            opt.setName('limit')
                .setDescription('Number of tracks to show (max 10)')
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(10)
        ),
    aliases: ['recent', 'played'],
    category: 'utility',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const limit = Math.max(1, Math.min(interaction.options.getInteger('limit') || 10, 10));
        await interaction.deferReply().catch(() => {});
        if (!interaction.deferred && !interaction.replied) return;
        const panel = await buildHistoryPanel(client, interaction.guildId, limit);
        await interaction.editReply(panel).catch(() => {});
    },

    async prefixExecute(message, args, client) {
        const parsed = parseInt(args[0], 10);
        const limit = Math.max(1, Math.min(Number.isFinite(parsed) ? parsed : 10, 10));
        const panel = await buildHistoryPanel(client, message.guild.id, limit);
        await message.reply(panel);
    }
};

async function buildHistoryPanel(client, guildId, limit) {
    const history = await client.history.getHistory(guildId, limit);

    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## ${Emoji.HISTORY} Recently Played`)
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    if (history.length === 0) {
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent('*No tracks have been played yet.*')
        );
    } else {
        let text = '';
        for (let i = 0; i < history.length; i++) {
            const entry = history[i];
            const playedAtUnix = Number(entry.played_at);
            const time = Number.isFinite(playedAtUnix) && playedAtUnix > 0
                ? `<t:${Math.floor(playedAtUnix)}:R>`
                : 'Just now';
            text += `\`${i + 1}.\` **${truncate(entry.track_title, 40)}** — ${truncate(entry.track_author, 20)} \`[${formatDuration(entry.track_duration)}]\`\n`;
            text += `-# ${Emoji.USER} ${entry.requester_tag} ${Emoji.DOT} ${time}\n`;
        }

        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(text.trim())
        );
    }

    return {
        components: [container],
        flags: [MessageFlags.IsComponentsV2],
    };
}
