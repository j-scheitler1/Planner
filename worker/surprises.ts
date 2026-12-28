import {
  isHiddenFrom,
  type Person,
  type PlannerEvent,
  type PlannerRecord,
  type PlannerSnapshot,
  type Tile,
} from '../shared/planner.ts';
import { RequestError } from './requestError.ts';

/** What the other person gets to see. The month and place stay, so they can look forward to it. */
const WRAPPING = {
  title: 'Surprise',
  notes: '',
  status: 'in-planning',
  activityTypeId: null,
  heartedByJosh: false,
  heartedByAmelia: false,
  links: [],
  photoId: null,
  costCents: null,
  durationMinutes: null,
} satisfies Partial<Tile>;

/** Removes what is secret here, on the server, so that it never reaches the other's browser. */
export function wrapSurprise<R extends PlannerRecord>(record: R, viewer: Person): R {
  if (!('surpriseBy' in record) || !isHiddenFrom(record, viewer)) return record;
  return { ...record, ...WRAPPING, person: record.surpriseBy };
}

export function wrapSnapshot(snapshot: PlannerSnapshot, viewer: Person): PlannerSnapshot {
  return { ...snapshot, tiles: snapshot.tiles.map((tile) => wrapSurprise(tile, viewer)) };
}

export function wrapEvent(event: PlannerEvent, viewer: Person): PlannerEvent {
  return event.type === 'record' ? { ...event, record: wrapSurprise(event.record, viewer) } : event;
}

/** Only the person planning a surprise can change it, and nobody can plan one as the other. */
export function requireOwnSurprise(
  existing: PlannerRecord | undefined,
  { surpriseBy }: { surpriseBy?: unknown },
  author: Person,
): void {
  if (existing && 'surpriseBy' in existing && isHiddenFrom(existing, author)) {
    throw new RequestError(403, 'That tile is a surprise for you.');
  }
  if (surpriseBy && surpriseBy !== author) {
    throw new RequestError(403, 'You can only plan surprises of your own.');
  }
}
