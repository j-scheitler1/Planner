import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listNewsKinds, pickNewsToTell } from '../worker/newsKinds.ts';
import { requireOwnSurprise, wrapSurprise } from '../worker/surprises.ts';
import { makeTile } from './fixtures.ts';

const secret = makeTile({
  title: 'Paris for the birthday',
  notes: 'Hotel is booked',
  month: 6,
  status: 'completed',
  person: 'amelia',
  heartedByJosh: true,
  links: ['https://example.com/paris'],
  photoId: crypto.randomUUID(),
  costCents: 90_000,
  durationMinutes: 600,
  activityTypeId: crypto.randomUUID(),
  surpriseBy: 'josh',
});

test('a surprise shows the other person only who planned it and when', () => {
  assert.equal(wrapSurprise(secret, 'josh'), secret);
  const { id, year, version, monthPosition, statusPosition, activityPosition } = secret;
  assert.deepEqual(wrapSurprise(secret, 'amelia'), {
    ...makeTile({ id, year, version, monthPosition, statusPosition, activityPosition }),
    title: 'Surprise',
    month: 6,
    status: 'in-planning',
    person: 'josh',
    surpriseBy: 'josh',
  });
});

test('only the planner of a surprise can change it', () => {
  assert.doesNotThrow(() => requireOwnSurprise(secret, { surpriseBy: null }, 'josh'));
  assert.throws(() => requireOwnSurprise(secret, { surpriseBy: null }, 'amelia'));
  assert.throws(() => requireOwnSurprise(makeTile(), { surpriseBy: 'josh' }, 'amelia'));
});

test('changes become news, except for reordering', () => {
  const tile = makeTile();
  const kindsOf = (changes: object) => listNewsKinds(tile, { ...tile, ...changes }, 'josh');
  assert.deepEqual(listNewsKinds(undefined, tile, 'josh'), ['added']);
  assert.deepEqual(listNewsKinds(undefined, secret, 'josh'), ['surprised']);
  assert.deepEqual(kindsOf({ monthPosition: 5 }), []);
  assert.deepEqual(kindsOf({ month: 5 }), ['moved']);
  assert.deepEqual(kindsOf({ title: 'New', heartedByJosh: true }), ['hearted', 'edited']);
  assert.deepEqual(kindsOf({ deleted: true }), ['deleted']);
});

test('news about a hidden surprise says only that there is one', () => {
  const kinds = ['surprised', 'edited', 'moved', 'completed'] as const;
  assert.deepEqual(pickNewsToTell(kinds, secret, 'amelia'), ['surprised']);
  assert.deepEqual(pickNewsToTell(['edited'], secret, 'amelia'), []);
  const deleted = { ...secret, deleted: true };
  assert.deepEqual(pickNewsToTell(['surprised', 'deleted'], deleted, 'amelia'), []);
});

test('news leaves out what no longer holds or goes without saying', () => {
  const tile = makeTile();
  assert.deepEqual(pickNewsToTell(['added', 'edited', 'moved'], tile, 'amelia'), ['added']);
  assert.deepEqual(pickNewsToTell(['hearted'], tile, 'amelia'), []);
  const deleted = { ...tile, deleted: true };
  assert.deepEqual(pickNewsToTell(['added', 'deleted'], deleted, 'amelia'), []);
  assert.deepEqual(pickNewsToTell(['deleted'], deleted, 'amelia'), ['deleted']);
});
