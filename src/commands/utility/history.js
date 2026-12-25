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
        const limit = interaction.options.getInteger('limit') || 10;
        const panel = await buildHistoryPanel(client, interaction.guildId, limit);
        await interaction.reply(panel);
    },

    async prefixExecute(message, args, client) {
        const limit = parseInt(args[0]) || 10;
        const panel = await buildHistoryPanel(client, message.guild.id, Math.min(limit, 10));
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
            const time = new Date(entry.played_at * 1000).toLocaleTimeString();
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
