import { Chat } from '../models/index.js';
import { streamAnswer } from '../services/rag.js';

export async function listChats(req, res) {
  res.json(await Chat.find({ userId: req.user._id }).select('title updatedAt').sort('-updatedAt').limit(50).lean());
}

export async function getChat(req, res) {
  const chat = await Chat.findOne({ _id: req.params.id, userId: req.user._id }).lean();
  if (!chat) return res.status(404).json({ error: 'Chat not found' });
  res.json(chat);
}

export async function deleteChat(req, res) {
  await Chat.deleteOne({ _id: req.params.id, userId: req.user._id });
  res.json({ ok: true });
}

// Streams the grounded answer as Server-Sent Events: meta -> token* -> sources -> done (or error).
export async function streamChat(req, res) {
  const question = String(req.body?.question || '').trim();
  if (!question) return res.status(400).json({ error: 'Ask a question first' });

  let chat = req.body.chatId ? await Chat.findOne({ _id: req.body.chatId, userId: req.user._id }) : null;
  chat ??= await Chat.create({ userId: req.user._id, title: question.slice(0, 60), messages: [] });

  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  send('meta', { chatId: chat.id });
  try {
    const history = chat.messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));
    const result = await streamAnswer({ user: req.user, question, history, onToken: (t) => send('token', { t }) });

    chat.messages.push({ role: 'user', content: question });
    chat.messages.push({ role: 'assistant', content: result.answer, sources: result.sources, notFound: result.notFound });
    await chat.save();

    send('sources', { sources: result.sources, notFound: result.notFound });
    send('done', { chatId: chat.id, messageId: chat.messages.at(-1)._id });
  } catch (err) {
    console.error(err);
    send('error', { message: 'The assistant could not answer right now. Try again in a moment.' });
  }
  res.end();
}
