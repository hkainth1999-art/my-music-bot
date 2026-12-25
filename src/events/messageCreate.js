import { Emoji, Colors } from '../utils/constants.js';
import { checkPremium } from '../utils/validators.js';
import { buildMentionPanel } from '../ui/MentionPanel.js';
import { v2Reply } from '../utils/v2Reply.js';
import Logger from '../utils/logger.js';

export default {
    name: 'messageCreate',
    once: false,

    async execute(message, client) {
        if (message.author?.bot || !message.guild || !client.user?.id) return;

        const settings = client.guildSettings.get(message.guild.id);
        const prefix = settings?.prefix || process.env.DEFAULT_PREFIX || '-';

        // Check if message is a mention targeting the bot
        const botMentionRegex = new RegExp(`^<@!?${client.user.id}>(?:\\s+)?$`);
        if (botMentionRegex.test(message.content.trim())) {
            if (client.errorHandler?.isDuplicate(message.id)) return;
            const spamCheck = client.antiSpam.checkSpam(message.author.id);
            if (spamCheck.isSpamming) return;

            const member = message.member || await message.guild.members.fetch(message.author.id).catch(() => null);
            if (!member) return;

            const isPremium = client.premium ? client.premium.isPremium(message.guild.id) : false;
            const mentionPanel = buildMentionPanel({
                member,
                guild: message.guild,
                client,
                prefix,
                isPremium,
            });
            return message.reply(mentionPanel).catch(() => {});
        }

        let args;
        let commandName;

        if (message.content.startsWith(prefix)) {
            args = message.content.slice(prefix.length).trim().split(/\s+/);
            commandName = args.shift()?.toLowerCase();
        } else if (client.noPrefix && client.noPrefix.hasNoPrefix(message.guild.id, message.author.id)) {
            const split = message.content.trim().split(/\s+/);
            const potentialCmd = split[0]?.toLowerCase();
            if (potentialCmd && (client.commands.has(potentialCmd) || client.aliases.has(potentialCmd))) {
                commandName = potentialCmd;
                args = split.slice(1);
            }
        }

        if (!commandName) return;

        const command = client.commands.get(commandName)
            || client.commands.get(client.aliases.get(commandName));

        if (!command) return;

        if (client.errorHandler?.isDuplicate(message.id)) return;

        // Ensure message.member is populated even if evicted from small member cache
        if (!message.member) {
            const fetched = await message.guild.members.fetch(message.author.id).catch(() => null);
            if (!fetched) return;
        }

        const spamCheck = client.antiSpam.checkSpam(message.author.id);
        if (spamCheck.isSpamming) {
            const cooldownSec = (spamCheck.remainingMs / 1000).toFixed(1);
            const icon = spamCheck.isLockedOut ? (Emoji.ERROR || '🚨') : (Emoji.WARNING || '⚠️');
            const title = spamCheck.isLockedOut ? '**Anti-Spam Security Lockdown!**' : '**Command Cooldown Active!**';
            const warnMsg = await message.reply(v2Reply(`${icon} ${title}\n${spamCheck.reason}\n⏱️ **Cooldown:** \`${cooldownSec}s\``, Colors.ERROR)).catch(() => {});
            if (warnMsg && typeof warnMsg.delete === 'function') {
                setTimeout(() => warnMsg.delete().catch(() => {}), 4000);
            }
            return;
        }

        if (command.premium) {
            const premCheck = checkPremium(message.guild.id, client.premium);
            if (!premCheck.valid) {
                return message.reply(v2Reply(premCheck.message, Colors.ERROR)).catch(() => {});
            }
        }

        try {
            if (command.prefixExecute) {
                await command.prefixExecute(message, args, client);
            } else if (command.execute && command.data?.name) {
                await message.reply(v2Reply(`${Emoji.WARNING} This command is only available as a slash command. Use \`/${command.data.name}\`.`, Colors.WARNING)).catch(() => {});
            }
        } catch (err) {
            if (err?.code === 50013) {
                Logger.warn(`Missing permissions (50013) executing prefix command "${commandName}" in guild ${message.guild.id} channel ${message.channel.id}`);
            } else {
                Logger.error(`Prefix command error: ${commandName}`, err);
            }
            await message.reply(v2Reply(`${Emoji.CROSS} An error occurred while executing this command. Make sure the bot has **Attach Files** and **Embed Links** permissions.`, Colors.ERROR)).catch(() => {});
        }
    }
};
