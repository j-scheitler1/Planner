import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import type { PlannerSnapshot } from '../../shared/planner.ts';
import { makeNewTile } from '../fixtures.ts';
import {
  createDataFolder,
  EMAILS,
  PASSWORD,
  removeDataFolder,
  startPlanner,
} from './plannerServer.ts';
import { expect, test } from './test.ts';

async function signIn(
  { request }: PlaywrightWorkerArgs['playwright'],
  baseURL: string,
  email = EMAILS[0],
): Promise<APIRequestContext> {
  const client = await request.newContext({ baseURL });
  const response = await client.post('/api/session', {
    data: { email, password: PASSWORD },
  });
  expect(response.status()).toBe(204);
  return client;
}

async function load(client: APIRequestContext): Promise<PlannerSnapshot> {
  return (await client.get('/api/planner')).json();
}

test('nothing can be seen or changed without signing in', async ({ request }) => {
  const attempts = await Promise.all([
    request.get('/api/planner'),
    request.get('/api/events'),
    request.get('/api/news'),
    request.post('/api/news/read', { data: { through: null } }),
    request.get(`/api/photos/${crypto.randomUUID()}`),
    request.post('/api/photos', { data: 'x' }),
    request.post('/api/tiles', { data: makeNewTile() }),
    request.patch(`/api/tiles/${crypto.randomUUID()}`, { data: { title: 'x' } }),
    request.post('/api/years', { data: { year: 2028, carriedTileIds: [] } }),
    request.get('/api/planner', { headers: { Cookie: 'planner_session=made-up' } }),
  ]);
  expect(attempts.map((response) => response.status())).toEqual(attempts.map(() => 401));
});

test('signing out ends the session', async ({ playwright, server }) => {
  const client = await signIn(playwright, server.url);
  const { cookies } = await client.storageState();
  const Cookie = `planner_session=${cookies[0]!.value}`;
  await client.delete('/api/session');
  const reuse = await client.get('/api/planner', { headers: { Cookie } });
  expect(reuse.status()).toBe(401);
});

test('edits to different fields are both kept, and creating twice is harmless', async ({
  playwright,
  server,
}) => {
  const client = await signIn(playwright, server.url);
  const tile = makeNewTile();
  await client.post('/api/tiles', { data: tile });
  await client.post('/api/tiles', { data: tile });
  await Promise.all([
    client.patch(`/api/tiles/${tile.id}`, { data: { title: 'New title' } }),
    client.patch(`/api/tiles/${tile.id}`, { data: { notes: 'New notes' } }),
  ]);
  const matches = (await load(client)).tiles.filter(({ id }) => id === tile.id);
  expect(matches).toHaveLength(1);
  expect(matches[0]).toMatchObject({ title: 'New title', notes: 'New notes' });
});

test('an activity type can’t be removed while it has tiles', async ({ playwright, server }) => {
  const client = await signIn(playwright, server.url);
  const type = { id: crypto.randomUUID(), year: 2027, deleted: false, name: 'Crafts', position: 9 };
  const tile = makeNewTile({ activityTypeId: type.id });
  await client.post('/api/activityTypes', { data: type });
  await client.post('/api/tiles', { data: tile });
  const remove = async (path: string) =>
    (await client.patch(path, { data: { deleted: true } })).status();
  expect(await remove(`/api/activityTypes/${type.id}`)).toBe(409);
  expect(await remove(`/api/tiles/${tile.id}`)).toBe(200);
  expect(await remove(`/api/activityTypes/${type.id}`)).toBe(200);
});

test('invalid requests are refused', async ({ playwright, server }) => {
  const client = await signIn(playwright, server.url);
  const statusOf = async (path: string, data: unknown) =>
    (await client.post(path, { data })).status();
  expect(await statusOf('/api/tiles', makeNewTile({ year: 1999 }))).toBe(400);
  expect(await statusOf('/api/tiles', makeNewTile({ links: ['javascript:alert(1)'] }))).toBe(400);
  expect(await statusOf('/api/tiles', makeNewTile({ activityTypeId: crypto.randomUUID() }))).toBe(
    400,
  );
  expect(await statusOf('/api/sessions', {})).toBe(404);
  expect(await statusOf('/api/photos', '<script>')).toBe(400);
  expect(await statusOf('/api/years', { year: 2040, carriedTileIds: [] })).toBe(409);
});

test('a daily backup can be restored, and wrong passwords get blocked', async ({ playwright }) => {
  const folder = await createDataFolder();
  let server = await startPlanner(folder);
  try {
    const before = await signIn(playwright, server.url);
    const tile = makeNewTile({ title: 'In the backup' });
    await before.post('/api/tiles', { data: tile });
    expect((await before.get('/cdn-cgi/handler/scheduled')).ok()).toBe(true);
    await before.patch(`/api/tiles/${tile.id}`, { data: { title: 'Changed afterwards' } });
    const { cookies } = await before.storageState();
    await server.stop();

    const backupKey = `database/${new Date().toISOString().slice(0, 10)}.json`;
    server = await startPlanner(folder, { RESTORE_FROM: backupKey });
    const after = await signIn(playwright, server.url);
    const restored = (await load(after)).tiles.find(({ id }) => id === tile.id);
    expect(restored?.title).toBe('In the backup');

    // This start hashed the passwords again, which counts as changing them.
    const visitor = await playwright.request.newContext({ baseURL: server.url });
    const Cookie = `planner_session=${cookies[0]!.value}`;
    const oldSession = await visitor.get('/api/planner', { headers: { Cookie } });
    expect(oldSession.status()).toBe(401);

    const attempt = (password: string) =>
      visitor.post('/api/session', { data: { email: EMAILS[1], password } });
    for (let count = 0; count < 10; count += 1) {
      expect((await attempt('wrong password')).status()).toBe(403);
    }
    expect((await attempt(PASSWORD)).status()).toBe(429);
  } finally {
    await server.stop();
    await removeDataFolder(folder);
  }
});
