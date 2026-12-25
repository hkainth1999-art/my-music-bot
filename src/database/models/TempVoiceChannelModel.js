import mongoose from 'mongoose';

const tempVoiceChannelSchema = new mongoose.Schema({
    channelId: { type: String, required: true, unique: true, index: true },
    guildId: { type: String, required: true, index: true },
    ownerId: { type: String, required: true, index: true },
    originalName: { type: String, default: 'Temp Channel' },
    isLocked: { type: Boolean, default: false },
    isHidden: { type: Boolean, default: false },
    isWaitingRoom: { type: Boolean, default: false },
    textChannelId: { type: String, default: null },
    trustedUsers: { type: [String], default: [] },
    blockedUsers: { type: [String], default: [] },
    createdAt: { type: Date, default: Date.now }
});

export default mongoose.model('TempVoiceChannel', tempVoiceChannelSchema);
