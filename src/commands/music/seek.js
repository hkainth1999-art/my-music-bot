import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { parseTime, formatDuration } from '../../utils/formatters.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('seek')
        .setDescription('Seek to a position in the current track')
        .addStringOption(opt =>
            opt.setName('time')
                .setDescription('Time to seek to (e.g., 1:30, 90)')
                .setRequired(true)
        ),
    aliases: [],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        if (!queue?.current) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        if (queue.current.info?.isStream || queue.current.info?.isSeekable === false) {
            return interaction.reply({ ...v2Reply(`${Emoji.CROSS} This track cannot be seeked.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const timeStr = interaction.options.getString('time');
        const ms = parseTime(timeStr);
        if (ms === null || ms < 0) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Invalid time format. Use \`1:30\` or \`90\` (seconds).`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        const trackLen = queue.current.info?.length ?? 0;
        if (trackLen > 0 && ms > trackLen) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Cannot seek beyond track duration.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        await queue.seek(ms);
        await interaction.reply(v2Reply(`${Emoji.CLOCK} Seeked to **${formatDuration(ms)}**.`));
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        if (!queue?.current) return message.reply(v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR));

        if (queue.current.info?.isStream || queue.current.info?.isSeekable === false) {
            return message.reply(v2Reply(`${Emoji.CROSS} This track cannot be seeked.`, Colors.ERROR));
        }

        const timeStr = args[0];
        if (!timeStr) return message.reply(v2Reply(`${Emoji.CROSS} Usage: \`-seek <time>\` (e.g., \`-seek 1:30\`)`, Colors.ERROR));

        const ms = parseTime(timeStr);
        if (ms === null || ms < 0) return message.reply(v2Reply(`${Emoji.CROSS} Invalid time format.`, Colors.ERROR));
        const trackLen = queue.current.info?.length ?? 0;
        if (trackLen > 0 && ms > trackLen) return message.reply(v2Reply(`${Emoji.CROSS} Cannot seek beyond track duration.`, Colors.ERROR));

        await queue.seek(ms);
        await message.reply(v2Reply(`${Emoji.CLOCK} Seeked to **${formatDuration(ms)}**.`));
    }
};
