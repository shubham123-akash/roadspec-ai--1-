// Generates eval/questions.json with 25 empty slots in the mix the panel is likely to test.
// Fill in question / expectedDoc / expectedPage from the supplied PDFs, then run `npm run eval`.
import fs from 'node:fs';

const mix = [
  ['factual', 10, 'engineer.a@roadspec.test'],
  ['amendment', 4, 'engineer.a@roadspec.test'],
  ['table', 3, 'engineer.a@roadspec.test'],
  ['scanned', 3, 'engineer.a@roadspec.test'],
  ['unanswerable', 3, 'engineer.a@roadspec.test'],
  ['restricted', 2, 'engineer.a@roadspec.test'], // asked as a user WITHOUT access: must be refused
];
const questions = mix.flatMap(([category, n, asUser]) =>
  Array.from({ length: n }, (_, i) => ({
    id: `${category}-${i + 1}`,
    category,
    asUser,
    question: 'TODO',
    expectedDoc: category === 'unanswerable' || category === 'restricted' ? null : 'TODO document name',
    expectedPage: category === 'unanswerable' || category === 'restricted' ? null : 0,
    expectNotFound: category === 'unanswerable' || category === 'restricted',
  }))
);
fs.writeFileSync(new URL('./questions.json', import.meta.url), JSON.stringify(questions, null, 2));
console.log(`Wrote ${questions.length} question slots to eval/questions.json`);
