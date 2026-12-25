import { PermissionFlagsBits } from 'discord.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { isOwner } from '../../utils/validators.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    name: 'prefix',
    aliases: ['setprefix'],
    category: 'utility',
    premium: false,
    djOnly: false,
    prefixOnly: true,

    async prefixExecute(message, args, client) {
        const guild = message.guild;
        const member = message.member;
        const authorId = message.author.id;

        const settings = client.guildSettings.get(guild.id);
        const currentPrefix = settings?.prefix || process.env.DEFAULT_PREFIX || '-';

        if (args.length === 0) {
            return message.reply(v2Reply(
                `### ⚙️ Server Prefix\n` +
                `Current server prefix is: \`${currentPrefix}\`\n\n` +
                `-# To change the prefix, use \`${currentPrefix}prefix <new_prefix>\` (Requires **Manage Server**).`,
                Colors.INFO
            ));
        }

        // Permission check: Bot Owner, Server Owner, Administrator, or Manage Guild
        const isBotOwner = isOwner(authorId);
        const isServerOwner = guild.ownerId === authorId;
        const hasManagerPerms = member.permissions.has(PermissionFlagsBits.ManageGuild) || member.permissions.has(PermissionFlagsBits.Administrator);

        if (!isBotOwner && !isServerOwner && !hasManagerPerms) {
            return message.reply(v2Reply(
                `${Emoji.CROSS} You need **Manage Server** or **Administrator** permissions to change the server prefix.`,
                Colors.ERROR
            ));
        }

        const newPrefix = args[0];

        if (newPrefix.length > 5) {
            return message.reply(v2Reply(`${Emoji.CROSS} Prefix must be **5 characters or less**.`, Colors.ERROR));
        }

        if (newPrefix.includes('`') || newPrefix.startsWith('/') || /<[@#]/.test(newPrefix) || /@(?:everyone|here)/i.test(newPrefix)) {
            return message.reply(v2Reply(`${Emoji.CROSS} Prefix cannot start with \`/\` or contain backticks or mentions.`, Colors.ERROR));
        }

        try {
            const saved = await client.guildSettings.set(guild.id, 'prefix', newPrefix);
            if (!saved) {
                return message.reply(v2Reply(`${Emoji.CROSS} Failed to save the new prefix. Please try again.`, Colors.ERROR));
            }
            return message.reply(v2Reply(
                `${Emoji.CHECK} Server prefix updated to \`${newPrefix}\`!\n` +
                `-# Example: \`${newPrefix}help\` or \`${newPrefix}play <song>\``,
                Colors.SUCCESS
            ));
        } catch (err) {
            return message.reply(v2Reply(`${Emoji.CROSS} Failed to update server prefix: ${err.message}`, Colors.ERROR));
        }
    }
};
