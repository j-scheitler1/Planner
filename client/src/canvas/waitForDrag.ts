/** Moving a mouse less than this counts as a click. */
const MOUSE_THRESHOLD = 5;
/** A finger has to rest this long, because moving it right away pans the board. */
const HOLD_MS = 350;
const HOLD_TOLERANCE = 10;

interface DragOutcome {
  onStart(): void;
  /** The finger moved on or was joined by another, so this isn't a drag. */
  onGiveUp(): void;
}

/** Decides when a press becomes a drag: on moving a mouse, or on holding a finger still. */
export function waitForDrag(
  press: PointerEvent,
  signal: AbortSignal,
  { onStart, onGiveUp }: DragOutcome,
): void {
  const waiting = new AbortController();
  const options = { signal: AbortSignal.any([signal, waiting.signal]) };
  const distanceTo = ({ clientX, clientY }: PointerEvent) =>
    Math.hypot(clientX - press.clientX, clientY - press.clientY);

  if (press.pointerType !== 'touch') {
    const move = (event: PointerEvent) => {
      if (distanceTo(event) < MOUSE_THRESHOLD) return;
      waiting.abort();
      onStart();
    };
    window.addEventListener('pointermove', move, options);
    return;
  }

  const giveUp = () => {
    waiting.abort();
    onGiveUp();
  };
  const timer = setTimeout(() => {
    waiting.abort();
    // A small buzz says that the tile is picked up. iPhones don't support it.
    navigator.vibrate?.(15);
    onStart();
  }, HOLD_MS);
  options.signal.addEventListener('abort', () => clearTimeout(timer));
  const move = (event: PointerEvent) => {
    if (event.pointerId === press.pointerId && distanceTo(event) > HOLD_TOLERANCE) giveUp();
  };
  const joinedByFinger = (event: PointerEvent) => {
    if (event.pointerId !== press.pointerId) giveUp();
  };
  window.addEventListener('pointermove', move, options);
  window.addEventListener('pointerdown', joinedByFinger, options);
}
