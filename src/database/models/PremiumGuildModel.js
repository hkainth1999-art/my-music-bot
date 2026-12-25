import mongoose from 'mongoose';

const premiumGuildSchema = new mongoose.Schema({
    guildId: { type: String, required: true, unique: true, index: true },
    addedBy: { type: String, required: true },
    addedAt: { type: Date, default: Date.now },
    features: { type: Object, default: {} },
    avatarUrl: { type: String, default: null },
    bannerUrl: { type: String, default: null },
    bio: { type: String, default: null }
});

export default mongoose.model('PremiumGuild', premiumGuildSchema);
