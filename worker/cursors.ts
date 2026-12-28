import { PAGE_NAMES, type CursorPosition } from '../shared/planner.ts';

const MAX_MESSAGE_LENGTH = 200;

/** Reads a pointer position sent by a screen. Returns undefined for anything else. */
export function readCursorPosition(
  message: string | ArrayBuffer,
): CursorPosition | null | undefined {
  if (typeof message !== 'string' || message.length > MAX_MESSAGE_LENGTH) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(message);
  } catch {
    return undefined;
  }
  if (value === null) return null;
  if (typeof value !== 'object') return undefined;
  const { year, page, x, y } = value as Partial<CursorPosition>;
  const isValid =
    Number.isInteger(year) &&
    PAGE_NAMES.some((name) => name === page) &&
    Number.isFinite(x) &&
    Number.isFinite(y);
  return isValid ? ({ year, page, x, y } as CursorPosition) : undefined;
}
