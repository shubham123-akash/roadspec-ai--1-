import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config.js';

const genAI = new GoogleGenerativeAI(config.geminiKey);
const modelFor = (system) =>
  genAI.getGenerativeModel({
    model: config.llmModel,
    systemInstruction: system,
    generationConfig: { temperature: 0.1 },
  });

export async function* streamText({ system, prompt }) {
  const result = await modelFor(system).generateContentStream(prompt);
  for await (const chunk of result.stream) {
    const t = chunk.text();
    if (t) yield t;
  }
}

export async function generateText({ system, prompt }) {
  const result = await modelFor(system).generateContent(prompt);
  return result.response.text().trim();
}
