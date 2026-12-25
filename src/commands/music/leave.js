import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';
import { updateVoiceChannelStatus } from '../../music/PlayerEvents.js';

export default {
    data: new SlashCommandBuilder()
        .setName('leave')
        .setDescription('Leave the voice channel'),
    aliases: ['dis', 'bye'],
    category: 'music',
    premium: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const queue = client.music.getQueue(interaction.guildId);
        const botVcId = queue?.voiceChannelId || interaction.guild.members.me?.voice?.channelId;
        if (!queue && !botVcId) {
            return interaction.reply({ ...v2Reply(`${Emoji.CROSS} I'm not in a voice channel.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        await interaction.deferReply().catch(() => {});
        if (queue) {
            await queue.deleteNowPlayingMessage();
            await queue.stop();
        }
        await updateVoiceChannelStatus(client, botVcId, '').catch(() => {});
        await client.music.destroyPlayer(interaction.guildId);
        await interaction.guild.members.me?.voice?.disconnect().catch(() => {});
        await interaction.editReply(v2Reply(`${Emoji.CHECK} Left the voice channel.`, Colors.SUCCESS));
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const queue = client.music.getQueue(message.guild.id);
        const botVcId = queue?.voiceChannelId || message.guild.members.me?.voice?.channelId;
        if (!queue && !botVcId) return message.reply(v2Reply(`${Emoji.CROSS} I'm not in a voice channel.`, Colors.ERROR));

        if (queue) {
            await queue.deleteNowPlayingMessage();
            await queue.stop();
        }
        await updateVoiceChannelStatus(client, botVcId, '').catch(() => {});
        await client.music.destroyPlayer(message.guild.id);
        await message.guild.members.me?.voice?.disconnect().catch(() => {});
        await message.reply(v2Reply(`${Emoji.CHECK} Left the voice channel.`, Colors.SUCCESS));
    }
};
