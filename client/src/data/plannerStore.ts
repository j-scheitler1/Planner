import {
  COLLECTION_NAMES,
  type ActivityType,
  type Changes,
  type CollectionName,
  type ColumnPlace,
  type Collections,
  type Goal,
  type GoalColumn,
  type NewRecord,
  type Person,
  type PlannerEvent,
  type PlannerRecord,
  type PlannerSnapshot,
  type Sticker,
  type Tile,
} from '../../../shared/planner.ts';
import { ApiError, type PlannerApi } from './api.ts';
import { History, type HistoryEntry } from './history.ts';
import { applyPending, enqueue, type PendingChange, type RecordMaps } from './outbox.ts';

/** Changes made close together, such as typing, are sent together. */
const SEND_DELAY_MS = 300;
const RETRY_DELAY_MS = 3_000;
const STORAGE_KEY = 'planner-unsaved-changes';
const RETRYABLE_STATUSES = [408, 429];

export type SaveState = 'saved' | 'saving' | 'retrying';

export interface PlannerView {
  /** False until the first load succeeds. */
  isLoaded: boolean;
  isSignedOut: boolean;
  /** Why the planner couldn't be loaded, while it keeps trying. */
  loadProblem: string | null;
  saveState: SaveState;
  /** Why the server refused changes. They stay on screen until discarded. */
  refusal: string | null;
  canUndo: boolean;
  canRedo: boolean;
  /** Who is signed in, or null before the first load. */
  me: Person | null;
  years: number[];
  tiles: Tile[];
  activityTypes: ActivityType[];
  goalColumns: GoalColumn[];
  goals: Goal[];
  columnPlaces: ColumnPlace[];
  stickers: Sticker[];
}

interface UpdateOptions {
  isTyping?: boolean;
}

const NO_RECORDS: RecordMaps = {
  tiles: new Map(),
  activityTypes: new Map(),
  goalColumns: new Map(),
  goals: new Map(),
  columnPlaces: new Map(),
  stickers: new Map(),
};

/**
 * The planner as this screen shows it: what the server last sent, with the changes made here
 * on top until the server confirms them.
 */
export class PlannerStore {
  readonly #api: PlannerApi;
  readonly #storage: Storage;
  readonly #history = new History();
  readonly #listeners = new Set<() => void>();

  #me: Person | null = null;
  #years: number[] = [];
  #saved: RecordMaps = NO_RECORDS;
  #pending: PendingChange[];
  #refused: PendingChange[] = [];
  #isSending = false;
  #sendTimer: ReturnType<typeof setTimeout> | undefined;
  #isLoaded = false;
  #isSignedOut = false;
  #loadProblem: string | null = null;
  #refusal: string | null = null;
  #hasFailedToSend = false;
  #records: RecordMaps = NO_RECORDS;
  #view: PlannerView;

  constructor(api: PlannerApi, storage: Storage) {
    this.#api = api;
    this.#storage = storage;
    this.#pending = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]') as PendingChange[];
    this.#view = this.#buildView();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  readonly getView = (): PlannerView => this.#view;

  get hasUnsavedChanges(): boolean {
    return this.#pending.length > 0 || this.#refused.length > 0;
  }

  /** Fetches everything, then sends any changes still waiting. */
  async refresh(): Promise<void> {
    try {
      const snapshot = await this.#api.loadPlanner();
      this.#mergeSnapshot(snapshot);
      this.#me = snapshot.me;
      this.#isLoaded = true;
      this.#isSignedOut = false;
      this.#loadProblem = null;
      this.#scheduleSend(0);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) this.#isSignedOut = true;
      else this.#loadProblem = (error as Error).message;
    }
    this.#changed();
  }

  handleEvent(event: PlannerEvent): void {
    if (event.type === 'yearStarted') {
      void this.refresh();
      return;
    }
    this.#mergeRecord(event.collection, event.record);
    this.#changed();
  }

  create<C extends CollectionName>(collection: C, record: NewRecord<C>): void {
    this.#enqueue({ kind: 'create', collection, record });
    this.#remember(
      { collection, id: record.id, before: { deleted: true }, after: { deleted: false } },
      {},
    );
    this.#changed();
  }

  /** Returns the history entry, so that a message can offer to undo exactly this change. */
  update<C extends CollectionName>(
    collection: C,
    id: string,
    changes: Changes<C>,
    options: UpdateOptions = {},
  ): HistoryEntry | undefined {
    const record = this.#records[collection].get(id);
    if (!record) return undefined;
    const before = Object.fromEntries(
      Object.keys(changes).map((field) => [field, record[field as keyof PlannerRecord]]),
    );
    const entry: HistoryEntry = { collection, id, before, after: changes };
    this.#enqueue({ kind: 'update', collection, id, changes });
    this.#remember(entry, options);
    this.#changed();
    return entry;
  }

  undo(entry?: HistoryEntry): void {
    const undone = this.#history.undo(entry);
    if (undone) this.#applyFromHistory(undone, undone.before);
  }

  redo(): void {
    const redone = this.#history.redo();
    if (redone) this.#applyFromHistory(redone, redone.after);
  }

  discardRefused(): void {
    this.#refused = [];
    this.#refusal = null;
    this.#keepUnsaved();
    this.#changed();
  }

  #applyFromHistory({ collection, id }: HistoryEntry, changes: Changes<CollectionName>): void {
    this.#enqueue({ kind: 'update', collection, id, changes });
    this.#changed();
  }

  #remember(entry: HistoryEntry, { isTyping = false }: UpdateOptions): void {
    this.#history.record(entry, { isTyping, now: Date.now() });
  }

  #enqueue(change: PendingChange): void {
    const isLastInFlight = this.#isSending && this.#pending.length === 1;
    this.#pending = enqueue(this.#pending, change, isLastInFlight);
    this.#keepUnsaved();
    this.#scheduleSend(SEND_DELAY_MS);
  }

  /** Keeps unsaved changes through a reload of this tab. */
  #keepUnsaved(): void {
    this.#storage.setItem(STORAGE_KEY, JSON.stringify([...this.#refused, ...this.#pending]));
  }

  #scheduleSend(delayMs: number): void {
    if (this.#sendTimer !== undefined || this.#isSending || this.#pending.length === 0) return;
    this.#sendTimer = setTimeout(() => {
      this.#sendTimer = undefined;
      void this.#sendPending();
    }, delayMs);
  }

  /** Sends changes one at a time, in the order they were made. */
  async #sendPending(): Promise<void> {
    this.#isSending = true;
    let retry = false;
    while (this.#pending.length > 0 && !retry && !this.#isSignedOut) {
      const change = this.#pending[0]!;
      try {
        const record = await this.#send(change);
        this.#mergeRecord(change.collection, record);
        this.#pending = this.#pending.slice(1);
        this.#hasFailedToSend = false;
      } catch (error) {
        retry = this.#handleSendFailure(change, error);
      }
      this.#keepUnsaved();
      this.#changed();
    }
    this.#isSending = false;
    if (retry) this.#scheduleSend(RETRY_DELAY_MS);
  }

  #send(change: PendingChange): Promise<PlannerRecord> {
    return change.kind === 'create'
      ? this.#api.createRecord(change.collection, change.record)
      : this.#api.updateRecord(change.collection, change.id, change.changes);
  }

  /** Returns whether to try the same change again later. */
  #handleSendFailure(change: PendingChange, error: unknown): boolean {
    this.#hasFailedToSend = true;
    if (!(error instanceof ApiError)) return true;
    if (error.status === 401) {
      // The change stays pending and is sent after signing in again.
      this.#isSignedOut = true;
      return false;
    }
    if (error.status >= 500 || RETRYABLE_STATUSES.includes(error.status)) return true;
    this.#pending = this.#pending.slice(1);
    this.#refused.push(change);
    this.#refusal = error.message;
    this.#hasFailedToSend = false;
    return false;
  }

  #mergeSnapshot(snapshot: PlannerSnapshot): void {
    this.#years = snapshot.years;
    for (const collection of COLLECTION_NAMES) {
      for (const record of snapshot[collection]) this.#mergeRecord(collection, record);
    }
  }

  #mergeRecord(collection: CollectionName, record: Collections[CollectionName]): void {
    const current = this.#saved[collection].get(record.id);
    if (current && current.version >= record.version) return;
    const records = new Map(this.#saved[collection]).set(record.id, record);
    this.#saved = { ...this.#saved, [collection]: records };
  }

  #changed(): void {
    this.#view = this.#buildView();
    for (const listener of this.#listeners) listener();
  }

  #buildView(): PlannerView {
    this.#records = applyPending(this.#saved, [...this.#refused, ...this.#pending]);
    return {
      isLoaded: this.#isLoaded,
      isSignedOut: this.#isSignedOut,
      loadProblem: this.#loadProblem,
      saveState: this.#saveState(),
      refusal: this.#refusal,
      canUndo: this.#history.canUndo,
      canRedo: this.#history.canRedo,
      me: this.#me,
      years: this.#years,
      tiles: listExisting<'tiles'>(this.#records, 'tiles'),
      activityTypes: listExisting<'activityTypes'>(this.#records, 'activityTypes'),
      goalColumns: listExisting<'goalColumns'>(this.#records, 'goalColumns'),
      goals: listExisting<'goals'>(this.#records, 'goals'),
      columnPlaces: listExisting<'columnPlaces'>(this.#records, 'columnPlaces'),
      stickers: listExisting<'stickers'>(this.#records, 'stickers'),
    };
  }

  #saveState(): SaveState {
    if (this.#pending.length === 0) return 'saved';
    return this.#hasFailedToSend ? 'retrying' : 'saving';
  }
}

function listExisting<C extends CollectionName>(records: RecordMaps, name: C): Collections[C][] {
  return [...records[name].values()].filter((record) => !record.deleted) as Collections[C][];
}
