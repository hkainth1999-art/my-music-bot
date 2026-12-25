import mongoose from 'mongoose';

const noPrefixSchema = new mongoose.Schema({
    targetId: { type: String, required: true, unique: true, index: true },
    type: { type: String, required: true, enum: ['guild', 'user'] },
    addedBy: { type: String, required: true },
    addedAt: { type: Date, default: Date.now }
});

export default mongoose.model('NoPrefix', noPrefixSchema);
