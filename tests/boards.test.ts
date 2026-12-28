import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildColumns, newTile, placeTile, positionAt } from '../client/src/board/boards.ts';
import { makeTile, makeType } from './fixtures.ts';

const titles = (columns: { title: string }[]) => columns.map(({ title }) => title);

test('the Months board has Someday and then the twelve months', () => {
  const columns = titles(buildColumns('months', [], []));
  assert.equal(columns.length, 13);
  assert.deepEqual([columns[0], columns[1], columns[12]], ['Someday', 'January', 'December']);
});

test('the Status board has the seven statuses in order', () => {
  assert.deepEqual(titles(buildColumns('status', [], [])), [
    'Ideas',
    'Let’s do it',
    'In planning',
    'In progress',
    'Completed',
    'Dropped',
    'Would do again',
  ]);
});

test('tiles without a type, or with a removed one, sit under No type yet', () => {
  const type = makeType();
  const typed = makeTile({ activityTypeId: type.id });
  const untyped = makeTile();
  const orphaned = makeTile({ activityTypeId: crypto.randomUUID() });
  const columns = buildColumns('activities', [typed, untyped, orphaned], [type]);
  assert.deepEqual(titles(columns), ['Outdoors', 'No type yet']);
  assert.deepEqual(columns[0]!.tiles, [typed]);
  assert.equal(columns[1]!.tiles.length, 2);
});

test('the No type yet column is hidden while it is empty', () => {
  assert.deepEqual(titles(buildColumns('activities', [], [makeType()])), ['Outdoors']);
});

test('a new tile takes the value of its column and the starting values elsewhere', () => {
  const march = buildColumns('months', [], [])[3]!;
  const tile = newTile('Hike', 2027, 'months', march, [], 'amelia');
  assert.deepEqual(
    [tile.month, tile.status, tile.activityTypeId, tile.person],
    [3, 'ideas', null, 'amelia'],
  );
});

test('placing a tile sorts it between its new neighbors', () => {
  const first = makeTile({ month: 3, monthPosition: 1 });
  const second = makeTile({ month: 3, monthPosition: 2 });
  const moved = makeTile({ month: null, monthPosition: 9 });
  const march = buildColumns('months', [first, second, moved], [])[3]!;
  const placed = { ...moved, ...placeTile('months', moved, march, 1) };
  const result = buildColumns('months', [first, second, placed], [])[3]!;
  assert.deepEqual(result.tiles, [first, placed, second]);
});

test('positions can always be found at the ends and in an empty column', () => {
  assert.equal(positionAt([], 0), 0);
  assert.ok(positionAt([5], 0) < 5);
  assert.ok(positionAt([5], 1) > 5);
});
