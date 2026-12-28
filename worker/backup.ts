import { COLLECTION_NAMES, type PlannerSnapshot } from '../shared/planner.ts';
import type { Database } from './database.ts';
import type { Environment } from './environment.ts';
import { insertRecord, readSnapshot } from './records.ts';

const BACKUPS_TO_KEEP = 30;
const DATABASE_PREFIX = 'database/';

/** Saves everything but the photos, which are backed up as they are uploaded. */
export async function saveBackup(db: Database, backups: R2Bucket, now: Date): Promise<void> {
  const key = `${DATABASE_PREFIX}${now.toISOString().slice(0, 10)}.json`;
  await backups.put(key, JSON.stringify(readSnapshot(db)));

  const { objects } = await backups.list({ prefix: DATABASE_PREFIX });
  const oldKeys = objects
    .map((object) => object.key)
    .sort()
    .slice(0, -BACKUPS_TO_KEEP);
  if (oldKeys.length > 0) await backups.delete(oldKeys);
}

/** Replaces the planner with the backup named in RESTORE_FROM, once for each backup named. */
export async function restoreBackup(
  db: Database,
  { BACKUPS, RESTORE_FROM: key }: Pick<Environment, 'BACKUPS' | 'RESTORE_FROM'>,
): Promise<void> {
  if (!key) return;
  if (db.sql.exec('SELECT 1 FROM restores WHERE backupKey = ?', key).toArray().length > 0) return;
  const backup = await BACKUPS.get(key);
  if (!backup) throw new Error(`There is no backup named ${key}.`);
  const snapshot = await backup.json<PlannerSnapshot>();

  db.transactionSync(() => {
    for (const collection of COLLECTION_NAMES.toReversed()) {
      db.sql.exec(`DELETE FROM ${collection}`);
    }
    db.sql.exec('DELETE FROM years');
    for (const year of snapshot.years) db.sql.exec('INSERT INTO years VALUES (?)', year);
    for (const collection of COLLECTION_NAMES) {
      // Backups made before a collection existed don't have it.
      for (const record of snapshot[collection] ?? []) insertRecord(db, collection, record);
    }
    db.sql.exec('INSERT INTO restores VALUES (?)', key);
  });
}
