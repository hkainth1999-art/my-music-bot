import { ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';
import { checkProfileEditPermission, isOwner } from '../../utils/validators.js';
import { updateBotGuildProfile } from '../../utils/imageUtils.js';
import { Emoji, Colors } from '../../utils/constants.js';
import { v2Reply } from '../../utils/v2Reply.js';
import { buildBotProfilePanel } from '../../ui/BotProfilePanel.js';

export default {
    name: 'botprofile',
    aliases: ['setprofile', 'bp'],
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
                `${Emoji.CROSS} Customizing bot profile (avatar/banner/bio) requires **LyricFlow Premium**. Contact the bot owner to activate premium!`,
                Colors.ERROR
            ));
        }

        // Strip optional leading 'set' keyword only
        const cleanArgs = args[0]?.toLowerCase() === 'set' ? args.slice(1) : args;
        const subcommand = cleanArgs[0]?.toLowerCase();

        if (!subcommand || subcommand === 'panel' || subcommand === 'show') {
            const panel = await buildBotProfilePanel({
                guild: message.guild,
                client,
                isPremium: isGuildPremium,
                isOwner: isBotOwner,
            });
            return message.reply(panel);
        }

        // Extract input URL (find first http/https URL or data URI in cleanArgs, or attachment)
        const findUrl = cleanArgs.slice(1).find(a => /^https?:\/\//i.test(a) || /^data:image\//i.test(a));
        const inputUrl = findUrl || message.attachments.first()?.url || cleanArgs[1];

        // Helper to perform update logic safely
        const performUpdate = async (targetMsg) => {
            const isBotMessage = targetMsg && targetMsg.author?.id === client.user.id;
            const sendResult = (payload) => isBotMessage ? targetMsg.edit(payload) : targetMsg.reply(payload);

            try {
                if (subcommand === 'avatar') {
                    if (!inputUrl) return sendResult(v2Reply(`${Emoji.CROSS} Please attach an image or provide a valid image URL!\nExample: \`-bp avatar https://example.com/avatar.png\``, Colors.ERROR));
                    await updateBotGuildProfile(client, guildId, { avatarUrl: inputUrl });
                    return sendResult(v2Reply(`${Emoji.CHECK} **Server Avatar Updated!** Bot avatar successfully updated for this server.`, Colors.SUCCESS));
                }

                if (subcommand === 'banner') {
                    if (!inputUrl) return sendResult(v2Reply(`${Emoji.CROSS} Please attach an image or provide a valid banner image URL!\nExample: \`-bp banner https://example.com/banner.png\``, Colors.ERROR));
                    await updateBotGuildProfile(client, guildId, { bannerUrl: inputUrl });
                    return sendResult(v2Reply(`${Emoji.CHECK} **Server Banner Updated!** Bot banner successfully updated for this server.`, Colors.SUCCESS));
                }

                if (subcommand === 'bio') {
                    const bioText = cleanArgs.slice(1).join(' ');
                    if (!bioText) return sendResult(v2Reply(`${Emoji.CROSS} Please provide text for the bot bio!`, Colors.ERROR));
                    if (bioText.length > 190) return sendResult(v2Reply(`${Emoji.CROSS} Bio text must be 190 characters or less.`, Colors.ERROR));

                    await updateBotGuildProfile(client, guildId, { bio: bioText });
                    return sendResult(v2Reply(`${Emoji.CHECK} **Server Bio Updated!**\n> ${bioText}`, Colors.SUCCESS));
                }

                if (subcommand === 'reset') {
                    const target = cleanArgs[1]?.toLowerCase() || 'all';
                    if (!['all', 'avatar', 'banner', 'bio'].includes(target)) {
                        return sendResult(v2Reply(`${Emoji.CROSS} Invalid reset target \`${target}\`. Use \`all\`, \`avatar\`, \`banner\`, or \`bio\`.`, Colors.ERROR));
                    }
                    const resetPayload = {};
                    if (target === 'avatar' || target === 'all') resetPayload.avatarUrl = null;
                    if (target === 'banner' || target === 'all') resetPayload.bannerUrl = null;
                    if (target === 'bio' || target === 'all') resetPayload.bio = null;
                    await updateBotGuildProfile(client, guildId, resetPayload);
                    return sendResult(v2Reply(`${Emoji.CHECK} Reset **${target}** for bot server profile.`, Colors.SUCCESS));
                }

                return sendResult(v2Reply(`${Emoji.CROSS} Unknown subcommand. Use \`avatar\`, \`banner\`, \`bio\`, or \`reset\`.`, Colors.ERROR));
            } catch (err) {
                return sendResult(v2Reply(`${Emoji.CROSS} ${err.message}`, Colors.ERROR));
            }
        };

        // 3. Bot Owner non-premium confirmation flow
        if (!isGuildPremium && isBotOwner) {
            const container = new ContainerBuilder();
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${Emoji.WARNING} **Server Does Not Have Premium**\n` +
                    `This guild does not have Premium active. As the **Bot Owner**, you can override and proceed with setting the bot profile.\n` +
                    `-# Click **Continue** below to proceed.`
                )
            );
            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`continue_botprofile_${authorId}`)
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
                    ).catch(() => { });
                }
            });

            return;
        }

        // Standard execution for premium guild
        await performUpdate(message);
    }
};
