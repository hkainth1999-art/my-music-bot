import { Emoji, Colors } from '../../utils/constants.js';
import { isOwner } from '../../utils/validators.js';
import { buildNoPrefixPanel } from '../../ui/NoPrefixPanel.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    name: 'noprefix',
    aliases: ['np'],
    category: 'utility',
    premium: false,
    djOnly: false,
    ownerOnly: true,
    prefixOnly: true,

    async prefixExecute(message, args, client) {
        // Enforce bot owner check. Non-owners get an explicit permission error message.
        if (!isOwner(message.author.id)) {
            return message.reply(v2Reply(`${Emoji.CROSS} You do not have sufficient permissions to use this command.`, Colors.ERROR));
        }

        const action = args[0]?.toLowerCase();

        switch (action) {
            case 'add': {
                const typeArg = args[1]?.toLowerCase();
                let targetId = null;
                let targetType = null;

                if (typeArg === 'guild' || typeArg === 'server') {
                    targetType = 'guild';
                    targetId = args[2];
                } else if (typeArg === 'user' || typeArg === 'member') {
                    targetType = 'user';
                    targetId = message.mentions.users.first()?.id || args[2]?.replace(/[<@!>]/g, '');
                } else {
                    // Auto-detect if user mention or ID passed directly without 'guild'/'user' sub-keyword
                    const mentionedUser = message.mentions.users.first();
                    const normalizedType = typeArg?.toLowerCase();
                    if (mentionedUser) {
                        targetType = 'user';
                        targetId = mentionedUser.id;
                    } else if (normalizedType === 'guild' || normalizedType === 'server') {
                        targetType = 'guild';
                        targetId = args[2]?.replace(/[<@!>]/g, '');
                    } else if (normalizedType === 'user') {
                        targetType = 'user';
                        targetId = args[2]?.replace(/[<@!>]/g, '');
                    } else if (typeArg) {
                        if (/^(?:<@!?)?\d{17,20}>?$/.test(typeArg)) {
                            targetId = typeArg.replace(/[<@!>]/g, '');
                        } else {
                            return message.reply(v2Reply(`${Emoji.CROSS} Invalid type \`${typeArg}\`. Use \`user\` or \`guild\`, or provide a valid ID.`, Colors.ERROR));
                        }
                    }
                }

                if (!targetType) {
                    return message.reply(v2Reply(
                        `${Emoji.CROSS} Please specify target type:\n` +
                        `• \`-np add guild <guild_id>\`\n` +
                        `• \`-np add user <user_id|@user>\``,
                        Colors.ERROR
                    ));
                }

                if (!targetId || !/^\d{17,20}$/.test(targetId)) {
                    return message.reply(v2Reply(
                        `${Emoji.CROSS} Please provide a valid 17-20 digit Discord ID or mention.\n` +
                        `Usage: \`-np add ${targetType} <id>\``,
                        Colors.ERROR
                    ));
                }

                const success = await client.noPrefix.addNoPrefix(targetId, targetType, message.author.id);
                if (success) {
                    const targetStr = targetType === 'user' ? `<@${targetId}> (\`${targetId}\`)` : `server \`${targetId}\``;
                    return message.reply(v2Reply(
                        `${Emoji.CHECK} Granted **No-Prefix** status to ${targetStr}.`,
                        Colors.SUCCESS
                    ));
                } else {
                    return message.reply(v2Reply(`${Emoji.CROSS} Failed to add No-Prefix status.`, Colors.ERROR));
                }
            }

            case 'remove':
            case 'rm':
            case 'del':
            case 'delete': {
                let targetId = message.mentions.users.first()?.id;

                if (!targetId) {
                    const lowerArg1 = args[1]?.toLowerCase();
                    const argStr = (lowerArg1 === 'guild' || lowerArg1 === 'user' || lowerArg1 === 'server') ? args[2] : args[1];
                    targetId = argStr?.replace(/[<@!>]/g, '');
                }

                if (!targetId || !/^\d{17,20}$/.test(targetId)) {
                    return message.reply(v2Reply(
                        `${Emoji.CROSS} Please specify a valid target ID or mention to remove.\n` +
                        `Usage: \`-np remove <target_id|@user>\``,
                        Colors.ERROR
                    ));
                }

                const removed = await client.noPrefix.removeNoPrefix(targetId);
                if (removed) {
                    return message.reply(v2Reply(
                        `${Emoji.CHECK} Revoked **No-Prefix** status from \`${targetId}\`.`,
                        Colors.SUCCESS
                    ));
                } else {
                    return message.reply(v2Reply(
                        `${Emoji.CROSS} Target \`${targetId}\` did not have active No-Prefix status.`,
                        Colors.ERROR
                    ));
                }
            }

            case 'show':
            case 'list':
            case 'panel':
            default: {
                const guilds = await client.noPrefix.getByType('guild');
                const users = await client.noPrefix.getByType('user');
                const panel = buildNoPrefixPanel({ guilds, users, client });
                return message.reply(panel);
            }
        }
    }
};
