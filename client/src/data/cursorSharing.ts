import type { CursorEvent, CursorPosition } from '../../../shared/planner.ts';

/** Often enough to look smooth without sending every tiny movement. */
const SEND_INTERVAL_MS = 80;
/** Hides a pointer that has been still, since that person may have walked away. */
const IDLE_MS = 30_000;

/** Sends this screen's pointer to the other person and keeps track of theirs. */
export class CursorSharing {
  readonly #listeners = new Set<() => void>();
  #send: (position: CursorPosition | null) => void = () => undefined;
  #partner: CursorEvent | null = null;
  #idleTimer: ReturnType<typeof setTimeout> | undefined;
  #sendTimer: ReturnType<typeof setTimeout> | undefined;
  #latest: CursorPosition | null = null;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  readonly getPartner = (): CursorEvent | null => this.#partner;

  connect(send: (position: CursorPosition | null) => void): void {
    this.#send = send;
  }

  /** Shares the latest position, or null when the pointer has left the board. */
  share(position: CursorPosition | null): void {
    if (position === null && this.#latest === null) return;
    this.#latest = position;
    if (this.#sendTimer !== undefined) return;
    this.#sendTimer = setTimeout(() => {
      this.#sendTimer = undefined;
      this.#send(this.#latest);
    }, SEND_INTERVAL_MS);
  }

  receive(event: CursorEvent): void {
    clearTimeout(this.#idleTimer);
    if (event.position) this.#idleTimer = setTimeout(() => this.clear(), IDLE_MS);
    this.#show(event.position ? event : null);
  }

  /** Forgets the other person's pointer, for example when the connection is lost. */
  clear(): void {
    clearTimeout(this.#idleTimer);
    this.#show(null);
  }

  #show(partner: CursorEvent | null): void {
    this.#partner = partner;
    for (const listener of this.#listeners) listener();
  }
}
