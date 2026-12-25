import { SlashCommandBuilder } from 'discord.js';
import { buildHelpPanel } from '../../ui/HelpPanel.js';

export default {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Display LyricFlow interactive help menu and command list')
        .addStringOption(opt =>
            opt.setName('category')
                .setDescription('Select a command category')
                .setRequired(false)
                .addChoices(
                    { name: 'Music', value: 'music' },
                    { name: 'Join to Create (J2C)', value: 'j2c' },
                    { name: 'Premium', value: 'premium' },
                    { name: 'Utility', value: 'utility' },
                    { name: 'Owner / NoPrefix', value: 'noprefix' }
                )
        ),
    aliases: ['h', 'commands'],
    category: 'utility',
    premium: false,
    djOnly: false,

    async execute(interaction, client) {
        const category = interaction.options.getString('category') || 'overview';
        const prefix = client.guildSettings?.get(interaction.guildId)?.prefix || process.env.DEFAULT_PREFIX || '-';

        const panel = buildHelpPanel({
            client,
            guild: interaction.guild,
            prefix,
            activeCategory: category,
        });

        await interaction.reply(panel);
    },

    async prefixExecute(message, args, client) {
        const categoryArg = args[0]?.toLowerCase();
        const validCategories = ['music', 'j2c', 'premium', 'utility', 'noprefix'];
        const activeCategory = validCategories.includes(categoryArg) ? categoryArg : 'overview';
        const prefix = client.guildSettings?.get(message.guild.id)?.prefix || process.env.DEFAULT_PREFIX || '-';

        const panel = buildHelpPanel({
            client,
            guild: message.guild,
            prefix,
            activeCategory,
        });

        await message.reply(panel);
    }
};
