import type {
  Changes,
  CollectionName,
  Collections,
  NewRecord,
  PlannerSnapshot,
} from '../shared/planner.ts';
import { editableFields, findProblem, isUuid } from '../shared/validation.ts';
import { nextVersion, type Database } from './database.ts';
import { RequestError } from './requestError.ts';

const BOOLEAN_FIELDS = ['deleted', 'done', 'heartedByJosh', 'heartedByAmelia'];
/** Lets a screen that was opened before these fields existed keep adding tiles. */
const LATER_TILE_FIELDS = { heartedByJosh: false, heartedByAmelia: false, surpriseBy: null };
const JSON_FIELDS = ['links'];
/** Fields that point to another record, and the collection it is in. */
const REFERENCE_FIELDS = { activityTypeId: 'activityTypes', columnId: 'goalColumns' } as const;

type Row = Record<string, unknown>;

export function readSnapshot(db: Database): PlannerSnapshot {
  return {
    years: db.sql
      .exec<{ year: number }>('SELECT year FROM years ORDER BY year')
      .toArray()
      .map((row) => row.year),
    tiles: readAll(db, 'tiles'),
    activityTypes: readAll(db, 'activityTypes'),
    goalColumns: readAll(db, 'goalColumns'),
    goals: readAll(db, 'goals'),
    columnPlaces: readAll(db, 'columnPlaces'),
    stickers: readAll(db, 'stickers'),
  };
}

export function findRecord<C extends CollectionName>(
  db: Database,
  collection: C,
  id: string,
): Collections[C] | undefined {
  const [row] = db.sql.exec(`SELECT * FROM ${collection} WHERE id = ?`, id).toArray();
  return row && fromRow<C>(row);
}

/** Saves a new record. Repeating a request whose reply was lost returns the saved record. */
export function createRecord<C extends CollectionName>(
  db: Database,
  collection: C,
  input: Row,
): Collections[C] {
  const { id, year, ...fields } =
    collection === 'tiles' ? { ...LATER_TILE_FIELDS, ...input } : input;
  if (!isUuid(id)) throw new RequestError(400, 'A new item needs a valid id.');
  const missing = editableFields(collection).filter((field) => !Object.hasOwn(fields, field));
  if (missing.length > 0) throw new RequestError(400, `Missing: ${missing.join(', ')}`);
  requireValid(collection, fields);

  return db.transactionSync(() => {
    const existing = findRecord(db, collection, id);
    if (existing) return existing;
    if (!Number.isInteger(year) || !yearExists(db, year as number)) {
      throw new RequestError(400, 'That year has no board.');
    }
    requireReferencesInYear(db, fields, year as number);
    return insertRecord(db, collection, { id, year, ...fields } as unknown as NewRecord<C>);
  });
}

/** Writes only the given fields, so edits to different fields of one record are both kept. */
export function updateRecord<C extends CollectionName>(
  db: Database,
  collection: C,
  id: string,
  changes: Changes<C>,
): Collections[C] {
  requireValid(collection, changes);
  const fields = Object.keys(changes);
  if (fields.length === 0) throw new RequestError(400, 'There is nothing to change.');

  return db.transactionSync(() => {
    const existing = findRecord(db, collection, id);
    if (!existing) throw new RequestError(404, 'That item doesn’t exist.');
    requireReferencesInYear(db, changes, existing.year);
    if (collection === 'activityTypes' && fields.includes('deleted')) {
      requireRemovable(db, id, changes);
    }
    // Field names are safe to place in SQL: requireValid only lets known ones through.
    const assignments = [...fields, 'version'].map((field) => `${field} = ?`).join(', ');
    db.sql.exec(
      `UPDATE ${collection} SET ${assignments} WHERE id = ?`,
      ...Object.values(changes).map(toColumn),
      nextVersion(db),
      id,
    );
    return findRecord(db, collection, id)!;
  });
}

/** Inserts an already validated record. Call it inside a transaction. */
export function insertRecord<C extends CollectionName>(
  db: Database,
  collection: C,
  record: NewRecord<C>,
): Collections[C] {
  const row = { ...record, version: nextVersion(db) };
  const fields = Object.keys(row);
  const placeholders = fields.map(() => '?').join(', ');
  db.sql.exec(
    `INSERT INTO ${collection} (${fields.join(', ')}) VALUES (${placeholders})`,
    ...Object.values(row).map(toColumn),
  );
  return row as unknown as Collections[C];
}

export function yearExists(db: Database, year: number): boolean {
  return db.sql.exec('SELECT 1 FROM years WHERE year = ?', year).toArray().length > 0;
}

function readAll<C extends CollectionName>(db: Database, collection: C): Collections[C][] {
  return db.sql
    .exec(`SELECT * FROM ${collection}`)
    .toArray()
    .map((row) => fromRow<C>(row));
}

function requireValid(collection: CollectionName, fields: object): void {
  const problem = findProblem(collection, fields);
  if (problem) throw new RequestError(400, problem);
}

function requireReferencesInYear(db: Database, fields: object, year: number): void {
  for (const [field, collection] of Object.entries(REFERENCE_FIELDS)) {
    const id = (fields as Row)[field];
    if (typeof id === 'string' && findRecord(db, collection, id)?.year !== year) {
      throw new RequestError(400, 'That column doesn’t belong to this year.');
    }
  }
}

/** Also checked here because the other person may have just added a tile to the type. */
function requireRemovable(db: Database, typeId: string, { deleted }: { deleted?: boolean }): void {
  if (!deleted) return;
  const query = 'SELECT 1 FROM tiles WHERE activityTypeId = ? AND deleted = 0 LIMIT 1';
  if (db.sql.exec(query, typeId).toArray().length > 0) {
    throw new RequestError(409, 'That activity type still has tiles.');
  }
}

function toColumn(value: unknown): SqlStorageValue {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (Array.isArray(value)) return JSON.stringify(value);
  return value as SqlStorageValue;
}

function fromRow<C extends CollectionName>(row: Row): Collections[C] {
  const entries = Object.entries(row).map(([field, value]) => {
    if (BOOLEAN_FIELDS.includes(field)) return [field, value === 1];
    if (JSON_FIELDS.includes(field)) return [field, JSON.parse(value as string)];
    return [field, value];
  });
  return Object.fromEntries(entries) as Collections[C];
}
