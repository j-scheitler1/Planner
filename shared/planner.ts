/** The planner's data model, shared by the server and the browser. */

export const FIRST_YEAR = 2027;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const STATUSES = [
  { id: 'ideas', name: 'Ideas' },
  { id: 'lets-do-it', name: 'Let’s do it' },
  { id: 'in-planning', name: 'In planning' },
  { id: 'in-progress', name: 'In progress' },
  { id: 'completed', name: 'Completed' },
  { id: 'dropped', name: 'Dropped' },
  { id: 'would-do-again', name: 'Would do again' },
] as const;

export type Status = (typeof STATUSES)[number]['id'];

export const PEOPLE = [
  { id: 'josh', name: 'Josh' },
  { id: 'amelia', name: 'Amelia' },
] as const;

export type Person = (typeof PEOPLE)[number]['id'];

export function otherPerson(person: Person): Person {
  return person === 'josh' ? 'amelia' : 'josh';
}

/** Hearts are one field per person, so that both can heart a tile at the same moment. */
export const HEART_FIELDS = { josh: 'heartedByJosh', amelia: 'heartedByAmelia' } as const;

export const REACTIONS = [
  { id: 'heart', emoji: '❤️' },
  { id: 'party', emoji: '🎉' },
  { id: 'laugh', emoji: '😂' },
  { id: 'thumbs-up', emoji: '👍' },
] as const;

export type ReactionId = (typeof REACTIONS)[number]['id'];

const FINISHED_STATUSES: readonly Status[] = ['completed', 'dropped', 'would-do-again'];

export const STARTING_ACTIVITY_TYPES = [
  'Travel',
  'Date nights',
  'Outdoors',
  'Food',
  'Home projects',
  'Friends and family',
] as const;

interface BaseRecord {
  id: string;
  year: number;
  /** Increases with every saved change, so a stale copy never replaces a newer one. */
  version: number;
  /** Deleting is a reversible edit: records are kept so that undo can restore them. */
  deleted: boolean;
}

export interface Tile extends BaseRecord {
  title: string;
  notes: string;
  /** 1 to 12, or null for Someday. */
  month: number | null;
  status: Status;
  /** May point to a deleted type; such a tile counts as having no type. */
  activityTypeId: string | null;
  /** Whose tile it is, or null when nobody is chosen. */
  person: Person | null;
  heartedByJosh: boolean;
  heartedByAmelia: boolean;
  /** Who keeps this tile a secret from the other person, or null when both can see it. */
  surpriseBy: Person | null;
  links: string[];
  photoId: string | null;
  costCents: number | null;
  /** Roughly how long it takes. A day counts as 24 hours. */
  durationMinutes: number | null;
  monthPosition: number;
  statusPosition: number;
  activityPosition: number;
}

export interface ActivityType extends BaseRecord {
  name: string;
  position: number;
}

/** A column on the Goals page. */
export interface GoalColumn extends BaseRecord {
  name: string;
  position: number;
}

export interface Goal extends BaseRecord {
  /** May point to a deleted column; such a goal counts as having no column. */
  columnId: string | null;
  title: string;
  notes: string;
  target: number | null;
  progress: number;
  /** Only meaningful for goals without a target. */
  done: boolean;
  position: number;
}

export const PAGE_NAMES = ['months', 'status', 'activities', 'goals'] as const;

export type PageName = (typeof PAGE_NAMES)[number];

/** How far a column was dragged from its usual spot. Columns that never moved have none. */
export interface ColumnPlace extends BaseRecord {
  page: PageName;
  columnKey: string;
  x: number;
  y: number;
}

export const STICKER_NAMES = [
  'heart',
  'star',
  'sun',
  'flower',
  'smiley',
  'plane',
  'tent',
  'camera',
  'coffee',
  'cake',
] as const;

export type StickerName = (typeof STICKER_NAMES)[number];

/** A doodle on one page, placed by its center in board coordinates. */
export interface Sticker extends BaseRecord {
  page: PageName;
  name: StickerName;
  x: number;
  y: number;
}

export interface Collections {
  tiles: Tile;
  activityTypes: ActivityType;
  goalColumns: GoalColumn;
  goals: Goal;
  columnPlaces: ColumnPlace;
  stickers: Sticker;
}

export type CollectionName = keyof Collections;
export type PlannerRecord = Collections[CollectionName];
export type NewRecord<C extends CollectionName> = Omit<Collections[C], 'version'>;
export type Changes<C extends CollectionName> = Partial<
  Omit<Collections[C], 'id' | 'year' | 'version'>
>;

/** Records come after the ones they point to. */
export const COLLECTION_NAMES: readonly CollectionName[] = [
  'activityTypes',
  'tiles',
  'goalColumns',
  'goals',
  'columnPlaces',
  'stickers',
];

export interface PlannerSnapshot {
  years: number[];
  tiles: Tile[];
  activityTypes: ActivityType[];
  goalColumns: GoalColumn[];
  goals: Goal[];
  columnPlaces: ColumnPlace[];
  stickers: Sticker[];
}

/** What a signed-in screen loads. */
export interface PlannerResponse extends PlannerSnapshot {
  /** Who is signed in. */
  me: Person;
}

/** What the server tells open screens about. */
export type PlannerEvent =
  { type: 'record'; collection: CollectionName; record: PlannerRecord } | { type: 'yearStarted' };

export function isUnfinished(tile: Tile): boolean {
  return !FINISHED_STATUSES.includes(tile.status);
}

/** Whether a tile is a surprise for this person, who then only gets to see that it exists. */
export function isHiddenFrom({ surpriseBy }: Tile, person: Person | null): boolean {
  return surpriseBy !== null && surpriseBy !== person;
}

export type NewsKind =
  'added' | 'surprised' | 'revealed' | 'hearted' | 'completed' | 'moved' | 'edited' | 'deleted';

/** The collections worth telling the other person about. */
export const NEWS_COLLECTIONS = ['tiles', 'goals', 'stickers'] as const;

export type NewsCollection = (typeof NEWS_COLLECTIONS)[number];

/** Something the other person did while the reader was away. */
export interface NewsItem {
  kind: NewsKind;
  collection: NewsCollection;
  id: string;
  year: number;
  /** Null for stickers, which have no title. */
  title: string | null;
}

export interface NewsResponse {
  items: NewsItem[];
  /** Marks this news as read when sent back. 0 when there is none. */
  through: number;
}

/** Where someone is pointing, in board coordinates so that it fits any zoom and window size. */
export interface CursorPosition {
  year: number;
  page: PageName;
  x: number;
  y: number;
}

/** What a screen tells the other person's screens. None of it is stored with the planner. */
export type PresenceMessage =
  /** The pointer moved, or left the board when the position is null. */
  | { type: 'cursor'; position: CursorPosition | null }
  /** The details of a tile or goal were opened, or closed when the id is null. */
  | { type: 'open'; id: string | null }
  | { type: 'reaction'; reaction: ReactionId; position: CursorPosition };

export type PresenceEvent = PresenceMessage & { person: Person };

export type LiveMessage = PlannerEvent | PresenceEvent;
