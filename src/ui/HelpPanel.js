/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Interactive Help Menu UI Panel
 * Built with Discord Components V2 (ContainerBuilder, SectionBuilder, SelectMenus, Link Buttons)
 * All emojis imported dynamically from emojis.json
 * ═══════════════════════════════════════════════════════════════
 */

import {
    ContainerBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    MessageFlags,
} from 'discord.js';
import { Emoji, safeEmoji } from '../utils/constants.js';
import { getTotalCommandCount } from '../utils/formatters.js';

/**
 * Build the LyricFlow Help Panel (Components V2)
 * @param {object} options
 * @param {import('discord.js').Client} options.client
 * @param {import('discord.js').Guild} options.guild
 * @param {string} [options.prefix]
 * @param {string} [options.activeCategory='overview']
 * @returns {{ components: Array, flags: number }}
 */
export function buildHelpPanel({ client, guild, prefix, activeCategory = 'overview' }) {
    const container = new ContainerBuilder();

    const serverPrefix = prefix
        || (guild && client?.guildSettings?.get(guild.id)?.prefix)
        || process.env.DEFAULT_PREFIX
        || '-';

    const botAvatar = client?.user?.displayAvatarURL?.({ extension: 'png', size: 256 })
        || 'https://cdn.discordapp.com/embed/avatars/0.png';

    const totalCommands = getTotalCommandCount(client);
    const ping = client?.getPing ? client.getPing() : (client?.ws?.ping ?? 15);

    // 1. Header Section with Bot Avatar & Server Meta (colon separator format)
    const headerSection = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `## ${Emoji.HELP_MUSIC || '🎵'} **LyricFlow Help Menu**\n\n` +
                `**Prefix for this server:** \`${serverPrefix}\`\n` +
                `**Total Commands:** \`${totalCommands}\`\n`
            )
        )
        .setThumbnailAccessory(
            new ThumbnailBuilder().setURL(botAvatar)
        );

    container.addSectionComponents(headerSection);
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    // 2. Body Display based on active category
    const formatCmd = (cmd, desc) => `${Emoji.DOT || '•'} : \`${serverPrefix}${cmd}\` : ${desc}`;
    let bodyContent = '';

    switch (activeCategory) {
        case 'music': {
            bodyContent = [
                `### ${Emoji.HELP_MUSIC || '🎵'} : **Music Module Commands** (\`22\` Commands)`,
                formatCmd('play <song/url>', 'Play music from YouTube, Spotify, SoundCloud'),
                formatCmd('search <query>', 'Search interactive YouTube tracks'),
                formatCmd('spotifyplay <url>', 'Play Spotify tracks, albums, or playlists'),
                formatCmd('spotifysearch <query>', 'Search Spotify tracks interactively'),
                formatCmd('applesearch <query>', 'Search Apple Music tracks interactively'),
                formatCmd('pause', 'Pause current music playback'),
                formatCmd('resume', 'Resume paused playback'),
                formatCmd('skip', 'Skip to the next track in queue'),
                formatCmd('skipto <position>', 'Skip to a specific track position in queue'),
                formatCmd('stop', 'Stop playback, clear queue & disconnect'),
                formatCmd('volume <0-150>', 'Set playback volume level'),
                formatCmd('queue [page]', 'View interactive track queue'),
                formatCmd('nowplaying', 'View active track & playback card'),
                formatCmd('loop <off/track/queue>', 'Toggle loop mode'),
                formatCmd('filter [preset]', 'Apply Clarity, Hi-Fi, 8D, Bassboost, Nightcore filters'),
                formatCmd('clear', 'Clear all tracks from queue'),
                formatCmd('shuffle', 'Randomize queue track order'),
                formatCmd('seek <time>', 'Seek to timestamp (e.g. `1:30`)'),
                formatCmd('join', 'Connect bot to your voice channel'),
                formatCmd('leave', 'Disconnect bot from voice channel'),
                formatCmd('247', 'Toggle 24/7 mode in voice channel'),
                formatCmd('autoplay', 'Toggle automatic track recommendations'),
            ].join('\n');
            break;
        }

        case 'j2c': {
            bodyContent = [
                `### ${Emoji.HELP_J2C || '🔊'} : **Join to Create (J2C) Module** (\`18\` Controls & Subcommands)`,
                formatCmd('j2c', 'View Join to Create Status & Setup Guide'),
                formatCmd('j2c setup auto', 'Automatic 1-Click System Setup'),
                formatCmd('j2c reset', 'Delete all JTC channels & reset database'),
                `${Emoji.JTC_NAME || '✏️'} : \`Name\` : Rename temporary voice channel`,
                `${Emoji.JTC_LIMIT || '👥'} : \`Limit\` : Set max member capacity (\`0\` = Unlimited)`,
                `${Emoji.JTC_PRIVACY || '🔒'} : \`Privacy\` : Lock, Unlock, Hide, or Unhide channel`,
                `${Emoji.JTC_WAITINGROOM || '⏳'} : \`Waiting Room\` : Require permission to speak`,
                `${Emoji.JTC_CHAT || '💬'} : \`Chat\` : Open text chat interface in VC`,
                `${Emoji.JTC_TRUST || '🛡️'} : \`Trust\` : Grant trusted connect access`,
                `${Emoji.JTC_UNTRUST || '🚫'} : \`Untrust\` : Revoke trusted access from user`,
                `${Emoji.JTC_INVITE || '✉️'} : \`Invite\` : Send direct voice channel invite`,
                `${Emoji.JTC_KICK || '👢'} : \`Kick\` : Disconnect user from voice channel`,
                `${Emoji.JTC_REGION || '🌐'} : \`Region\` : Change voice server RTC region`,
                `${Emoji.JTC_BLOCK || '⛔'} : \`Block\` : Ban user from connecting & viewing`,
                `${Emoji.JTC_UNBLOCK || '✅'} : \`Unblock\` : Remove block restriction`,
                `${Emoji.JTC_CLAIM || '👑'} : \`Claim\` : Claim unowned voice channel`,
                `${Emoji.JTC_TRANSFER || '🔄'} : \`Transfer\` : Transfer channel ownership`,
                `${Emoji.JTC_DELETE || '🗑️'} : \`Delete\` : Instantly delete temporary channel`,
            ].join('\n');
            break;
        }

        case 'premium': {
            bodyContent = [
                `### ${Emoji.HELP_PREMIUM || '💎'} : **Premium Customization Module** (\`5\` Commands)`,
                formatCmd('premium', 'View server premium status & active perks'),
                formatCmd('botprofile', 'Custom Bot Profile Interface & Customizer'),
                formatCmd('setavatar <url>', 'Custom Bot Avatar for your server'),
                formatCmd('setbanner <url>', 'Custom Bot Banner for your server'),
                formatCmd('setbio <text>', 'Custom Bot Profile Bio text'),
            ].join('\n');
            break;
        }

        case 'utility': {
            bodyContent = [
                `### ${Emoji.HELP_UTILITY || '⚙️'} : **Utility & System Module** (\`10\` Commands)`,
                formatCmd('help', 'Interactive Help Menu Interface'),
                formatCmd('ping', 'View WebSocket, REST, and cluster latency'),
                formatCmd('botinfo', 'View bot statistics & server information'),
                formatCmd('prefix [new_prefix]', 'View or change server prefix'),
                formatCmd('settings', 'Guild settings & configuration panel'),
                formatCmd('stats', 'Cluster & Lavalink system statistics'),
                formatCmd('nodes', 'Interactive Lavalink nodes status & load balancing panel'),
                formatCmd('history', 'View played tracks history'),
                formatCmd('botpanel', 'Interactive bot control panel'),
                formatCmd('devinfo', 'Developer & system information'),
            ].join('\n');
            break;
        }

        case 'noprefix': {
            bodyContent = [
                `### ${Emoji.HELP_NOPREFIX || '🚀'} : **Owner & NoPrefix Module** (\`3\` Commands)`,
                formatCmd('noprefix add <user>', 'Grant NoPrefix access to user'),
                formatCmd('noprefix remove <user>', 'Revoke NoPrefix access'),
                formatCmd('noprefix list', 'View all active NoPrefix users'),
            ].join('\n');
            break;
        }

        default: {
            bodyContent =
                `> ${Emoji.HELP_OVERVIEW || '📂'} \`:\` **General / Overview**\n` +
                `> ${Emoji.HELP_MUSIC || '🎵'} \`:\` **Music**\n` +
                `> ${Emoji.HELP_J2C || '🔊'} \`:\` **Join to Create (J2C)**\n` +
                `> ${Emoji.HELP_PREMIUM || '💎'} \`:\` **Premium**\n` +
                `> ${Emoji.HELP_UTILITY || '⚙️'} \`:\` **Utility**\n` +
                `> ${Emoji.HELP_NOPREFIX || '👑'} \`:\` **NoPrefix / Owner**\n\n` +
                `*Use the select menu below to explore detailed command lists for each module!*`;
            break;
        }
    }

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(bodyContent)
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    // Footer Watermark inside Container
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`Powered By LyricFlow Development`)
    );

    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

    // 3. Category Select Menu inside Container
    const optOverview = new StringSelectMenuOptionBuilder()
        .setLabel('Overview / Categories')
        .setValue('overview')
        .setDescription('View all available category modules')
        .setDefault(activeCategory === 'overview');
    const emoOverview = safeEmoji(Emoji.HELP_OVERVIEW || '📂');
    if (emoOverview) optOverview.setEmoji(emoOverview);

    const optMusic = new StringSelectMenuOptionBuilder()
        .setLabel('Music')
        .setValue('music')
        .setDescription('View 22 music player, search & filter commands')
        .setDefault(activeCategory === 'music');
    const emoMusic = safeEmoji(Emoji.HELP_MUSIC || '🎵');
    if (emoMusic) optMusic.setEmoji(emoMusic);

    const optJ2c = new StringSelectMenuOptionBuilder()
        .setLabel('Join to Create (J2C)')
        .setValue('j2c')
        .setDescription('View 18 temp voice channel controls')
        .setDefault(activeCategory === 'j2c');
    const emoJ2c = safeEmoji(Emoji.HELP_J2C || '🔊');
    if (emoJ2c) optJ2c.setEmoji(emoJ2c);

    const optPremium = new StringSelectMenuOptionBuilder()
        .setLabel('Premium')
        .setValue('premium')
        .setDescription('View custom avatar, banner & profile perks')
        .setDefault(activeCategory === 'premium');
    const emoPremium = safeEmoji(Emoji.HELP_PREMIUM || '💎');
    if (emoPremium) optPremium.setEmoji(emoPremium);

    const optUtility = new StringSelectMenuOptionBuilder()
        .setLabel('Utility')
        .setValue('utility')
        .setDescription('View server settings & system statistics')
        .setDefault(activeCategory === 'utility');
    const emoUtility = safeEmoji(Emoji.HELP_UTILITY || '⚙️');
    if (emoUtility) optUtility.setEmoji(emoUtility);

    const optNoprefix = new StringSelectMenuOptionBuilder()
        .setLabel('Owner / NoPrefix')
        .setValue('noprefix')
        .setDescription('View owner & NoPrefix manager controls')
        .setDefault(activeCategory === 'noprefix');
    const emoNoprefix = safeEmoji(Emoji.HELP_NOPREFIX || '🚀');
    if (emoNoprefix) optNoprefix.setEmoji(emoNoprefix);

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('help_select_category')
        .setPlaceholder('> Select a module to view...')
        .addOptions(optOverview, optMusic, optJ2c, optPremium, optUtility, optNoprefix);

    const selectRow = new ActionRowBuilder().addComponents(selectMenu);

    // 4. Link Action Row Buttons inside Container
    const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${client?.user?.id || '0'}&permissions=8&scope=bot%20applications.commands`;

    const btnSupport = new ButtonBuilder()
        .setLabel('Support Server')
        .setStyle(ButtonStyle.Link)
        .setURL('https://discord.gg/lyricflow');
    const emoSupport = safeEmoji(Emoji.HELP_SUPPORT || '🎧');
    if (emoSupport) btnSupport.setEmoji(emoSupport);

    const btnInvite = new ButtonBuilder()
        .setLabel('Invite Me')
        .setStyle(ButtonStyle.Link)
        .setURL(inviteUrl);
    const emoInvite = safeEmoji(Emoji.HELP_INVITE || '➕');
    if (emoInvite) btnInvite.setEmoji(emoInvite);

    const btnWebsite = new ButtonBuilder()
        .setLabel('Website')
        .setStyle(ButtonStyle.Link)
        .setURL('https://lyricflow.app');
    const emoWebsite = safeEmoji(Emoji.HELP_WEBSITE || '🌐');
    if (emoWebsite) btnWebsite.setEmoji(emoWebsite);

    const buttonRow = new ActionRowBuilder().addComponents(btnSupport, btnInvite, btnWebsite);

    // Add select menu and button row INSIDE container frame
    container.addActionRowComponents(selectRow);
    container.addActionRowComponents(buttonRow);

    return {
        components: [container],
        flags: [MessageFlags.IsComponentsV2],
    };
}
