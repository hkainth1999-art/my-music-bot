import { SlashCommandBuilder } from 'discord.js';
import { handleSearch } from './search.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('spotifysearch')
        .setDescription('Search for tracks specifically on Spotify')
        .addStringOption(opt =>
            opt.setName('query')
                .setDescription('Spotify song title or artist name')
                .setRequired(true)
        ),
    aliases: ['spsearch', 'spotisearch'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const query = interaction.options.getString('query');
        await handleSearch({
            ctx: interaction,
            query,
            source: 'spsearch',
            client,
            isSlash: true,
            member: interaction.member,
            guild: interaction.guild,
        });
    },

    async prefixExecute(message, args, client) {
        if (!args.length) {
            const prefix = client.guildSettings?.getPrefix(message.guild.id) || '-';
            return message.reply(v2Reply(`${Emoji.CROSS} Please provide a query to search Spotify. Usage: \`${prefix}spsearch <query>\``, Colors.ERROR));
        }
        const query = args.join(' ');
        await handleSearch({
            ctx: message,
            query,
            source: 'spsearch',
            client,
            isSlash: false,
            member: message.member,
            guild: message.guild,
        });
    }
};
