import mongoose from 'mongoose';

const playHistorySchema = new mongoose.Schema({
    guildId: { type: String, required: true, index: true },
    trackTitle: { type: String, required: true },
    trackAuthor: { type: String, default: 'Unknown' },
    trackUri: { type: String, default: '' },
    trackThumbnail: { type: String, default: '' },
    trackDuration: { type: Number, default: 0 },
    requesterId: { type: String, default: '' },
    requesterTag: { type: String, default: 'Unknown' },
    playedAt: { type: Date, default: Date.now, index: true }
});

export default mongoose.model('PlayHistory', playHistorySchema);
