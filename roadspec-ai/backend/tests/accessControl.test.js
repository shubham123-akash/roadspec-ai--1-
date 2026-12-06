import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChromaFilter, canAccessDocument, allowedPackageIds } from '../src/services/accessControl.js';

const engineerA = { role: 'engineer', packages: ['pkgA'] };
const engineerAB = { role: 'engineer', packages: ['pkgA', 'pkgB'] };
const noPackages = { role: 'engineer', packages: [] };
const admin = { role: 'admin', packages: [] };

test('engineer filter always restricts to their own packages and active documents', () => {
  assert.deepEqual(buildChromaFilter(engineerA), { $and: [{ isActive: true }, { packageId: 'pkgA' }] });
  assert.deepEqual(buildChromaFilter(engineerAB), { $and: [{ isActive: true }, { packageId: { $in: ['pkgA', 'pkgB'] } }] });
});

test('a user with no packages gets no filter, so nothing is searched at all', () => {
  assert.equal(buildChromaFilter(noPackages), null);
  assert.equal(buildChromaFilter(undefined), null);
});

test('extra clauses are combined with, never instead of, the access clause', () => {
  const f = buildChromaFilter(engineerA, [{ docId: 'd1' }]);
  assert.deepEqual(f.$and.map((c) => Object.keys(c)[0]).sort(), ['docId', 'isActive', 'packageId']);
});

test('admin is not package-restricted but still only sees active documents', () => {
  assert.equal(allowedPackageIds(admin), null);
  assert.deepEqual(buildChromaFilter(admin), { isActive: true });
});

test('document access follows package membership (restricted meeting minutes)', () => {
  const minutes = { packageId: 'pkgB' };
  assert.equal(canAccessDocument(engineerA, minutes), false);
  assert.equal(canAccessDocument(engineerAB, minutes), true);
  assert.equal(canAccessDocument(admin, minutes), true);
});
