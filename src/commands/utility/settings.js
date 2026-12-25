import { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { isOwner } from '../../utils/validators.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    name: 'settings',
    aliases: ['set', 'config'],
    category: 'utility',
    premium: false,
    djOnly: false,
    ownerOnly: false,
    prefixOnly: true,

    async prefixExecute(message, args, client) {
        const guild = message.guild;
        const member = message.member;
        const authorId = message.author.id;

        const isBotOwner = isOwner(authorId);
        const isServerOwner = guild.ownerId === authorId;
        const hasManagerPerms = member.permissions.has(PermissionFlagsBits.ManageGuild) || member.permissions.has(PermissionFlagsBits.Administrator);

        if (!isBotOwner && !isServerOwner && !hasManagerPerms) {
            return message.reply(v2Reply(
                `${Emoji.CROSS} You need **Manage Server** or **Administrator** permissions to access server settings.`,
                Colors.ERROR
            ));
        }

        if (args.length === 0) {
            return showSettings(message, client);
        }

        const setting = args[0]?.toLowerCase();
        const value = args.slice(1).join(' ');
        if (!value) return message.reply(v2Reply(`${Emoji.CROSS} Usage: \`-settings <setting> <value>\``, Colors.ERROR));

        return changeSetting(message, client, setting, value);
    }
};

async function showSettings(message, client) {
    const guildId = message.guild.id;
    const settings = client.guildSettings.get(guildId);

    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## ${Emoji.SETTINGS} Server Settings`)
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `**Prefix:** \`${settings.prefix}\`\n` +
            `**Default Volume:** ${settings.default_volume}%\n` +
            `**Idle Timeout:** ${settings.idle_timeout / 1000}s\n` +
            `**24/7 Mode:** ${settings.twenty_four_seven ? 'Enabled' : 'Disabled'}\n` +
            `**Autoplay:** ${settings.autoplay ? 'Enabled' : 'Disabled'}\n` +
            `**Notifications:** ${settings.mention_notifications ? 'Enabled' : 'Disabled'}`
        )
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
            `-# Use \`-settings <setting> <value>\` to change a setting.`
        )
    );

    await message.reply({ components: [container], flags: [MessageFlags.IsComponentsV2] });
}

async function changeSetting(message, client, setting, value) {
    const guildId = message.guild.id;
    const replyFn = (content, color = Colors.PRIMARY) => message.reply(v2Reply(content, color));

    try {
        switch (setting) {
            case 'prefix': {
                if (value.length > 5) return replyFn(`${Emoji.CROSS} Prefix must be 5 characters or less.`, Colors.ERROR);
                if (value.includes('`') || value.startsWith('/') || /<[@#]/.test(value) || /@(?:everyone|here)/i.test(value)) {
                    return replyFn(`${Emoji.CROSS} Prefix cannot start with \`/\` or contain backticks or mentions.`, Colors.ERROR);
                }
                const saved = await client.guildSettings.set(guildId, 'prefix', value);
                if (!saved) return replyFn(`${Emoji.CROSS} Failed to save prefix.`, Colors.ERROR);
                return replyFn(`${Emoji.CHECK} Prefix set to \`${value}\`.`, Colors.SUCCESS);
            }

            case 'default_volume': {
                if (!/^\d+$/.test(value)) return replyFn(`${Emoji.CROSS} Volume must be a whole number (0-150).`, Colors.ERROR);
                const vol = parseInt(value, 10);
                if (vol < 0 || vol > 150) return replyFn(`${Emoji.CROSS} Volume must be 0-150.`, Colors.ERROR);
                const saved = await client.guildSettings.set(guildId, 'default_volume', vol);
                if (!saved) return replyFn(`${Emoji.CROSS} Failed to save default volume.`, Colors.ERROR);
                return replyFn(`${Emoji.CHECK} Default volume set to **${vol}%**.`, Colors.SUCCESS);
            }

            case 'idle_timeout': {
                if (!/^\d+$/.test(value)) return replyFn(`${Emoji.CROSS} Timeout must be a whole number in seconds (10-86400).`, Colors.ERROR);
                const seconds = parseInt(value, 10);
                if (seconds < 10 || seconds > 86400) return replyFn(`${Emoji.CROSS} Timeout must be between 10 and 86400 seconds.`, Colors.ERROR);
                const timeout = seconds * 1000;
                const saved = await client.guildSettings.set(guildId, 'idle_timeout', timeout);
                if (!saved) return replyFn(`${Emoji.CROSS} Failed to save idle timeout.`, Colors.ERROR);
                return replyFn(`${Emoji.CHECK} Idle timeout set to **${seconds}** seconds.`, Colors.SUCCESS);
            }

            case 'twenty_four_seven':
            case 'autoplay':
            case 'mention_notifications': {
                const normalized = value.toLowerCase();
                let boolVal;
                if (['on', 'true', '1'].includes(normalized)) boolVal = true;
                else if (['off', 'false', '0'].includes(normalized)) boolVal = false;
                else return replyFn(`${Emoji.CROSS} Value must be \`on\`/\`off\`, \`true\`/\`false\`, or \`1\`/\`0\`.`, Colors.ERROR);

                const saved = await client.guildSettings.set(guildId, setting, boolVal);
                if (!saved) return replyFn(`${Emoji.CROSS} Failed to save setting \`${setting}\`.`, Colors.ERROR);
                const labelMap = {
                    twenty_four_seven: '24/7 Mode',
                    autoplay: 'Autoplay',
                    mention_notifications: 'Mention Notifications'
                };
                return replyFn(`${Emoji.CHECK} **${labelMap[setting]}** turned **${boolVal ? 'ON' : 'OFF'}**.`, Colors.SUCCESS);
            }

            default:
                return replyFn(`${Emoji.CROSS} Unknown setting: \`${setting}\`. Available: prefix, default_volume, idle_timeout, twenty_four_seven, autoplay, mention_notifications`, Colors.ERROR);
        }
    } catch (err) {
        return replyFn(`${Emoji.CROSS} Failed to update setting.`, Colors.ERROR);
    }
}
