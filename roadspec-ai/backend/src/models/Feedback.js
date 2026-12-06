import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const feedbackSchema = new mongoose.Schema(
  {
    chatId: { type: ObjectId, ref: 'Chat' },
    messageId: { type: ObjectId },
    userId: { type: ObjectId, ref: 'User' },
    rating: { type: String, enum: ['up', 'down'], required: true },
    comment: { type: String, default: '' },
    // Snapshot so admins can review feedback even if the chat is later deleted
    question: String,
    answer: String,
  },
  { timestamps: true }
);

feedbackSchema.index({ userId: 1, messageId: 1 }, { unique: true });

export default mongoose.model('Feedback', feedbackSchema);
