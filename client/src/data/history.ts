import type { Changes, CollectionName } from '../../../shared/planner.ts';

const MAX_ENTRIES = 100;
/** Typing within this time of the last keystroke undoes as one step. */
const TYPING_PAUSE_MS = 1_000;

export interface HistoryEntry {
  collection: CollectionName;
  id: string;
  before: Changes<CollectionName>;
  after: Changes<CollectionName>;
}

interface RecordOptions {
  isTyping: boolean;
  now: number;
}

/** The changes made on this screen that can be undone and redone. */
export class History {
  #done: HistoryEntry[] = [];
  #undone: HistoryEntry[] = [];
  #lastTypedAt = -Infinity;

  get canUndo(): boolean {
    return this.#done.length > 0;
  }

  get canRedo(): boolean {
    return this.#undone.length > 0;
  }

  record(entry: HistoryEntry, { isTyping, now }: RecordOptions): void {
    const last = this.#done.at(-1);
    const continuesTyping =
      isTyping &&
      last !== undefined &&
      now - this.#lastTypedAt < TYPING_PAUSE_MS &&
      last.id === entry.id &&
      Object.keys(last.after).join() === Object.keys(entry.after).join();
    if (continuesTyping) {
      this.#done[this.#done.length - 1] = { ...last, after: entry.after };
    } else {
      this.#done = [...this.#done, entry].slice(-MAX_ENTRIES);
    }
    this.#lastTypedAt = isTyping ? now : -Infinity;
    this.#undone = [];
  }

  /** Takes back the given entry, or the latest one, and returns it. */
  undo(entry = this.#done.at(-1)): HistoryEntry | undefined {
    if (!entry || !this.#done.includes(entry)) return undefined;
    this.#done = this.#done.filter((other) => other !== entry);
    this.#undone.push(entry);
    this.#lastTypedAt = -Infinity;
    return entry;
  }

  redo(): HistoryEntry | undefined {
    const entry = this.#undone.pop();
    if (entry) this.#done.push(entry);
    return entry;
  }
}
