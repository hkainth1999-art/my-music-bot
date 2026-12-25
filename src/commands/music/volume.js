import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel, validateVolume } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('volume')
        .setDescription('Set the playback volume')
        .addIntegerOption(opt =>
            opt.setName('level')
                .setDescription('Volume level (0-150)')
                .setRequired(true)
                .setMinValue(0)
                .setMaxValue(150)
        ),
    aliases: ['vol', 'v'],
    category: 'music',
    premium: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        if (!queue) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} No active player.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const vol = interaction.options.getInteger('level');
        await queue.setVolume(vol);

        const icon = vol > 0 ? (Emoji.VOLUME || '🔊') : (Emoji.VOLUME_MUTE || '🔇');
        await interaction.reply(v2Reply(`${icon} Volume set to **${vol}%**.`));

        // Auto delete after 3 seconds
        setTimeout(() => {
            interaction.deleteReply().catch(() => {});
        }, 3000);
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        if (!queue) return message.reply(v2Reply(`${Emoji.CROSS} No active player.`, Colors.ERROR));

        const vol = parseInt(args[0]);
        const volCheck = validateVolume(vol);
        if (!volCheck.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${volCheck.message}`, Colors.ERROR));

        await queue.setVolume(vol);
        const icon = vol > 0 ? (Emoji.VOLUME || '🔊') : (Emoji.VOLUME_MUTE || '🔇');
        const replyMsg = await message.reply(v2Reply(`${icon} Volume set to **${vol}%**.`));

        // Auto delete after 3 seconds
        setTimeout(() => {
            replyMsg.delete().catch(() => {});
        }, 3000);
    }
};
