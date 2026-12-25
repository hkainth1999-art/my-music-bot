import { ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';
import { checkProfileEditPermission, isOwner } from '../../utils/validators.js';
import { updateBotGuildProfile } from '../../utils/imageUtils.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    name: 'setbio',
    aliases: ['botbio', 'setstatus'],
    category: 'premium',
    prefixOnly: true,

    async prefixExecute(message, args, client) {
        const guildId = message.guild.id;
        const authorId = message.author.id;
        const isBotOwner = isOwner(authorId);
        const isGuildPremium = client.premium ? client.premium.isPremium(guildId) : false;

        // 1. Permission check: Bot Owner OR (Server Owner | Manage Server + Manage Roles)
        if (!isBotOwner) {
            const permCheck = checkProfileEditPermission(message.member, message.guild);
            if (!permCheck.valid) {
                return message.reply(v2Reply(`${Emoji.CROSS} ${permCheck.message}`, Colors.ERROR));
            }
        }

        // 2. Premium check: Non-premium non-owner is blocked
        if (!isGuildPremium && !isBotOwner) {
            return message.reply(v2Reply(
                `${Emoji.CROSS} Customizing bot bio requires **LyricFlow Premium**. Contact the bot owner to activate premium!`,
                Colors.ERROR
            ));
        }

        const bioText = args.join(' ');
        if (!bioText) {
            return message.reply(v2Reply(`${Emoji.CROSS} Please provide text for the bot bio!`, Colors.ERROR));
        }
        if (bioText.length > 190) {
            return message.reply(v2Reply(`${Emoji.CROSS} Bio text must be 190 characters or less.`, Colors.ERROR));
        }

        const performUpdate = async (targetMsg) => {
            const isBotMessage = targetMsg && targetMsg.author?.id === client.user.id;
            const sendResult = (payload) => isBotMessage ? targetMsg.edit(payload) : targetMsg.reply(payload);

            try {
                await updateBotGuildProfile(client, guildId, { bio: bioText });
                return sendResult(v2Reply(`${Emoji.CHECK} **Server Bio Updated!**\n> ${bioText}`, Colors.SUCCESS));
            } catch (err) {
                return sendResult(v2Reply(`${Emoji.CROSS} Failed to set bio: ${err.message}`, Colors.ERROR));
            }
        };

        // 3. Bot Owner non-premium confirmation flow
        if (!isGuildPremium && isBotOwner) {
            const container = new ContainerBuilder();
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${Emoji.WARNING} **Server Does Not Have Premium**\n` +
                    `This guild does not have Premium active. As the **Bot Owner**, you can override and proceed with setting the bot bio.\n` +
                    `-# Click **Continue** below to proceed.`
                )
            );
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`continue_bio_${authorId}`)
                    .setLabel('Continue')
                    .setStyle(ButtonStyle.Success)
            );
            container.addActionRowComponents(row);

            const warnPayload = {
                components: [container],
                flags: [MessageFlags.IsComponentsV2],
            };

            const warnMsg = await message.reply(warnPayload);
            const collector = warnMsg.createMessageComponentCollector({ time: 30000 });

            collector.on('collect', async (i) => {
                if (i.user.id !== authorId) {
                    return i.reply({
                        ...v2Reply(`${Emoji.CROSS} Only the bot owner who invoked this command can click this button!`, Colors.ERROR),
                        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    }).catch(() => {});
                }

                await i.deferUpdate().catch(() => {});
                collector.stop('owner_confirmed');
                await performUpdate(warnMsg);
            });

            collector.on('end', (collected, reason) => {
                if (reason !== 'owner_confirmed') {
                    warnMsg.edit(
                        v2Reply(`${Emoji.CROSS} Timed out waiting for Continue confirmation.`, Colors.ERROR)
                    ).catch(() => {});
                }
            });

            return;
        }

        await performUpdate(message);
    }
};
