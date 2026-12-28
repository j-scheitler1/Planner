import { isUnfinished } from '../shared/planner.ts';
import type { Database } from './database.ts';
import { insertRecord, readSnapshot } from './records.ts';
import { RequestError } from './requestError.ts';

/**
 * Starts the year after the latest one. It copies the latest year's activity types and the
 * chosen unfinished tiles, leaving the earlier year exactly as it was.
 */
export function startNextYear(db: Database, year: unknown, carriedTileIds: unknown): number {
  if (!Array.isArray(carriedTileIds)) {
    throw new RequestError(400, 'The tiles to carry over must be a list.');
  }
  return db.transactionSync(() => {
    const planner = readSnapshot(db);
    const previousYear = planner.years.at(-1)!;
    const newYear = previousYear + 1;
    if (year !== newYear) {
      throw new RequestError(409, `The next year to start is ${newYear}.`);
    }
    db.sql.exec('INSERT INTO years VALUES (?)', newYear);

    const newTypeIds = new Map<string, string>();
    for (const type of planner.activityTypes) {
      if (type.year !== previousYear || type.deleted) continue;
      const id = crypto.randomUUID();
      newTypeIds.set(type.id, id);
      insertRecord(db, 'activityTypes', { ...type, id, year: newYear });
    }

    const tilesById = new Map(planner.tiles.map((tile) => [tile.id, tile]));
    for (const tileId of new Set(carriedTileIds)) {
      const tile = tilesById.get(tileId);
      if (!tile || tile.year !== previousYear || tile.deleted || !isUnfinished(tile)) {
        throw new RequestError(409, 'A chosen tile has changed since. Check the list and retry.');
      }
      insertRecord(db, 'tiles', {
        ...tile,
        id: crypto.randomUUID(),
        year: newYear,
        activityTypeId: newTypeIds.get(tile.activityTypeId ?? '') ?? null,
      });
    }
    return newYear;
  });
}
