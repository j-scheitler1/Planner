import { PAGE_NAMES, PEOPLE, STATUSES, STICKER_NAMES, type CollectionName } from './planner.ts';

export const MAX_TITLE_LENGTH = 200;
export const MAX_COLUMN_NAME_LENGTH = 40;
const MAX_NOTES_LENGTH = 20_000;
const MAX_LINKS = 50;
const MAX_LINK_LENGTH = 2_000;
const MAX_COLUMN_KEY_LENGTH = 40;
/** Keeps columns and stickers from being lost far away from the rest of the board. */
const MAX_DISTANCE = 20_000;
const MAX_COUNT = 1_000_000;
const MAX_COST_CENTS = 1_000_000_000;
const MAX_DURATION_MINUTES = 366 * 24 * 60;

const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Returns what is wrong with a value, or null when it is fine. */
type Rule = (value: unknown) => string | null;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

function isWebLink(value: unknown): boolean {
  if (typeof value !== 'string' || value.length > MAX_LINK_LENGTH) return false;
  // Other schemes, such as javascript:, would run code when clicked.
  return URL.canParse(value) && /^https?:$/.test(new URL(value).protocol);
}

function requiredText(label: string, maxLength: number): Rule {
  return (value) => {
    if (typeof value !== 'string' || value.trim() === '') return `${label} can’t be empty.`;
    return value.length > maxLength ? `${label} is limited to ${maxLength} characters.` : null;
  };
}

function wholeNumber(label: string, min: number, max: number): Rule {
  return (value) =>
    Number.isInteger(value) && (value as number) >= min && (value as number) <= max
      ? null
      : `${label} must be a whole number from ${min} to ${max.toLocaleString('en-US')}.`;
}

function optional(rule: Rule): Rule {
  return (value) => (value === null ? null : rule(value));
}

function check(isValid: (value: unknown) => boolean, message: string): Rule {
  return (value) => (isValid(value) ? null : message);
}

const notes = check(
  (value) => typeof value === 'string' && value.length <= MAX_NOTES_LENGTH,
  `Notes are limited to ${MAX_NOTES_LENGTH.toLocaleString('en-US')} characters.`,
);
const position = check(Number.isFinite, 'Position must be a number.');
const boardDistance = check(
  (value) => Number.isFinite(value) && Math.abs(value as number) <= MAX_DISTANCE,
  'That is too far from the board.',
);
const trueOrFalse = check((value) => typeof value === 'boolean', 'Must be true or false.');
const uuid = check(isUuid, 'Must be an id.');
const person = check((value) => PEOPLE.some(({ id }) => id === value), 'Unknown person.');
const page = check((value) => PAGE_NAMES.some((name) => name === value), 'Unknown page.');

/** Every editable field and its rule. Fields not listed here can't be written. */
const FIELD_RULES: Record<CollectionName, Record<string, Rule>> = {
  tiles: {
    title: requiredText('The title', MAX_TITLE_LENGTH),
    notes,
    month: optional(wholeNumber('The month', 1, 12)),
    status: check((value) => STATUSES.some(({ id }) => id === value), 'Unknown status.'),
    activityTypeId: optional(uuid),
    person: optional(person),
    heartedByJosh: trueOrFalse,
    heartedByAmelia: trueOrFalse,
    surpriseBy: optional(person),
    links: check(
      (value) => Array.isArray(value) && value.length <= MAX_LINKS && value.every(isWebLink),
      `Links must be web addresses, ${MAX_LINKS} at most.`,
    ),
    photoId: optional(uuid),
    costCents: optional(
      check(
        (value) =>
          Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_COST_CENTS,
        'Cost must be an amount such as 120 or 49.99, up to $10,000,000.',
      ),
    ),
    durationMinutes: optional(
      check(
        (value) =>
          Number.isInteger(value) &&
          (value as number) >= 1 &&
          (value as number) <= MAX_DURATION_MINUTES,
        'The time must be between 1 minute and a year.',
      ),
    ),
    monthPosition: position,
    statusPosition: position,
    activityPosition: position,
    deleted: trueOrFalse,
  },
  activityTypes: {
    name: requiredText('The name', MAX_COLUMN_NAME_LENGTH),
    position,
    deleted: trueOrFalse,
  },
  goalColumns: {
    name: requiredText('The name', MAX_COLUMN_NAME_LENGTH),
    position,
    deleted: trueOrFalse,
  },
  columnPlaces: {
    page,
    columnKey: requiredText('The column', MAX_COLUMN_KEY_LENGTH),
    x: boardDistance,
    y: boardDistance,
    deleted: trueOrFalse,
  },
  stickers: {
    page,
    name: check((value) => STICKER_NAMES.some((name) => name === value), 'Unknown sticker.'),
    x: boardDistance,
    y: boardDistance,
    deleted: trueOrFalse,
  },
  goals: {
    columnId: optional(uuid),
    title: requiredText('The title', MAX_TITLE_LENGTH),
    notes,
    target: optional(wholeNumber('The target', 1, MAX_COUNT)),
    progress: wholeNumber('Progress', 0, MAX_COUNT),
    done: trueOrFalse,
    position,
    deleted: trueOrFalse,
  },
};

export function editableFields(collection: CollectionName): string[] {
  return Object.keys(FIELD_RULES[collection]);
}

/** Returns the first problem found in a set of changes, or null when all are valid. */
export function findProblem(collection: CollectionName, changes: object): string | null {
  const rules = FIELD_RULES[collection];
  for (const [field, value] of Object.entries(changes)) {
    if (!Object.hasOwn(rules, field)) return `Unknown field: ${field}`;
    const problem = rules[field]!(value);
    if (problem) return problem;
  }
  return null;
}
