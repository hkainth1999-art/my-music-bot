import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors, LoopMode } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('loop')
        .setDescription('Set loop mode for playback')
        .addStringOption(opt =>
            opt.setName('mode')
                .setDescription('Loop mode (leave empty to cycle)')
                .setRequired(false)
                .addChoices(
                    { name: 'Off', value: LoopMode.OFF },
                    { name: 'Track', value: LoopMode.TRACK },
                    { name: 'Queue', value: LoopMode.QUEUE }
                )
        ),
    aliases: ['l', 'repeat'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        if (!queue?.current) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const mode = interaction.options.getString('mode');
        if (mode) {
            queue.setLoop(mode);
        } else {
            queue.cycleLoop();
        }

        const icons = { off: Emoji.LOOP_OFF, track: Emoji.LOOP_TRACK, queue: Emoji.LOOP_QUEUE };
        await interaction.reply(v2Reply(`${icons[queue.loop]} Loop mode: **${queue.loop}**`));
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        if (!queue?.current) return message.reply(v2Reply(`${Emoji.CROSS} Nothing is playing.`, Colors.ERROR));

        const mode = args[0]?.toLowerCase();
        if (mode) {
            if (!['off', 'track', 'queue'].includes(mode)) {
                return message.reply(v2Reply(`${Emoji.CROSS} Invalid loop mode. Choose \`off\`, \`track\`, or \`queue\`.`, Colors.ERROR));
            }
            queue.setLoop(mode);
        } else {
            queue.cycleLoop();
        }

        const icons = { off: Emoji.LOOP_OFF, track: Emoji.LOOP_TRACK, queue: Emoji.LOOP_QUEUE };
        await message.reply(v2Reply(`${icons[queue.loop]} Loop mode: **${queue.loop}**`));
    }
};
