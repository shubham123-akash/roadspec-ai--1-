import 'dotenv/config';
const env = (k, d) => process.env[k] ?? d;

export const config = {
  port: Number(env('PORT', 4000)),
  mongoUri: env('MONGO_URI', 'mongodb://localhost:27017/roadspec'),
  redisUrl: env('REDIS_URL', 'redis://localhost:6379'),
  chromaUrl: env('CHROMA_URL', 'http://localhost:8000'),
  geminiKey: env('GEMINI_API_KEY', ''),
  llmModel: env('LLM_MODEL', 'gemini-2.5-flash'),
  embedModel: env('EMBED_MODEL', 'gemini-embedding-001'),
  jwtSecret: env('JWT_SECRET', 'change-me'),
  uploadDir: env('UPLOAD_DIR', './storage/uploads'),
  notFoundDistance: Number(env('NOT_FOUND_DISTANCE', 0.55)),
  topK: Number(env('TOP_K', 6)),
  ocrMinChars: Number(env('OCR_MIN_CHARS', 40)),
  amendMargin: Number(env('AMEND_MARGIN', 0.15)),
};
