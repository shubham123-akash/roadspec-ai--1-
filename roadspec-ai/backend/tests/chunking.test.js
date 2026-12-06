import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkPage, splitText, splitTable } from '../src/services/chunking.js';

const para = (n) => Array.from({ length: n }, (_, i) => `Sentence number ${i} describes the compaction requirement.`).join(' ');

test('chunks never exceed the size limit and keep their page number', () => {
  const chunks = chunkPage({ page: 42, blocks: [{ type: 'text', text: para(60) }] }, { maxChars: 500, overlap: 80 });
  assert.ok(chunks.length > 1);
  for (const c of chunks) {
    assert.ok(c.text.length <= 500, `chunk too long: ${c.text.length}`);
    assert.equal(c.page, 42);
  }
});

test('consecutive chunks overlap so context is not lost at boundaries', () => {
  const parts = splitText(para(30), { maxChars: 400, overlap: 120 });
  const tail = parts[0].split('. ').slice(-1)[0];
  assert.ok(parts[1].includes(tail.replace(/\.$/, '')));
});

test('a small table stays whole and is typed as a table', () => {
  const md = '| Layer | Test | Frequency |\n| --- | --- | --- |\n| GSB | Grading | 1 per 250 m |\n| WMM | Density | 1 per 500 m |';
  const chunks = chunkPage({ page: 7, blocks: [{ type: 'text', text: 'Intro.' }, { type: 'table', text: md }] });
  const table = chunks.filter((c) => c.type === 'table');
  assert.equal(table.length, 1);
  assert.equal(table[0].text, md);
});

test('a large table is split by rows and every part repeats the header', () => {
  const rows = Array.from({ length: 80 }, (_, i) => `| Row ${i} | value ${i} | 1 per ${i} m |`);
  const md = ['| A | B | C |', '| --- | --- | --- |', ...rows].join('\n');
  const parts = splitTable(md, 600);
  assert.ok(parts.length > 1);
  for (const p of parts) assert.ok(p.startsWith('| A | B | C |\n| --- | --- | --- |'));
  assert.equal(parts.join('\n').split('Row ').length - 1 >= 80, true);
});

test('clause references are extracted for metadata', () => {
  const [c] = chunkPage({ page: 1, blocks: [{ type: 'text', text: 'As per clause 5.2.1 and Table 903.4 the value applies.' }] });
  assert.deepEqual(c.refs.sort(), ['5.2.1', '903.4']);
});
