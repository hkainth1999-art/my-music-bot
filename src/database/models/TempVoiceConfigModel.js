import mongoose from 'mongoose';

const tempVoiceConfigSchema = new mongoose.Schema({
    guildId: { type: String, required: true, unique: true, index: true },
    channelId: { type: String, required: true },
    categoryId: { type: String, default: null },
    controlChannelId: { type: String, default: null },
    nameFormat: { type: String, default: "{user}'s Channel" },
    defaultLimit: { type: Number, default: 0 },
    featureHiding: { type: Number, default: 1 },
    featureLocking: { type: Number, default: 1 },
    featureClaiming: { type: Number, default: 1 },
    featureTransfer: { type: Number, default: 1 },
    featureDeleteEmpty: { type: Number, default: 1 },
    createdAt: { type: Date, default: Date.now }
});

export default mongoose.model('TempVoiceConfig', tempVoiceConfigSchema);
