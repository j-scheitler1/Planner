import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findItems } from '../client/src/search/findItems.ts';
import { makeTile } from './fixtures.ts';

const cafe = makeTile({ title: 'Café hopping', year: 2027 });
const laterCafe = makeTile({ title: 'Cafe in Rome', year: 2028 });
const museum = makeTile({ title: 'Museum', notes: 'Has a nice café', year: 2028 });
const tiles = [museum, cafe, laterCafe];
const search = (text: string) => findItems(text, tiles, []).map(({ item }) => item.title);

test('search ignores accents and capitals, and puts titles and later years first', () => {
  assert.deepEqual(search('CAFE'), ['Cafe in Rome', 'Café hopping', 'Museum']);
});

test('search needs every word, in any order', () => {
  assert.deepEqual(search('rome cafe'), ['Cafe in Rome']);
  assert.deepEqual(search('rome museum'), []);
});

test('an empty search finds nothing', () => {
  assert.deepEqual(search('  '), []);
});
