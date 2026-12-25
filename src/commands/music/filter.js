import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { buildFilterMenu } from '../../ui/FilterMenu.js';
import AudioFilters from '../../music/AudioFilters.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('filter')
        .setDescription('Apply or view audio filters')
        .addStringOption(opt =>
            opt.setName('name')
                .setDescription('Filter to apply (leave empty to see menu)')
                .setRequired(false)
                .addChoices(
                    { name: 'Apple Music Clarity', value: 'clarity' },
                    { name: 'High Fidelity', value: 'hifi' },
                    { name: 'Bass Boost', value: 'bassboost' },
                    { name: 'Nightcore', value: 'nightcore' },
                    { name: 'Vaporwave', value: 'vaporwave' },
                    { name: '8D Audio', value: '8d' },
                    { name: 'Karaoke', value: 'karaoke' },
                    { name: 'Tremolo', value: 'tremolo' },
                    { name: 'Vibrato', value: 'vibrato' },
                    { name: 'Pop', value: 'pop' },
                    { name: 'Soft', value: 'soft' },
                    { name: 'Earrape', value: 'earrape' },
                    { name: 'Reset', value: 'reset' },
                )
        ),
    aliases: ['f', 'filters'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        if (!queue?.current) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const filterName = interaction.options.getString('name');

        if (!filterName) {
            const menu = buildFilterMenu(queue.activeFilter);
            return interaction.reply(menu);
        }

        if (filterName === 'reset') {
            await AudioFilters.reset(queue.player);
            queue.activeFilter = null;
            queue.updateNowPlayingPanel().catch(() => {});
            return interaction.reply(v2Reply(`${Emoji.CHECK} All audio filters have been reset.`, Colors.SUCCESS));
        }

        const preset = AudioFilters.getPreset(filterName);
        if (!preset) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Unknown filter: ${filterName}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const applied = await AudioFilters.apply(queue.player, filterName);
        if (!applied) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Failed to apply audio filter.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        queue.activeFilter = filterName;
        queue.updateNowPlayingPanel().catch(() => {});
        await interaction.reply(v2Reply(`${Emoji.FILTER} Applied **${preset.name}** ${preset.emoji} filter!`, Colors.SUCCESS));
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        if (!queue?.current) return message.reply(v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR));

        const filterName = args[0]?.toLowerCase();

        if (!filterName) {
            const menu = buildFilterMenu(queue.activeFilter);
            return message.reply(menu);
        }

        if (filterName === 'reset') {
            await AudioFilters.reset(queue.player);
            queue.activeFilter = null;
            queue.updateNowPlayingPanel().catch(() => {});
            return message.reply(v2Reply(`${Emoji.CHECK} All audio filters have been reset.`, Colors.SUCCESS));
        }

        const preset = AudioFilters.getPreset(filterName);
        if (!preset) {
            const available = AudioFilters.getAvailableFilters().join(', ');
            return message.reply(v2Reply(`${Emoji.CROSS} Unknown filter. Available: ${available}`, Colors.ERROR));
        }

        const applied = await AudioFilters.apply(queue.player, filterName);
        if (!applied) return message.reply(v2Reply(`${Emoji.CROSS} Failed to apply audio filter.`, Colors.ERROR));
        queue.activeFilter = filterName;
        queue.updateNowPlayingPanel().catch(() => {});
        await message.reply(v2Reply(`${Emoji.FILTER} Applied **${preset.name}** ${preset.emoji} filter!`, Colors.SUCCESS));
    }
};
