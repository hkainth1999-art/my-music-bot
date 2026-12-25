import { ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';
import { checkProfileEditPermission, isOwner } from '../../utils/validators.js';
import { updateBotGuildProfile } from '../../utils/imageUtils.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';

export default {
    name: 'setbanner',
    aliases: ['botbanner'],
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
                `${Emoji.CROSS} Customizing bot banner requires **LyricFlow Premium**. Contact the bot owner to activate premium!`,
                Colors.ERROR
            ));
        }

        const bannerUrl = args.find(a => /^https?:\/\//i.test(a) || /^data:image\//i.test(a)) || message.attachments.first()?.url;
        if (!bannerUrl) {
            return message.reply(v2Reply(`${Emoji.CROSS} Please attach an image or provide a valid banner image URL!`, Colors.ERROR));
        }

        const performUpdate = async (targetMsg) => {
            const isBotMessage = targetMsg && targetMsg.author?.id === client.user.id;
            const sendResult = (payload) => isBotMessage ? targetMsg.edit(payload) : targetMsg.reply(payload);

            try {
                await updateBotGuildProfile(client, guildId, { bannerUrl: bannerUrl });
                return sendResult(v2Reply(`${Emoji.CHECK} **Server Banner Updated!** Bot banner successfully updated for this server.`, Colors.SUCCESS));
            } catch (err) {
                return sendResult(v2Reply(`${Emoji.CROSS} Failed to set banner: ${err.message}`, Colors.ERROR));
            }
        };

        // 3. Bot Owner non-premium confirmation flow
        if (!isGuildPremium && isBotOwner) {
            const container = new ContainerBuilder();
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${Emoji.WARNING} **Server Does Not Have Premium**\n` +
                    `This guild does not have Premium active. As the **Bot Owner**, you can override and proceed with setting the bot banner.\n` +
                    `-# Click **Continue** below to proceed.`
                )
            );
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`continue_banner_${authorId}`)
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
