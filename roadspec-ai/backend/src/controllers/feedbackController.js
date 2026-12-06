import { Chat, Feedback } from '../models/index.js';

// One rating per user per answer; sending again updates it (e.g. to add a comment).
export async function createFeedback(req, res) {
  const { chatId, messageId, rating, comment = '' } = req.body || {};
  if (!['up', 'down'].includes(rating)) return res.status(400).json({ error: 'Rating must be up or down' });

  const chat = await Chat.findOne({ _id: chatId, userId: req.user._id }).lean();
  const idx = chat ? chat.messages.findIndex((m) => String(m._id) === String(messageId)) : -1;
  if (idx < 0) return res.status(404).json({ error: 'Message not found' });

  const feedback = await Feedback.findOneAndUpdate(
    { userId: req.user._id, messageId },
    { chatId, rating, comment, question: chat.messages[idx - 1]?.content, answer: chat.messages[idx].content },
    { upsert: true, new: true }
  );
  res.json(feedback);
}

export async function listFeedback(_req, res) {
  res.json(await Feedback.find().populate('userId', 'name email').sort('-createdAt').limit(200).lean());
}
