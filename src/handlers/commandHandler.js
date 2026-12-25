import { REST, Routes, Collection, RESTEvents } from 'discord.js';
import { readdirSync, statSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import Logger from '../utils/logger.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Recursively get all .js files from a directory
 * @param {string} dir
 * @returns {string[]}
 */
function getAllFiles(dir) {
    const files = [];
    for (const item of readdirSync(dir)) {
        const fullPath = join(dir, item);
        if (statSync(fullPath).isDirectory()) {
            files.push(...getAllFiles(fullPath));
        } else if (item.endsWith('.js')) {
            files.push(fullPath);
        }
    }
    return files;
}

/**
 * Load all commands and register slash commands with Discord
 * @param {LyricFlowClient} client
 */
export async function loadCommands(client) {
    client.commands = new Collection();
    client.aliases = new Collection();

    const commandsPath = join(__dirname, '..', 'commands');
    const commandFiles = getAllFiles(commandsPath);
    const slashCommands = [];
    let loaded = 0;

    for (const filePath of commandFiles) {
        try {
            const commandModule = await import(pathToFileURL(filePath).href);
            const command = commandModule.default;
            if (!command) {
                Logger.warn(`Command file ${filePath} has no default export, skipping.`);
                continue;
            }

            // Prefix-only commands (no SlashCommandBuilder data)
            if (command.prefixOnly || !command.data) {
                const cmdName = command.name || command.aliases?.[0];
                if (!cmdName) {
                    Logger.warn(`Prefix-only command ${filePath} has no name or aliases, skipping.`);
                    continue;
                }
                if (client.commands.has(cmdName)) {
                    Logger.warn(`Duplicate command name "${cmdName}" in ${filePath}, skipping.`);
                    continue;
                }
                client.commands.set(cmdName, command);
                if (command.aliases && Array.isArray(command.aliases)) {
                    for (const alias of command.aliases) {
                        if (!client.aliases.has(alias)) {
                            client.aliases.set(alias, cmdName);
                        }
                    }
                }
                loaded++;
                continue;
            }

            if (!command?.data?.name || typeof command.data.toJSON !== 'function') {
                Logger.warn(`Command file ${filePath} is missing valid SlashCommandBuilder data, skipping.`);
                continue;
            }

            if (client.commands.has(command.data.name)) {
                Logger.warn(`Duplicate slash command "${command.data.name}" in ${filePath}, skipping.`);
                continue;
            }

            // Register in the commands collection
            client.commands.set(command.data.name, command);

            // Register aliases for prefix commands
            if (command.aliases && Array.isArray(command.aliases)) {
                for (const alias of command.aliases) {
                    if (!client.aliases.has(alias)) {
                        client.aliases.set(alias, command.data.name);
                    }
                }
            }

            // Add to slash commands array for registration
            slashCommands.push(command.data.toJSON());
            loaded++;
        } catch (err) {
            Logger.error(`Failed to load command: ${filePath}`, err);
        }
    }

    Logger.success(`Loaded ${loaded} command(s)`);

    if (!slashCommands.length || !process.env.DISCORD_TOKEN || !process.env.CLIENT_ID) {
        Logger.warn('Skipped slash command registration (empty command list or missing credentials).');
    }

    return { loaded, slashCommands };
}

/**
 * Register slash commands globally via Discord REST API
 * @param {Array} commands - Array of slash command JSON data
 */
export async function registerSlashCommands(commands) {
    if (!Array.isArray(commands) || commands.length === 0) return;

    const rest = new REST({ version: '10', timeout: 12000, retries: 1 }).setToken(process.env.DISCORD_TOKEN);
    rest.on(RESTEvents.RateLimited, (info) => {
        Logger.warn(`[Slash Reg RateLimit] Retry after ${info.retryAfter}ms (Global: ${info.global})`);
    });
    let timeoutId = null;

    try {
        Logger.info(`Registering ${commands.length} slash command(s)...`);

        await Promise.race([
            rest.put(
                Routes.applicationCommands(process.env.CLIENT_ID),
                { body: commands }
            ),
            new Promise((_, reject) => {
                timeoutId = setTimeout(() => reject(new Error('Slash command registration timed out after 15s')), 15000);
                timeoutId.unref?.();
            }),
        ]);

        Logger.success(`Registered ${commands.length} slash command(s) globally`);
    } catch (err) {
        Logger.error('Failed to register slash commands', err);
    } finally {
        if (timeoutId) clearTimeout(timeoutId);
    }
}
