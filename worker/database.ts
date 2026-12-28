import { FIRST_YEAR, STARTING_ACTIVITY_TYPES } from '../shared/planner.ts';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS years (year INTEGER PRIMARY KEY) STRICT;

  CREATE TABLE IF NOT EXISTS activityTypes (
    id TEXT PRIMARY KEY,
    year INTEGER NOT NULL REFERENCES years (year),
    version INTEGER NOT NULL,
    deleted INTEGER NOT NULL,
    name TEXT NOT NULL,
    position REAL NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS tiles (
    id TEXT PRIMARY KEY,
    year INTEGER NOT NULL REFERENCES years (year),
    version INTEGER NOT NULL,
    deleted INTEGER NOT NULL,
    title TEXT NOT NULL,
    notes TEXT NOT NULL,
    month INTEGER,
    status TEXT NOT NULL,
    activityTypeId TEXT REFERENCES activityTypes (id),
    person TEXT,
    heartedByJosh INTEGER NOT NULL DEFAULT 0,
    heartedByAmelia INTEGER NOT NULL DEFAULT 0,
    surpriseBy TEXT,
    links TEXT NOT NULL,
    photoId TEXT,
    costCents INTEGER,
    durationMinutes INTEGER,
    monthPosition REAL NOT NULL,
    statusPosition REAL NOT NULL,
    activityPosition REAL NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS goalColumns (
    id TEXT PRIMARY KEY,
    year INTEGER NOT NULL REFERENCES years (year),
    version INTEGER NOT NULL,
    deleted INTEGER NOT NULL,
    name TEXT NOT NULL,
    position REAL NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS goals (
    id TEXT PRIMARY KEY,
    year INTEGER NOT NULL REFERENCES years (year),
    version INTEGER NOT NULL,
    deleted INTEGER NOT NULL,
    columnId TEXT REFERENCES goalColumns (id),
    title TEXT NOT NULL,
    notes TEXT NOT NULL,
    target INTEGER,
    progress INTEGER NOT NULL,
    done INTEGER NOT NULL,
    position REAL NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS columnPlaces (
    id TEXT PRIMARY KEY,
    year INTEGER NOT NULL REFERENCES years (year),
    version INTEGER NOT NULL,
    deleted INTEGER NOT NULL,
    page TEXT NOT NULL,
    columnKey TEXT NOT NULL,
    x REAL NOT NULL,
    y REAL NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS stickers (
    id TEXT PRIMARY KEY,
    year INTEGER NOT NULL REFERENCES years (year),
    version INTEGER NOT NULL,
    deleted INTEGER NOT NULL,
    page TEXT NOT NULL,
    name TEXT NOT NULL,
    x REAL NOT NULL,
    y REAL NOT NULL
  ) STRICT;

  -- AUTOINCREMENT never reuses an id, so marking news as read can't hit later news.
  CREATE TABLE IF NOT EXISTS news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reader TEXT NOT NULL,
    collection TEXT NOT NULL,
    recordId TEXT NOT NULL,
    kind TEXT NOT NULL,
    UNIQUE (reader, recordId, kind)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS changeCounter (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    value INTEGER NOT NULL
  ) STRICT;
  INSERT OR IGNORE INTO changeCounter VALUES (1, 0);

  CREATE TABLE IF NOT EXISTS sessions (
    tokenHash TEXT PRIMARY KEY,
    accountHash TEXT NOT NULL,
    expiresAt INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS loginFailures (
    address TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    windowEndsAt INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS restores (backupKey TEXT PRIMARY KEY) STRICT;
`;

const FIELDS_ADDED_LATER = [
  { table: 'tiles', name: 'person', type: 'TEXT' },
  { table: 'tiles', name: 'durationMinutes', type: 'INTEGER' },
  { table: 'tiles', name: 'heartedByJosh', type: 'INTEGER NOT NULL DEFAULT 0' },
  { table: 'tiles', name: 'heartedByAmelia', type: 'INTEGER NOT NULL DEFAULT 0' },
  { table: 'tiles', name: 'surpriseBy', type: 'TEXT' },
  { table: 'goals', name: 'columnId', type: 'TEXT REFERENCES goalColumns (id)' },
];

export type Database = DurableObjectStorage;

/** Creates whatever is missing, so it is safe to run every time the object starts. */
export function prepareDatabase(db: Database): void {
  db.transactionSync(() => {
    db.sql.exec(SCHEMA);
    addNewFields(db);
    const isEmpty = db.sql.exec('SELECT 1 FROM years LIMIT 1').toArray().length === 0;
    if (isEmpty) seedFirstYear(db);
  });
}

export function nextVersion(db: Database): number {
  return db.sql
    .exec<{ value: number }>('UPDATE changeCounter SET value = value + 1 RETURNING value')
    .one().value;
}

/** Upgrades planners that were created before these fields existed. */
function addNewFields(db: Database): void {
  for (const { table, name, type } of FIELDS_ADDED_LATER) {
    const rows = db.sql.exec<{ name: string }>(`PRAGMA table_info(${table})`).toArray();
    if (rows.some((row) => row.name === name)) continue;
    db.sql.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
  }
}

function seedFirstYear(db: Database): void {
  db.sql.exec('INSERT INTO years VALUES (?)', FIRST_YEAR);
  STARTING_ACTIVITY_TYPES.forEach((name, position) =>
    db.sql.exec(
      `INSERT INTO activityTypes (id, year, version, deleted, name, position)
       VALUES (?, ?, ?, 0, ?, ?)`,
      crypto.randomUUID(),
      FIRST_YEAR,
      nextVersion(db),
      name,
      position,
    ),
  );
}
