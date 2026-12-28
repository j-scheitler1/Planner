import type { Changes, CollectionName, NewRecord, PlannerRecord } from '../../../shared/planner.ts';

/** A change made here that the server hasn't confirmed yet. */
export type PendingChange =
  | { kind: 'create'; collection: CollectionName; record: NewRecord<CollectionName> }
  | { kind: 'update'; collection: CollectionName; id: string; changes: Changes<CollectionName> };

export type RecordMap = ReadonlyMap<string, PlannerRecord>;
export type RecordMaps = Record<CollectionName, RecordMap>;

/** Adds a change to the end, merging it into the last one when both update the same record. */
export function enqueue(
  pending: readonly PendingChange[],
  change: PendingChange,
  isLastInFlight: boolean,
): PendingChange[] {
  const last = pending.at(-1);
  const canMerge =
    !isLastInFlight &&
    last?.kind === 'update' &&
    change.kind === 'update' &&
    last.collection === change.collection &&
    last.id === change.id;
  if (!canMerge) return [...pending, change];
  return [
    ...pending.slice(0, -1),
    { ...last, changes: { ...last.changes, ...change.changes } } as PendingChange,
  ];
}

/** Shows unconfirmed changes on top of what the server last sent. */
export function applyPending(saved: RecordMaps, pending: readonly PendingChange[]): RecordMaps {
  const result = { ...saved };
  const copied = new Set<CollectionName>();
  for (const change of pending) {
    const { collection } = change;
    if (!copied.has(collection)) {
      result[collection] = new Map(result[collection]);
      copied.add(collection);
    }
    const records = result[collection] as Map<string, PlannerRecord>;
    if (change.kind === 'create') {
      const { id } = change.record;
      if (!records.has(id)) records.set(id, { ...change.record, version: 0 } as PlannerRecord);
    } else {
      const record = records.get(change.id);
      if (record) records.set(change.id, { ...record, ...change.changes } as PlannerRecord);
    }
  }
  return result;
}
