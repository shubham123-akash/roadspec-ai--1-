import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutPage } from '../src/services/layout.js';

const it = (str, x, y, width = str.length * 5) => ({ str, transform: [1, 0, 0, 1, x, y], width, height: 10 });

test('geometry-based table detection produces a markdown table between paragraphs', () => {
  const items = [
    it('Testing frequency for pavement layers', 50, 760),
    it('Layer', 50, 700), it('Test', 200, 700), it('Frequency', 350, 700),
    it('GSB', 50, 685), it('Grading', 200, 685), it('1 per 250 m', 350, 685),
    it('WMM', 50, 670), it('Density', 200, 670), it('1 per 500 m', 350, 670),
    it('Notes follow below.', 50, 600),
  ];
  const blocks = layoutPage(items);
  assert.deepEqual(blocks.map((b) => b.type), ['text', 'table', 'text']);
  assert.match(blocks[1].text, /\| GSB \| Grading \| 1 per 250 m \|/);
  assert.match(blocks[1].text, /\| --- \| --- \| --- \|/);
});

test('words on the same line merge into a sentence, not into a table', () => {
  const blocks = layoutPage([it('The', 50, 700, 15), it('layer', 68, 700, 25), it('shall', 96, 700, 25), it('be compacted', 124, 700, 60)]);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, 'text');
  assert.equal(blocks[0].text, 'The layer shall be compacted');
});
