import mongoose from 'mongoose';

const savedPlaylistSchema = new mongoose.Schema({
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    tracks: { type: Array, default: [] },
    createdAt: { type: Date, default: Date.now }
});

savedPlaylistSchema.index({ guildId: 1, userId: 1, name: 1 }, { unique: true });

export default mongoose.model('SavedPlaylist', savedPlaylistSchema);
