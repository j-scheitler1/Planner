import type { ActivityType, NewRecord, Tile } from '../shared/planner.ts';

export function makeNewTile(changes: Partial<Tile> = {}): NewRecord<'tiles'> {
  return {
    id: crypto.randomUUID(),
    year: 2027,
    deleted: false,
    title: 'Weekend hike',
    notes: '',
    month: null,
    status: 'ideas',
    activityTypeId: null,
    person: null,
    heartedByJosh: false,
    heartedByAmelia: false,
    surpriseBy: null,
    links: [],
    photoId: null,
    costCents: null,
    durationMinutes: null,
    monthPosition: 0,
    statusPosition: 0,
    activityPosition: 0,
    ...changes,
  };
}

export function makeTile(changes: Partial<Tile> = {}): Tile {
  return { version: 1, ...makeNewTile(changes) };
}

export function makeType(changes: Partial<ActivityType> = {}): ActivityType {
  return {
    id: crypto.randomUUID(),
    year: 2027,
    version: 1,
    deleted: false,
    name: 'Outdoors',
    position: 0,
    ...changes,
  };
}
