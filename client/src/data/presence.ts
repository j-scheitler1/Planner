import type {
  CursorPosition,
  Person,
  PresenceEvent,
  PresenceMessage,
  ReactionId,
} from '../../../shared/planner.ts';

/** Often enough to look smooth without sending every tiny movement. */
const CURSOR_INTERVAL_MS = 80;
/** Hides a pointer that has been still, since that person may have walked away. */
const IDLE_MS = 30_000;

export interface PartnerCursorState {
  person: Person;
  position: CursorPosition;
}

export interface PartnerOpen {
  person: Person;
  /** The tile or goal whose details they are looking at. */
  id: string;
}

export interface Reaction {
  key: number;
  reaction: ReactionId;
  position: CursorPosition;
}

const NO_REACTIONS: readonly Reaction[] = [];

/** What the two people see of each other: pointers, open tiles and reactions. */
export class Presence {
  readonly #listeners = new Set<() => void>();
  #send: (message: PresenceMessage) => void = () => undefined;
  #partnerCursor: PartnerCursorState | null = null;
  #partnerOpen: PartnerOpen | null = null;
  #reactions = NO_REACTIONS;
  #nextReactionKey = 0;
  #idleTimer: ReturnType<typeof setTimeout> | undefined;
  #cursorTimer: ReturnType<typeof setTimeout> | undefined;
  #myCursor: CursorPosition | null = null;
  #myOpenId: string | null = null;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  readonly getPartnerCursor = (): PartnerCursorState | null => this.#partnerCursor;
  readonly getPartnerOpen = (): PartnerOpen | null => this.#partnerOpen;
  /** Reactions floating on this screen, from either person. */
  readonly getReactions = (): readonly Reaction[] => this.#reactions;

  connect(send: (message: PresenceMessage) => void): void {
    this.#send = send;
  }

  /** Repeats what is open here, because a new connection starts without knowing it. */
  announce(): void {
    if (this.#myOpenId) this.#send({ type: 'open', id: this.#myOpenId });
  }

  /** Shares the latest position, or null when the pointer has left the board. */
  shareCursor(position: CursorPosition | null): void {
    if (position === null && this.#myCursor === null) return;
    this.#myCursor = position;
    if (this.#cursorTimer !== undefined) return;
    this.#cursorTimer = setTimeout(() => {
      this.#cursorTimer = undefined;
      this.#send({ type: 'cursor', position: this.#myCursor });
    }, CURSOR_INTERVAL_MS);
  }

  shareOpen(id: string | null): void {
    if (id === this.#myOpenId) return;
    this.#myOpenId = id;
    this.#send({ type: 'open', id });
  }

  react(reaction: ReactionId, position: CursorPosition): void {
    this.#send({ type: 'reaction', reaction, position });
    this.#addReaction(reaction, position);
  }

  removeReaction(key: number): void {
    this.#reactions = this.#reactions.filter((reaction) => reaction.key !== key);
    this.#changed();
  }

  receive(event: PresenceEvent): void {
    const { person } = event;
    switch (event.type) {
      case 'cursor':
        this.#showCursor(event.position && { person, position: event.position });
        break;
      case 'open':
        this.#partnerOpen = event.id === null ? null : { person, id: event.id };
        this.#changed();
        break;
      case 'reaction':
        this.#addReaction(event.reaction, event.position);
        break;
    }
  }

  /** Forgets the other person, for example when the connection is lost. */
  clear(): void {
    this.#partnerOpen = null;
    this.#showCursor(null);
  }

  #showCursor(cursor: PartnerCursorState | null): void {
    clearTimeout(this.#idleTimer);
    if (cursor) this.#idleTimer = setTimeout(() => this.#showCursor(null), IDLE_MS);
    this.#partnerCursor = cursor;
    this.#changed();
  }

  #addReaction(reaction: ReactionId, position: CursorPosition): void {
    this.#nextReactionKey += 1;
    this.#reactions = [...this.#reactions, { key: this.#nextReactionKey, reaction, position }];
    this.#changed();
  }

  #changed(): void {
    for (const listener of this.#listeners) listener();
  }
}
