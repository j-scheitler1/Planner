import {
  MONTH_NAMES,
  STATUSES,
  type ActivityType,
  type Changes,
  type NewRecord,
  type PageName,
  type Person,
  type Status,
  type Tile,
} from '../../../shared/planner.ts';

/** The pages that show tiles. */
export type BoardName = Exclude<PageName, 'goals'>;

type ColumnValue = string | number | null;

export interface Column {
  key: string;
  title: string;
  /** What a tile's month, status or type becomes in this column. */
  value: ColumnValue;
  tiles: Tile[];
  /** Set for columns that can be renamed and removed. */
  activityType?: ActivityType;
}

const VALUE_FIELDS = {
  months: 'month',
  status: 'status',
  activities: 'activityTypeId',
} as const;

const POSITION_FIELDS = {
  months: 'monthPosition',
  status: 'statusPosition',
  activities: 'activityPosition',
} as const;

const SOMEDAY = 'Someday';
const NO_TYPE = 'No type yet';

export function monthName(month: number | null): string {
  return month === null ? SOMEDAY : MONTH_NAMES[month - 1]!;
}

export function statusName(status: Status): string {
  return STATUSES.find(({ id }) => id === status)!.name;
}

export function typeName(tile: Tile, types: ActivityType[]): string {
  return types.find(({ id }) => id === tile.activityTypeId)?.name ?? NO_TYPE;
}

export function sortByPosition<T extends { id: string; position: number }>(items: T[]): T[] {
  return items.toSorted((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}

/** The columns of a board with their tiles in order. Expects one year's tiles and types. */
export function buildColumns(board: BoardName, tiles: Tile[], types: ActivityType[]): Column[] {
  const columns = emptyColumns(board, types);
  const columnsByValue = new Map(columns.map((column) => [column.value, column]));
  const valueField = VALUE_FIELDS[board];
  const noType: Column = { key: 'no-type', title: NO_TYPE, value: null, tiles: [] };
  for (const tile of tiles) {
    // Only a type can be missing: months and statuses are fixed.
    (columnsByValue.get(tile[valueField]) ?? noType).tiles.push(tile);
  }
  if (noType.tiles.length > 0) columns.push(noType);

  const positionField = POSITION_FIELDS[board];
  for (const column of columns) {
    column.tiles.sort((a, b) => a[positionField] - b[positionField] || a.id.localeCompare(b.id));
  }
  return columns;
}

export function sumCosts(tiles: Tile[]): number {
  return tiles.reduce((sum, { costCents }) => sum + (costCents ?? 0), 0);
}

export function sumDurations(tiles: Tile[]): number {
  return tiles.reduce((sum, { durationMinutes }) => sum + (durationMinutes ?? 0), 0);
}

/** The changes that put a tile at an index of a column, counted without the tile itself. */
export function placeTile(
  board: BoardName,
  tile: Tile,
  column: Column,
  index: number,
): Changes<'tiles'> {
  const positions = column.tiles
    .filter(({ id }) => id !== tile.id)
    .map((other) => other[POSITION_FIELDS[board]]);
  return {
    [VALUE_FIELDS[board]]: column.value,
    [POSITION_FIELDS[board]]: positionAt(positions, index),
  };
}

/** Finds the position that puts something after all the others. */
export function lastPosition(items: { position: number }[]): number {
  return items.reduce((max, { position }) => Math.max(max, position + 1), 0);
}

/** Finds a position between the neighbors at an index of an ordered list. */
export function positionAt(positions: number[], index: number): number {
  const before = positions[index - 1];
  const after = positions[index];
  if (before === undefined && after === undefined) return 0;
  if (before === undefined) return after! - 1;
  if (after === undefined) return before + 1;
  return (before + after) / 2;
}

export function newTile(
  title: string,
  year: number,
  board: BoardName,
  column: Column,
  yearTiles: Tile[],
  creator: Person | null,
): NewRecord<'tiles'> {
  const last = (field: (typeof POSITION_FIELDS)[BoardName]) =>
    yearTiles.reduce((max, tile) => Math.max(max, tile[field]), 0) + 1;
  return {
    id: crypto.randomUUID(),
    year,
    deleted: false,
    title,
    notes: '',
    month: null,
    status: 'ideas',
    activityTypeId: null,
    person: creator,
    heartedByJosh: false,
    heartedByAmelia: false,
    surpriseBy: null,
    links: [],
    photoId: null,
    costCents: null,
    durationMinutes: null,
    monthPosition: last('monthPosition'),
    statusPosition: last('statusPosition'),
    activityPosition: last('activityPosition'),
    [VALUE_FIELDS[board]]: column.value,
  };
}

function emptyColumns(board: BoardName, types: ActivityType[]): Column[] {
  switch (board) {
    case 'months':
      return [null, ...MONTH_NAMES.map((_, index) => index + 1)].map((month) => ({
        key: `month-${month ?? 'someday'}`,
        title: monthName(month),
        value: month,
        tiles: [],
      }));
    case 'status':
      return STATUSES.map(({ id, name }) => ({ key: id, title: name, value: id, tiles: [] }));
    case 'activities':
      return sortByPosition(types).map((type) => ({
        key: type.id,
        title: type.name,
        value: type.id,
        tiles: [],
        activityType: type,
      }));
  }
}
