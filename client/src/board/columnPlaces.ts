import type { ColumnPlace, PageName } from '../../../shared/planner.ts';
import type { Point } from '../canvas/viewport.ts';
import type { PlannerStore } from '../data/plannerStore.ts';

const USUAL_SPOT: Point = { x: 0, y: 0 };

export interface ColumnPlaces {
  shiftOf(columnKey: string): Point;
  move(columnKey: string, shift: Point): void;
  /** Null when every column is in its usual spot. */
  lineUp: (() => void) | null;
}

/** Where the columns of one page of one year have been dragged to. */
export function createColumnPlaces(
  store: PlannerStore,
  allPlaces: ColumnPlace[],
  year: number,
  page: PageName,
): ColumnPlaces {
  const places = new Map<string, ColumnPlace>();
  for (const place of allPlaces) {
    if (place.year !== year || place.page !== page) continue;
    // Two people moving a column for the first time at once makes two records. The latest wins.
    const other = places.get(place.columnKey);
    if (!other || other.version < place.version) places.set(place.columnKey, place);
  }

  const move = (columnKey: string, { x, y }: Point) => {
    const place = places.get(columnKey);
    if (place) {
      store.update('columnPlaces', place.id, { x, y });
      return;
    }
    const id = crypto.randomUUID();
    store.create('columnPlaces', { id, year, deleted: false, page, columnKey, x, y });
  };

  const movedKeys = [...places.values()]
    .filter(({ x, y }) => x !== 0 || y !== 0)
    .map(({ columnKey }) => columnKey);
  const lineUp = () => movedKeys.forEach((key) => move(key, USUAL_SPOT));

  return {
    shiftOf: (columnKey) => places.get(columnKey) ?? USUAL_SPOT,
    move,
    lineUp: movedKeys.length > 0 ? lineUp : null,
  };
}
