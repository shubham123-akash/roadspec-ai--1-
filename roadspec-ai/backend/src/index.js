import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { connectDb } from './db.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import packageRoutes from './routes/packages.js';
import documentRoutes from './routes/documents.js';
import chatRoutes from './routes/chat.js';
import feedbackRoutes from './routes/feedback.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/feedback', feedbackRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

await connectDb();
app.listen(config.port, () => console.log(`RoadSpec API on :${config.port}`));
