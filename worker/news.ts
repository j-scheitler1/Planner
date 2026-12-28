import {
  otherPerson,
  type NewsCollection,
  type NewsItem,
  type NewsKind,
  type NewsResponse,
  type Person,
  type PlannerRecord,
} from '../shared/planner.ts';
import type { Database } from './database.ts';
import { listNewsKinds, pickNewsToTell } from './newsKinds.ts';
import { findRecord } from './records.ts';
import { wrapSurprise } from './surprises.ts';

interface NewsRow extends Record<string, SqlStorageValue> {
  id: number;
  collection: NewsCollection;
  recordId: string;
  kind: NewsKind;
}

/** A saved change, with the record as it was before, if it existed. */
interface SavedChange {
  collection: NewsCollection;
  before: PlannerRecord | undefined;
  after: PlannerRecord;
  author: Person;
}

/** Keeps what changed for the other person until they have seen it. */
export function addNews(db: Database, { collection, before, after, author }: SavedChange): void {
  const reader = otherPerson(author);
  if (before?.deleted && !after.deleted) {
    db.sql.exec(`DELETE FROM news WHERE recordId = ? AND kind = 'deleted'`, after.id);
  }
  for (const kind of listNewsKinds(before, after, author)) {
    // Replacing keeps one row however often something changes, such as while typing.
    db.sql.exec(
      'INSERT OR REPLACE INTO news (reader, collection, recordId, kind) VALUES (?, ?, ?, ?)',
      reader,
      collection,
      after.id,
      kind,
    );
  }
}

export function readNews(db: Database, reader: Person): NewsResponse {
  const rows = db.sql
    .exec<NewsRow>(
      'SELECT id, collection, recordId, kind FROM news WHERE reader = ? ORDER BY id',
      reader,
    )
    .toArray();
  const items = [...Map.groupBy(rows, ({ recordId }) => recordId).values()].flatMap((group) =>
    describeRecordNews(db, group, reader),
  );
  return { items, through: rows.at(-1)?.id ?? 0 };
}

/** Forgets the news up to an id, or all of it when the reader watched it happen. */
export function markNewsRead(db: Database, reader: Person, through: number | null): void {
  db.sql.exec(
    'DELETE FROM news WHERE reader = ? AND id <= ?',
    reader,
    through ?? Number.MAX_SAFE_INTEGER,
  );
}

function describeRecordNews(db: Database, rows: NewsRow[], reader: Person): NewsItem[] {
  const { collection, recordId } = rows[0]!;
  const record = findRecord(db, collection, recordId);
  // Restoring a backup can remove records that there was news about.
  if (!record) return [];
  const kinds = pickNewsToTell(
    rows.map(({ kind }) => kind),
    record,
    reader,
  );
  const shown = wrapSurprise(record, reader);
  const title = 'title' in shown ? shown.title : null;
  return kinds.map((kind) => ({ kind, collection, id: recordId, year: record.year, title }));
}
