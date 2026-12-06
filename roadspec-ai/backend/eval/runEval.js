// Evaluation harness: Recall@5, citation accuracy, and refusal accuracy over questions.json.
// Usage: npm run eval
import fs from 'node:fs';
import { connectDb } from '../src/db.js';
import { User } from '../src/models/index.js';
import { retrieve, streamAnswer } from '../src/services/rag.js';

const questions = JSON.parse(fs.readFileSync(new URL('./questions.json', import.meta.url), 'utf8'))
  .filter((q) => q.question && q.question !== 'TODO');
if (!questions.length) {
  console.error('No filled-in questions. Run `node eval/buildTemplate.js`, then fill in eval/questions.json.');
  process.exit(1);
}
await connectDb();

const users = new Map();
const userFor = async (email) => {
  if (!users.has(email)) users.set(email, await User.findOne({ email }).lean());
  return users.get(email);
};
const sameDoc = (a, b) => a && b && a.toLowerCase().includes(b.toLowerCase());

const rows = [];
for (const q of questions) {
  const user = await userFor(q.asUser);
  if (!user) { console.error(`Unknown user ${q.asUser}`); process.exit(1); }

  const { hits } = await retrieve(q.question, user);
  const top5 = hits.slice(0, 5);
  const recall = q.expectedDoc ? top5.some((h) => sameDoc(h.meta.docName, q.expectedDoc) && h.meta.page === q.expectedPage) : null;

  const res = await streamAnswer({ user, question: q.question });
  const citationOk = q.expectedDoc ? res.sources.some((s) => sameDoc(s.docName, q.expectedDoc) && s.page === q.expectedPage) && !res.notFound : null;
  const refusalOk = q.expectNotFound ? res.notFound : null;
  rows.push({ id: q.id, category: q.category, recall, citationOk, refusalOk, answer: res.answer.slice(0, 160) });
  console.log(`${q.id.padEnd(16)} recall@5=${recall} citation=${citationOk} refusal=${refusalOk}`);
}

const rate = (key) => {
  const v = rows.map((r) => r[key]).filter((x) => x !== null);
  return v.length ? `${((v.filter(Boolean).length / v.length) * 100).toFixed(0)}% (${v.filter(Boolean).length}/${v.length})` : 'n/a';
};
console.log('\n=== Summary ===');
console.log('Recall@5          :', rate('recall'));
console.log('Citation accuracy :', rate('citationOk'));
console.log('Correct refusals  :', rate('refusalOk'));
fs.writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(rows, null, 2));
process.exit(0);
