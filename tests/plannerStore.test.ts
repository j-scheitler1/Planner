import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { ApiError, ConnectionError, type PlannerApi } from '../client/src/data/api.ts';
import { PlannerStore } from '../client/src/data/plannerStore.ts';
import type { Tile } from '../shared/planner.ts';
import { makeNewTile, makeTile } from './fixtures.ts';

mock.timers.enable({ apis: ['setTimeout', 'Date'] });

const hike = makeTile({ title: 'Hike' });

/** Stands in for the server: accepts everything, unless told to fail. */
class FakeApi {
  tiles = new Map<string, Tile>([[hike.id, hike]]);
  version = 1;
  requests: object[] = [];
  failure: Error | null = null;

  loadPlanner = async () => {
    if (this.failure) throw this.failure;
    return {
      years: [2027],
      tiles: [...this.tiles.values()],
      activityTypes: [],
      goalColumns: [],
      goals: [],
      columnPlaces: [],
      stickers: [],
      me: 'josh',
    };
  };

  createRecord = async (_collection: string, record: object) => this.#save(record as Tile);

  updateRecord = async (_collection: string, id: string, changes: object) => {
    this.requests.push(changes);
    return this.#save({ ...this.tiles.get(id)!, ...changes });
  };

  #save(record: Tile): Tile {
    if (this.failure) throw this.failure;
    const saved = { ...record, version: ++this.version };
    this.tiles.set(saved.id, saved);
    return saved;
  }
}

class FakeStorage {
  items = new Map<string, string>();
  getItem = (key: string) => this.items.get(key) ?? null;
  setItem = (key: string, value: string) => void this.items.set(key, value);
}

let api: FakeApi;
let storage: FakeStorage;
let store: PlannerStore;

function createStore(): PlannerStore {
  return new PlannerStore(api as unknown as PlannerApi, storage as unknown as Storage);
}

async function pass(milliseconds: number): Promise<void> {
  mock.timers.tick(milliseconds);
  await new Promise((resolve) => setImmediate(resolve));
}

const shownTile = () => store.getView().tiles.find(({ id }) => id === hike.id);

beforeEach(async () => {
  api = new FakeApi();
  storage = new FakeStorage();
  store = createStore();
  await store.refresh();
});

test('a change shows at once and is then saved', async () => {
  store.update('tiles', hike.id, { month: 3 });
  assert.equal(shownTile()!.month, 3);
  assert.equal(store.getView().saveState, 'saving');
  await pass(500);
  assert.equal(api.tiles.get(hike.id)!.month, 3);
  assert.equal(store.getView().saveState, 'saved');
});

test('typing is sent as one request with only the changed fields', async () => {
  for (const title of ['H', 'Hi', 'Hik']) {
    store.update('tiles', hike.id, { title }, { isTyping: true });
  }
  await pass(500);
  assert.deepEqual(api.requests, [{ title: 'Hik' }]);
});

test('the other person’s edit to a different field is kept alongside an unsaved one', () => {
  store.update('tiles', hike.id, { title: 'Mine' });
  store.handleEvent({
    type: 'record',
    collection: 'tiles',
    record: { ...hike, notes: 'Theirs', version: 9 },
  });
  assert.equal(shownTile()!.title, 'Mine');
  assert.equal(shownTile()!.notes, 'Theirs');
});

test('an event that arrives late doesn’t replace newer data', () => {
  const event = (title: string, version: number) =>
    store.handleEvent({
      type: 'record',
      collection: 'tiles',
      record: { ...hike, title, version },
    });
  event('Newer', 9);
  event('Older', 8);
  assert.equal(shownTile()!.title, 'Newer');
});

test('changes made offline are kept, reported and sent once the connection is back', async () => {
  api.failure = new ConnectionError();
  store.update('tiles', hike.id, { title: 'Typed offline' });
  await pass(500);
  assert.equal(store.getView().saveState, 'retrying');
  assert.equal(shownTile()!.title, 'Typed offline');
  api.failure = null;
  await pass(3_000);
  assert.equal(store.getView().saveState, 'saved');
  assert.equal(api.tiles.get(hike.id)!.title, 'Typed offline');
});

test('unsaved changes survive a reload', async () => {
  api.failure = new ConnectionError();
  store.update('tiles', hike.id, { title: 'Before reload' });
  api.failure = null;
  store = createStore();
  await store.refresh();
  assert.equal(shownTile()!.title, 'Before reload');
  await pass(500);
  assert.equal(api.tiles.get(hike.id)!.title, 'Before reload');
});

test('changes wait when the session has ended and are sent after signing in', async () => {
  api.failure = new ApiError(401, 'Please sign in.');
  store.update('tiles', hike.id, { month: 5 });
  await pass(500);
  assert.equal(store.getView().isSignedOut, true);
  api.failure = null;
  await store.refresh();
  await pass(500);
  assert.equal(api.tiles.get(hike.id)!.month, 5);
});

test('a refused change is explained, stays visible and doesn’t block later ones', async () => {
  api.failure = new ApiError(400, 'No.');
  store.update('tiles', hike.id, { title: 'Refused' });
  await pass(500);
  assert.equal(store.getView().refusal, 'No.');
  assert.equal(shownTile()!.title, 'Refused');
  api.failure = null;
  store.update('tiles', hike.id, { month: 7 });
  await pass(500);
  assert.equal(api.tiles.get(hike.id)!.month, 7);
  store.discardRefused();
  assert.equal(shownTile()!.title, 'Hike');
});

test('undo and redo restore only the fields that were changed', () => {
  store.update('tiles', hike.id, { month: 3 });
  store.handleEvent({
    type: 'record',
    collection: 'tiles',
    record: { ...hike, notes: 'Theirs', version: 9 },
  });
  store.undo();
  assert.deepEqual([shownTile()!.month, shownTile()!.notes], [null, 'Theirs']);
  store.redo();
  assert.equal(shownTile()!.month, 3);
});

test('adding and deleting can both be undone', () => {
  const tile = makeNewTile();
  const isShown = () => store.getView().tiles.some(({ id }) => id === tile.id);
  store.create('tiles', tile);
  store.undo();
  assert.equal(isShown(), false);
  store.redo();
  store.update('tiles', tile.id, { deleted: true });
  assert.equal(isShown(), false);
  store.undo();
  assert.equal(isShown(), true);
});

test('a burst of typing undoes in one step, and a pause starts a new one', () => {
  const type = (title: string) => store.update('tiles', hike.id, { title }, { isTyping: true });
  type('Hike u');
  type('Hike up');
  mock.timers.tick(2_000);
  type('Hike up high');
  store.undo();
  assert.equal(shownTile()!.title, 'Hike up');
  store.undo();
  assert.equal(shownTile()!.title, 'Hike');
});
