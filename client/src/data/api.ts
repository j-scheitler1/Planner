import type {
  Changes,
  CollectionName,
  Collections,
  NewRecord,
  NewsResponse,
  PlannerResponse,
} from '../../../shared/planner.ts';

const REQUEST_TIMEOUT_MS = 20_000;
const PHOTO_TIMEOUT_MS = 90_000;

/** The server answered, but refused or failed the request. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** The server couldn't be reached at all. */
export class ConnectionError extends Error {
  constructor() {
    super('Can’t reach the planner. Check your internet connection.');
  }
}

export const api = {
  signIn: (email: string, password: string) =>
    sendJson<void>('POST', '/api/session', { email, password }),
  signOut: () => send<void>('/api/session', { method: 'DELETE' }),
  loadPlanner: () => send<PlannerResponse>('/api/planner'),
  createRecord: <C extends CollectionName>(collection: C, record: NewRecord<C>) =>
    sendJson<Collections[C]>('POST', `/api/${collection}`, record),
  updateRecord: <C extends CollectionName>(collection: C, id: string, changes: Changes<C>) =>
    sendJson<Collections[C]>('PATCH', `/api/${collection}/${id}`, changes),
  loadNews: () => send<NewsResponse>('/api/news'),
  /** Marks news up to an id as read, or all of it. */
  markNewsRead: (through: number | null) =>
    send<void>('/api/news/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ through }),
      // Often sent while the page is being closed.
      keepalive: true,
    }),
  startYear: (year: number, carriedTileIds: string[]) =>
    sendJson<{ year: number }>('POST', '/api/years', { year, carriedTileIds }),
  uploadPhoto: (photo: Blob) =>
    send<{ id: string }>('/api/photos', { method: 'POST', body: photo }, PHOTO_TIMEOUT_MS),
};

export type PlannerApi = Pick<typeof api, 'loadPlanner' | 'createRecord' | 'updateRecord'>;

export function photoUrl(photoId: string): string {
  return `/api/photos/${photoId}`;
}

function sendJson<T>(method: string, url: string, body: unknown): Promise<T> {
  return send<T>(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function send<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<T> {
  let response: Response;
  let body: string;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
    body = await response.text();
  } catch {
    throw new ConnectionError();
  }
  if (!response.ok) throw new ApiError(response.status, readErrorMessage(body));
  return (body ? JSON.parse(body) : undefined) as T;
}

function readErrorMessage(body: string): string {
  try {
    return (JSON.parse(body) as { message: string }).message;
  } catch {
    // Not every error comes from the planner itself; Cloudflare's own pages are HTML.
    return 'The planner had a problem. Try again in a moment.';
  }
}
