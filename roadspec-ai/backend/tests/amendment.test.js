import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAmendments } from '../src/services/amendments.js';

const chunk = (docId, name, ts, distance, text) => ({ id: `${docId}-c`, text, distance, meta: { docId, docName: name, effectiveTs: ts } });
const T = (d) => Date.parse(d);

test('a later retrieved circular supersedes the amended specification clause', () => {
  const spec = chunk('spec', 'Technical Specification', T('2024-01-01'), 0.20, 'GSB testing: 1 per 500 m');
  const circ = chunk('circ', 'Circular 01', T('2025-03-01'), 0.25, 'GSB testing: 1 per 250 m');
  const amendedBy = new Map([['spec', [{ id: 'circ', name: 'Circular 01', effectiveTs: T('2025-03-01') }]]]);

  const out = resolveAmendments([spec, circ], amendedBy);
  assert.equal(out[0].meta.docId, 'circ');          // amendment ranked first
  assert.equal(out[0].superseded, false);
  assert.equal(out[1].superseded, true);
  assert.deepEqual(out[1].supersededBy, ['Circular 01']);
});

test('an amendment that was not retrieved (not relevant) does not supersede anything', () => {
  const spec = chunk('spec', 'Technical Specification', T('2024-01-01'), 0.2, 'text');
  const amendedBy = new Map([['spec', [{ id: 'circ', name: 'Circular 01', effectiveTs: T('2025-03-01') }]]]);
  assert.equal(resolveAmendments([spec], amendedBy)[0].superseded, false);
});

test('an amendment dated BEFORE the original does not supersede it', () => {
  const spec = chunk('spec', 'Spec rev 2', T('2025-06-01'), 0.2, 'new');
  const old = chunk('circ', 'Old circular', T('2024-01-01'), 0.2, 'old');
  const amendedBy = new Map([['spec', [{ id: 'circ', name: 'Old circular', effectiveTs: T('2024-01-01') }]]]);
  assert.equal(resolveAmendments([spec, old], amendedBy).every((c) => !c.superseded), true);
});

test('chains: a later circular supersedes an earlier circular', () => {
  const spec = chunk('spec', 'Spec', T('2024-01-01'), 0.3, 'v1');
  const c1 = chunk('c1', 'Circular 01', T('2025-01-01'), 0.2, 'v2');
  const c2 = chunk('c2', 'Circular 02', T('2025-09-01'), 0.25, 'v3');
  const amendedBy = new Map([
    ['spec', [{ id: 'c1', name: 'Circular 01', effectiveTs: T('2025-01-01') }]],
    ['c1', [{ id: 'c2', name: 'Circular 02', effectiveTs: T('2025-09-01') }]],
  ]);
  const out = resolveAmendments([spec, c1, c2], amendedBy);
  assert.equal(out[0].meta.docId, 'c2');
  assert.deepEqual(out.filter((c) => c.superseded).map((c) => c.meta.docId).sort(), ['c1', 'spec']);
});
