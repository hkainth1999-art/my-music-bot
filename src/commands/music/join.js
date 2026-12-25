import { SlashCommandBuilder, ChannelType, MessageFlags, PermissionsBitField } from 'discord.js';
import { checkSameChannel } from '../../utils/validators.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';
import { updateVoiceChannelStatus } from '../../music/PlayerEvents.js';

function checkBotVcPerms(channel, guild) {
    const perms = channel.permissionsFor(guild.members.me);
    if (!perms?.has([PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.Connect, PermissionsBitField.Flags.Speak])) {
        return 'I need **View Channel**, **Connect**, and **Speak** permissions in that voice channel.';
    }
    if (channel.full && !perms.has(PermissionsBitField.Flags.MoveMembers)) {
        return 'That voice channel is full.';
    }
    return null;
}

export default {
    data: new SlashCommandBuilder()
        .setName('join')
        .setDescription('Join your voice channel'),
    aliases: ['connect', 'j'],
    category: 'music',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const check = checkSameChannel(interaction.member, interaction.guild);
        if (!check.valid) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        const permError = checkBotVcPerms(check.channel, interaction.guild);
        if (permError) return interaction.reply({ ...v2Reply(`${Emoji.CROSS} ${permError}`, Colors.ERROR), flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        await interaction.deferReply().catch(() => {});

        try {
            await client.music.createPlayer(
                interaction.guildId,
                check.channel.id,
                interaction.channelId,
                interaction.guild.shardId || 0
            );

            if (check.channel.type === ChannelType.GuildStageVoice) {
                try {
                    await interaction.guild.members.me?.voice?.setSuppressed(false);
                } catch {
                    await interaction.guild.members.me?.voice?.setRequestToSpeak(true).catch(() => {});
                }
            }

            const prefix = client.guildSettings?.getPrefix(interaction.guildId) || '-';
            await updateVoiceChannelStatus(client, check.channel.id, `${Emoji.MUSIC || Emoji.PLAYING} Use ${prefix}play to start listening`).catch(() => {});

            await interaction.editReply(v2Reply(`${Emoji.CHECK} Joined <#${check.channel.id}>.`, Colors.SUCCESS));
        } catch (err) {
            await interaction.editReply(v2Reply(`${Emoji.CROSS} Failed to join voice channel.`, Colors.ERROR)).catch(() => {});
        }
    },

    async prefixExecute(message, args, client) {
        const check = checkSameChannel(message.member, message.guild);
        if (!check.valid) return message.reply(v2Reply(`${Emoji.CROSS} ${check.message}`, Colors.ERROR));

        const permError = checkBotVcPerms(check.channel, message.guild);
        if (permError) return message.reply(v2Reply(`${Emoji.CROSS} ${permError}`, Colors.ERROR));

        try {
            await client.music.createPlayer(
                message.guild.id,
                check.channel.id,
                message.channel.id,
                message.guild.shardId || 0
            );

            if (check.channel.type === ChannelType.GuildStageVoice) {
                try {
                    await message.guild.members.me?.voice?.setSuppressed(false);
                } catch {
                    await message.guild.members.me?.voice?.setRequestToSpeak(true).catch(() => {});
                }
            }

            const prefix = client.guildSettings?.getPrefix(message.guild.id) || '-';
            await updateVoiceChannelStatus(client, check.channel.id, `${Emoji.MUSIC || Emoji.PLAYING} Use ${prefix}play to start listening`).catch(() => {});

            await message.reply(v2Reply(`${Emoji.CHECK} Joined <#${check.channel.id}>.`, Colors.SUCCESS));
        } catch {
            await message.reply(v2Reply(`${Emoji.CROSS} Failed to join voice channel.`, Colors.ERROR));
        }
    }
};
