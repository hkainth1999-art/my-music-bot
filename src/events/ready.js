/**
 * ═══════════════════════════════════════════════════════════════
 * LyricFlow — Ready Event & Status Rotator
 * Fires once when the bot connects and rotates presence every 10s
 * ═══════════════════════════════════════════════════════════════
 */

import { ActivityType } from 'discord.js';
import Logger from '../utils/logger.js';

export default {
    name: 'clientReady',
    once: true,
    async execute(client) {
        Logger.ready(`Online as ${client.user.tag} | ${client.guilds.cache.size} guilds`);

        // Notify music manager that Discord client user ID is ready
        client.music?.onClientReady?.();

        let statusIndex = 0;

        const updateStatus = () => {
            try {
                if (!client.user || !client.isReady()) return;

                const guildCount = client.guilds.cache.size;
                const activePlayers = client.music?.queues?.size || 0;

                const statuses = [
                    {
                        name: '-help | /play',
                        type: ActivityType.Listening,
                    },
                    {
                        name: `in ${guildCount} servers | ${activePlayers} active`,
                        type: ActivityType.Streaming,
                        url: 'https://www.twitch.tv/discord',
                    },
                    {
                        name: 'High-Fidelity Music Bot',
                        type: ActivityType.Listening,
                    },
                    {
                        name: '♪ LyricFlow Music',
                        type: ActivityType.Listening,
                    }
                ];

                const current = statuses[statusIndex % statuses.length];
                statusIndex++;

                client.user.setPresence({
                    activities: [current],
                    status: 'dnd', // Set status to DND (Do Not Disturb)
                });
            } catch (err) {
                Logger.error('Failed to update bot presence:', err);
            }
        };

        // Initial presence set immediately
        updateStatus();

        // 10-second Bubble Switch Status Rotator
        if (client._presenceInterval) clearInterval(client._presenceInterval);
        client._presenceInterval = setInterval(updateStatus, 10000);
        client._presenceInterval.unref?.();
    }
};
