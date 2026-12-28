import {
  PAGE_NAMES,
  REACTIONS,
  type CursorPosition,
  type PresenceMessage,
} from '../shared/planner.ts';
import { isUuid } from '../shared/validation.ts';

const MAX_MESSAGE_LENGTH = 300;

/** Reads a message sent by a screen, or returns null if it isn't a valid one. */
export function readPresenceMessage(text: string | ArrayBuffer): PresenceMessage | null {
  if (typeof text !== 'string' || text.length > MAX_MESSAGE_LENGTH) return null;
  const message = parseObject(text);
  if (!message) return null;
  const { type, id, reaction, position } = message;
  switch (type) {
    case 'cursor':
      if (position === null) return { type, position };
      return isPosition(position) ? { type, position } : null;
    case 'open':
      return id === null || isUuid(id) ? { type, id } : null;
    case 'reaction': {
      const known = REACTIONS.find((option) => option.id === reaction);
      return known && isPosition(position) ? { type, reaction: known.id, position } : null;
    }
    default:
      return null;
  }
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' ? (value as Record<string, unknown> | null) : null;
  } catch {
    return null;
  }
}

function isPosition(value: unknown): value is CursorPosition {
  if (typeof value !== 'object' || value === null) return false;
  const { year, page, x, y } = value as Partial<CursorPosition>;
  return (
    Number.isInteger(year) &&
    PAGE_NAMES.some((name) => name === page) &&
    Number.isFinite(x) &&
    Number.isFinite(y)
  );
}
