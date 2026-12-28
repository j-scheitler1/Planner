import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import {
  COLLECTION_NAMES,
  type CollectionName,
  type PlannerEvent,
  type PlannerResponse,
} from '../shared/planner.ts';
import { isUuid } from '../shared/validation.ts';
import type { Database } from './database.ts';
import type { Environment } from './environment.ts';
import { readPhoto, savePhoto } from './photos.ts';
import { createRecord, readSnapshot, updateRecord } from './records.ts';
import { RequestError } from './requestError.ts';
import { endSession, findSession, SESSION_LENGTH_MS, signIn, type Session } from './sessions.ts';
import { startNextYear } from './years.ts';

const SESSION_COOKIE = 'planner_session';
const MAX_BODY_BYTES = 10 * 1024 * 1024;

interface ApiOptions {
  db: Database;
  env: Environment;
  openChangeFeed(sessionHash: string): Response;
  closeChangeFeeds(sessionHash: string): void;
  publish(event: PlannerEvent): void;
}

export function createApi({ db, env, openChangeFeed, closeChangeFeeds, publish }: ApiOptions) {
  const api = new Hono<{ Variables: { session: Session } }>().basePath('/api');

  api.use(
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: () => {
        throw new RequestError(413, 'That is too large to save.');
      },
    }),
  );

  api.post('/session', async (context) => {
    const { email, password } = await readJson(context);
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new RequestError(400, 'Enter your email and password.');
    }
    const address = context.req.header('CF-Connecting-IP') ?? 'local';
    const token = await signIn(db, env, { email, password, address }, Date.now());
    setCookie(context, SESSION_COOKIE, token, {
      path: '/',
      httpOnly: true,
      // Strict also stops other sites from making changes in a signed-in person's name.
      sameSite: 'Strict',
      secure: new URL(context.req.url).protocol === 'https:',
      maxAge: SESSION_LENGTH_MS / 1000,
    });
    return context.body(null, 204);
  });

  // Everything registered from here on needs one of the approved accounts.
  api.use(async (context, next) => {
    const token = getCookie(context, SESSION_COOKIE);
    const session = token && findSession(db, env, token, Date.now());
    if (!session) throw new RequestError(401, 'Please sign in.');
    context.set('session', session);
    await next();
  });

  api.delete('/session', (context) => {
    endSession(db, context.var.session.hash);
    closeChangeFeeds(context.var.session.hash);
    deleteCookie(context, SESSION_COOKIE, { path: '/' });
    return context.body(null, 204);
  });

  api.get('/planner', (context) => {
    const planner: PlannerResponse = { ...readSnapshot(db), me: context.var.session.person };
    return context.json(planner, 200, { 'Cache-Control': 'no-store' });
  });

  api.get('/events', (context) => {
    if (context.req.header('Upgrade') !== 'websocket') {
      throw new RequestError(426, 'This address only accepts WebSocket connections.');
    }
    return openChangeFeed(context.var.session.hash);
  });

  api.post('/years', async (context) => {
    const { year, carriedTileIds } = await readJson(context);
    const newYear = startNextYear(db, year, carriedTileIds);
    publish({ type: 'yearStarted' });
    return context.json({ year: newYear }, 201);
  });

  api.post('/photos', async (context) =>
    context.json({ id: await savePhoto(env, await context.req.arrayBuffer()) }, 201),
  );

  api.get('/photos/:id', (context) => {
    const id = context.req.param('id');
    if (!isUuid(id)) throw new RequestError(404, 'No such photo.');
    return readPhoto(env, id);
  });

  api.post('/:collection', async (context) => {
    const collection = requireCollection(context.req.param('collection'));
    const record = createRecord(db, collection, await readJson(context));
    publish({ type: 'record', collection, record });
    return context.json(record, 201);
  });

  api.patch('/:collection/:id', async (context) => {
    const collection = requireCollection(context.req.param('collection'));
    const changes = await readJson(context);
    const record = updateRecord(db, collection, context.req.param('id'), changes);
    publish({ type: 'record', collection, record });
    return context.json(record);
  });

  api.notFound((context) => context.json({ message: 'Not found.' }, 404));

  api.onError((error) => {
    if (error instanceof RequestError) {
      return Response.json({ message: error.message }, { status: error.status });
    }
    console.error(error);
    return Response.json({ message: 'Something went wrong on the server.' }, { status: 500 });
  });

  return api;
}

function requireCollection(name: string): CollectionName {
  const collection = COLLECTION_NAMES.find((known) => known === name);
  if (!collection) throw new RequestError(404, 'Not found.');
  return collection;
}

async function readJson(context: Context): Promise<Record<string, unknown>> {
  const body: unknown = await context.req.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new RequestError(400, 'The request must be a JSON object.');
  }
  return body as Record<string, unknown>;
}
