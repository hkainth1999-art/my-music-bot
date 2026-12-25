import { SlashCommandBuilder, ChannelType, MessageFlags } from 'discord.js';
import { checkVoiceChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';
import { updateVoiceChannelStatus } from '../../music/PlayerEvents.js';

export default {
    data: new SlashCommandBuilder()
        .setName('join')
        .setDescription('Join your voice channel'),
    aliases: ['connect', 'j'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const check = checkVoiceChannel(interaction.member);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.Ephemeral });

        try {
            await client.music.createPlayer(
                interaction.guildId,
                check.channel.id,
                interaction.channelId,
                interaction.guild.shardId || 0
            );

            if (check.channel.type === ChannelType.GuildStageVoice) {
                try {
                    await interaction.guild.members.me.voice.setSuppressed(false);
                } catch {
                    await interaction.guild.members.me.voice.setRequestToSpeak(true).catch(() => {});
                }
            }

            await updateVoiceChannelStatus(client, check.channel.id, `${Emoji.MUSIC || Emoji.PLAYING} Use -play to start listening`).catch(() => {});

            await interaction.reply(v2Reply(`${Emoji.CHECK} Joined <#${check.channel.id}>.`, Colors.SUCCESS));
        } catch (err) {
            await interaction.reply({ ...v2Reply(`${Emoji.CROSS} Failed to join voice channel.`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
    },

    async prefixExecute(message, args, client) {
        const check = checkVoiceChannel(message.member);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        try {
            await client.music.createPlayer(
                message.guild.id,
                check.channel.id,
                message.channel.id,
                message.guild.shardId || 0
            );

            if (check.channel.type === ChannelType.GuildStageVoice) {
                try {
                    await message.guild.members.me.voice.setSuppressed(false);
                } catch {
                    await message.guild.members.me.voice.setRequestToSpeak(true).catch(() => {});
                }
            }

            await updateVoiceChannelStatus(client, check.channel.id, `${Emoji.MUSIC || Emoji.PLAYING} Use -play to start listening`).catch(() => {});

            await message.reply(v2Reply(`${Emoji.CHECK} Joined <#${check.channel.id}>.`, Colors.SUCCESS));
        } catch {
            await message.reply(v2Reply(`${Emoji.CROSS} Failed to join voice channel.`, Colors.ERROR));
        }
    }
};
