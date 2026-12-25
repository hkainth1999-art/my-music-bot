import mongoose from 'mongoose';

const guildSettingsSchema = new mongoose.Schema({
    guildId: { type: String, required: true, unique: true, index: true },
    prefix: { type: String, default: '-' },
    idleTimeout: { type: Number, default: 300000 },
    mentionNotifications: { type: Number, default: 1 },
    twentyFourSeven: { type: Number, default: 0 },
    autoplay: { type: Number, default: 0 },
    defaultVolume: { type: Number, default: 80 }
}, { timestamps: true });

export default mongoose.model('GuildSettings', guildSettingsSchema);
