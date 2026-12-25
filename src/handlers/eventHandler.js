import { readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import Logger from '../utils/logger.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Load and register all event handlers
 * @param {LyricFlowClient} client
 */
export async function loadEvents(client) {
    if (client._eventsLoaded) return;
    client._eventsLoaded = true;

    const eventsPath = join(__dirname, '..', 'events');
    const eventFiles = readdirSync(eventsPath).filter(f => f.endsWith('.js'));
    let loaded = 0;

    for (const file of eventFiles) {
        try {
            const filePath = join(eventsPath, file);
            const eventModule = await import(pathToFileURL(filePath).href);
            const event = eventModule.default;

            if (!event?.name || typeof event.execute !== 'function') {
                Logger.warn(`Event file ${file} is missing a valid name or execute function, skipping.`);
                continue;
            }

            const handler = async (...args) => {
                try {
                    await event.execute(...args, client);
                } catch (err) {
                    if (err?.code === 10062 || err?.code === 40060 || err?.message?.includes('Unknown interaction')) {
                        return; // Safely ignore expired Discord interaction tokens
                    }
                    Logger.error(`Error executing event handler '${event.name}':`, err);
                }
            };

            if (event.once) {
                client.once(event.name, handler);
            } else {
                client.on(event.name, handler);
            }

            loaded++;
        } catch (err) {
            Logger.error(`Failed to load event: ${file}`, err);
        }
    }

    Logger.success(`Loaded ${loaded} event(s)`);
}
