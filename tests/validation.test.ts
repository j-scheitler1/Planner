import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatCost,
  formatDuration,
  parseCostCents,
  parseDurationMinutes,
  parseLink,
} from '../client/src/details/fieldText.ts';
import type { NewRecord } from '../shared/planner.ts';
import { findProblem } from '../shared/validation.ts';
import { makeNewTile } from './fixtures.ts';

test('a normal tile is valid', () => {
  const fields: Partial<NewRecord<'tiles'>> = makeNewTile({ links: ['https://example.com'] });
  delete fields.id;
  delete fields.year;
  assert.equal(findProblem('tiles', fields), null);
});

for (const [name, changes] of Object.entries({
  'a blank title': { title: '  ' },
  'a thirteenth month': { month: 13 },
  'an unknown status': { status: 'someday' },
  'a link that runs code': { links: ['javascript:alert(1)'] },
  'a time of zero': { durationMinutes: 0 },
  'an unknown person': { person: 'sam' },
  'a negative cost': { costCents: -1 },
  'a photo path': { photoId: '../secrets' },
  'an unknown field': { version: 5 },
  'an inherited property name': { constructor: 1 },
})) {
  test(`${name} is refused`, () => assert.notEqual(findProblem('tiles', changes), null));
}

test('a goal target must be at least one', () => {
  assert.notEqual(findProblem('goals', { target: 0 }), null);
  assert.equal(findProblem('goals', { target: null }), null);
});

test('costs are read the way people type them', () => {
  assert.equal(parseCostCents('$1,200.50'), 120_050);
  assert.equal(parseCostCents('49.9'), 4_990);
  assert.equal(parseCostCents('19.99'), 1_999);
  for (const text of ['', 'free', '-5', '1,2', '1.234']) assert.equal(parseCostCents(text), null);
});

test('a formatted cost reads back as the same amount', () => {
  for (const cents of [0, 5, 12_000, 123_456_789]) {
    assert.equal(parseCostCents(formatCost(cents)), cents);
  }
});

test('links gain https:// and must be web addresses', () => {
  assert.equal(parseLink('example.com/trail'), 'https://example.com/trail');
  assert.equal(parseLink('http://example.com'), 'http://example.com');
  for (const text of ['hello', 'two words.com', 'javascript:alert(1)', 'ftp://example.com']) {
    assert.equal(parseLink(text), null);
  }
});

test('times are read the way people type them', () => {
  const examples = {
    '45 min': 45,
    '2 hours': 120,
    '2': 120,
    '1.5h': 90,
    '1h30m': 90,
    '3 days': 4_320,
    '1 week': 10_080,
    '2 ho': 120,
  };
  for (const [text, minutes] of Object.entries(examples)) {
    assert.equal(parseDurationMinutes(text), minutes, text);
  }
  for (const text of ['', 'a while', '-2 hours', '2 moons']) {
    assert.equal(parseDurationMinutes(text), null, text);
  }
});

test('a formatted time reads back as the same time', () => {
  for (const minutes of [1, 45, 60, 90, 1_440, 1_441, 4_500, 527_040]) {
    assert.equal(parseDurationMinutes(formatDuration(minutes)), minutes);
  }
});
