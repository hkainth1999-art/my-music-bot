import { REST, Routes, Collection } from 'discord.js';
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

            // Prefix-only commands (no SlashCommandBuilder data)
            if (command.prefixOnly || !command.data) {
                const cmdName = command.name || command.aliases?.[0];
                if (!cmdName) {
                    Logger.warn(`Prefix-only command ${filePath} has no name or aliases, skipping.`);
                    continue;
                }
                client.commands.set(cmdName, command);
                if (command.aliases && Array.isArray(command.aliases)) {
                    for (const alias of command.aliases) {
                        client.aliases.set(alias, cmdName);
                    }
                }
                loaded++;
                continue;
            }

            if (!command?.data?.name) {
                Logger.warn(`Command file ${filePath} is missing data.name, skipping.`);
                continue;
            }

            // Register in the commands collection
            client.commands.set(command.data.name, command);

            // Register aliases for prefix commands
            if (command.aliases && Array.isArray(command.aliases)) {
                for (const alias of command.aliases) {
                    client.aliases.set(alias, command.data.name);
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

    // Register slash commands with Discord
    await registerSlashCommands(slashCommands);
}

/**
 * Register slash commands globally via Discord REST API
 * @param {Array} commands - Array of slash command JSON data
 */
async function registerSlashCommands(commands) {
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

    try {
        Logger.info(`Registering ${commands.length} slash command(s)...`);

        await rest.put(
            Routes.applicationCommands(process.env.CLIENT_ID),
            { body: commands }
        );

        Logger.success(`Registered ${commands.length} slash command(s) globally`);
    } catch (err) {
        Logger.error('Failed to register slash commands', err);
    }
}
