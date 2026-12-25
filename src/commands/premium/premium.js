import { MessageFlags } from 'discord.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { isOwner } from '../../utils/validators.js';
import { buildPremiumPanel } from '../../ui/PremiumPanel.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    name: 'premium',
    aliases: ['prem'],
    category: 'premium',
    premium: false,
    djOnly: false,
    ownerOnly: true,
    prefixOnly: true,

    async prefixExecute(message, args, client) {
        if (!isOwner(message.author.id)) {
            return message.reply(v2Reply(`${Emoji.CROSS} Only the bot owner can use this command.`, Colors.ERROR));
        }

        const action = args[0]?.toLowerCase() || 'status';
        const targetGuildId = args[1];

        switch (action) {
            case 'status': {
                const isPremium = client.premium.isPremium(message.guild.id);
                const premiumData = client.premium.getPremium(message.guild.id);
                const panel = buildPremiumPanel({ isPremium, premiumData, isOwner: true });
                return message.reply(panel);
            }

            case 'add': {
                if (!targetGuildId) return message.reply(v2Reply(`${Emoji.CROSS} Usage: \`-premium add <guild_id>\``, Colors.ERROR));

                const success = client.premium.addPremium(targetGuildId, message.author.id);
                return message.reply(v2Reply(success
                    ? `${Emoji.PREMIUM} Premium activated for guild \`${targetGuildId}\`.`
                    : `${Emoji.CROSS} Failed to add premium.`,
                    success ? Colors.SUCCESS : Colors.ERROR
                ));
            }

            case 'remove': {
                if (!targetGuildId) return message.reply(v2Reply(`${Emoji.CROSS} Usage: \`-premium remove <guild_id>\``, Colors.ERROR));

                const removed = client.premium.removePremium(targetGuildId);
                return message.reply(v2Reply(removed
                    ? `${Emoji.CHECK} Premium removed from guild \`${targetGuildId}\`.`
                    : `${Emoji.CROSS} Guild was not premium.`,
                    removed ? Colors.SUCCESS : Colors.ERROR
                ));
            }

            case 'list': {
                const all = client.premium.getAllPremium();
                if (all.length === 0) return message.reply(v2Reply(`${Emoji.PREMIUM} No premium guilds.`));

                const list = all.map((g, i) => `\`${i + 1}.\` **${g.guild_id}** — Added by <@${g.added_by}>`).join('\n');
                return message.reply(v2Reply(`${Emoji.PREMIUM} **Premium Guilds (${all.length}):**\n${list}`));
            }

            default:
                return message.reply(v2Reply(`${Emoji.CROSS} Usage: \`-premium [status|add|remove|list] [guild_id]\``, Colors.ERROR));
        }
    }
};
