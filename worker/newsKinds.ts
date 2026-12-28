import {
  HEART_FIELDS,
  isHiddenFrom,
  otherPerson,
  type NewsKind,
  type Person,
  type PlannerRecord,
} from '../shared/planner.ts';

const PLACE_FIELDS = ['month', 'status', 'activityTypeId', 'columnId'];
const DETAIL_FIELDS = [
  'title',
  'notes',
  'person',
  'links',
  'photoId',
  'costCents',
  'durationMinutes',
  'target',
];

/** What a change means to the other person. Leaves out small things, such as reordering. */
export function listNewsKinds(
  before: PlannerRecord | undefined,
  after: PlannerRecord,
  author: Person,
): NewsKind[] {
  if (after.deleted) return before?.deleted === false ? ['deleted'] : [];
  if (!before) return [isSurprise(after) ? 'surprised' : 'added'];

  const hasChanged = (fields: string[]) =>
    fields.some(
      (field) => JSON.stringify(read(before, field)) !== JSON.stringify(read(after, field)),
    );
  const heartField = HEART_FIELDS[author];
  const checks: [NewsKind, boolean][] = [
    ['surprised', !isSurprise(before) && isSurprise(after)],
    ['revealed', isSurprise(before) && !isSurprise(after)],
    ['hearted', !read(before, heartField) && Boolean(read(after, heartField))],
    ['completed', !isComplete(before) && isComplete(after)],
    ['moved', hasChanged(PLACE_FIELDS)],
    ['edited', hasChanged(DETAIL_FIELDS)],
  ];
  return checks.filter(([, applies]) => applies).map(([kind]) => kind);
}

/** Which of the saved news about a record is still true and worth telling the reader. */
export function pickNewsToTell(
  kinds: readonly NewsKind[],
  record: PlannerRecord,
  reader: Person,
): NewsKind[] {
  const has = (kind: NewsKind) => kinds.includes(kind);
  if ('surpriseBy' in record && isHiddenFrom(record, reader)) {
    return has('surprised') && !record.deleted ? ['surprised'] : [];
  }
  if (record.deleted) {
    // Something that came and went in the meantime isn't worth mentioning.
    return has('deleted') && !has('added') && !has('surprised') ? ['deleted'] : [];
  }
  const isNew = has('added') || has('revealed');
  const isStillTrue: Record<NewsKind, boolean> = {
    added: !has('revealed'),
    revealed: true,
    surprised: false,
    deleted: false,
    hearted: Boolean(read(record, HEART_FIELDS[otherPerson(reader)])),
    completed: isComplete(record),
    moved: !isNew,
    edited: !isNew,
  };
  return kinds.filter((kind) => isStillTrue[kind]);
}

function isSurprise(record: PlannerRecord): boolean {
  return 'surpriseBy' in record && record.surpriseBy !== null;
}

function isComplete(record: PlannerRecord): boolean {
  if ('status' in record) return record.status === 'completed';
  if (!('progress' in record)) return false;
  return record.target === null ? record.done : record.progress >= record.target;
}

function read(record: PlannerRecord, field: string): unknown {
  return (record as unknown as Record<string, unknown>)[field];
}
