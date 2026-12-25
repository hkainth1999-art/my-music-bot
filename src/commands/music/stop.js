import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    data: new SlashCommandBuilder()
        .setName('stop')
        .setDescription('Stop playback, clear queue, and disconnect'),
    aliases: ['s', 'disconnect'],
    category: 'music',
    premium: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        if (!queue) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} Nothing is playing right now.`), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        await queue.deleteNowPlayingMessage();
        await queue.stop();
        await client.music.destroyPlayer(interaction.guildId);

        const stopPayload = v2Reply(
            `${Emoji.STOP} **Playback Stopped**\n` +
            `Stopped music playback, cleared the queue, and disconnected from voice.\n` +
            `-# Use \`-play <song>\` or \`/play\` to start playing music again!`
        );

        await interaction.reply(stopPayload);
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`));

        const queue = client.music.getQueue(message.guild.id);
        if (!queue) return message.reply(v2Reply(`${Emoji.CROSS} Nothing is playing right now.`));

        await queue.deleteNowPlayingMessage();
        await queue.stop();
        await client.music.destroyPlayer(message.guild.id);

        const stopPayload = v2Reply(
            `${Emoji.STOPPED} **Playback Stopped**\n` +
            `Stopped music playback, cleared the queue, and disconnected from voice.\n` +
            `-# Use \`-play <song>\` or \`/play\` to start playing music again!`
        );

        await message.reply(stopPayload);
    }
};
