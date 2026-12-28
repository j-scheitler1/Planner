import { ignoreNextClick } from './ignoreNextClick.ts';
import type { Point, Viewport } from './viewport.ts';

/** A finger that moves less than this is tapping. */
const TAP_TOLERANCE = 10;
/** How much speed is left after each millisecond of gliding. */
const GLIDE_FRICTION = 0.996;
const SLOWEST_GLIDE = 0.02;
/** A finger that rested this long before lifting has stopped, so the board shouldn't glide. */
const REST_MS = 60;

/** One finger pans, even over tiles, and glides on when lifted. Two fingers also zoom. */
export function listenForTouches(
  canvas: HTMLElement,
  viewport: Viewport,
  signal: AbortSignal,
): void {
  const fingers = new Map<number, Point>();
  let start: Point = { x: 0, y: 0 };
  let isPanning = false;
  let velocity: Point = { x: 0, y: 0 };
  let lastMoveAt = 0;
  let glideFrame = 0;

  const press = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') return;
    cancelAnimationFrame(glideFrame);
    velocity = { x: 0, y: 0 };
    fingers.set(event.pointerId, toPoint(event));
    if (fingers.size === 1) {
      start = toPoint(event);
      isPanning = false;
    }
  };

  const move = (event: PointerEvent) => {
    if (!fingers.has(event.pointerId)) return;
    const before = measure(fingers);
    const point = toPoint(event);
    fingers.set(event.pointerId, point);
    if (viewport.isHeld) return;
    if (!isPanning) {
      const distance = Math.hypot(point.x - start.x, point.y - start.y);
      if (fingers.size === 1 && distance < TAP_TOLERANCE) return;
      isPanning = true;
    }

    const after = measure(fingers);
    const step = { x: after.center.x - before.center.x, y: after.center.y - before.center.y };
    viewport.panBy(step.x, step.y);
    if (before.spread > 0 && after.spread > 0) {
      viewport.zoomBy(after.spread / before.spread, after.center);
    }

    const elapsed = Math.max(1, event.timeStamp - lastMoveAt);
    lastMoveAt = event.timeStamp;
    // Averaged, because single movements are too jumpy to glide from.
    velocity = {
      x: (velocity.x + step.x / elapsed) / 2,
      y: (velocity.y + step.y / elapsed) / 2,
    };
  };

  const lift = (event: PointerEvent) => {
    if (!fingers.delete(event.pointerId) || fingers.size > 0 || !isPanning) return;
    ignoreNextClick();
    if (!viewport.isHeld && event.timeStamp - lastMoveAt < REST_MS) glide(event.timeStamp);
  };

  const glide = (previousTime: number) => {
    glideFrame = requestAnimationFrame((time) => {
      const elapsed = Math.max(0, time - previousTime);
      viewport.panBy(velocity.x * elapsed, velocity.y * elapsed);
      const friction = GLIDE_FRICTION ** elapsed;
      velocity = { x: velocity.x * friction, y: velocity.y * friction };
      if (Math.hypot(velocity.x, velocity.y) > SLOWEST_GLIDE) glide(Math.max(time, previousTime));
    });
  };

  canvas.addEventListener('pointerdown', press, { signal });
  window.addEventListener('pointermove', move, { signal });
  window.addEventListener('pointerup', lift, { signal });
  window.addEventListener('pointercancel', lift, { signal });
  signal.addEventListener('abort', () => cancelAnimationFrame(glideFrame));
}

function toPoint({ clientX, clientY }: PointerEvent): Point {
  return { x: clientX, y: clientY };
}

/** The middle of the fingers, and how far apart the first two are. */
function measure(fingers: ReadonlyMap<number, Point>): { center: Point; spread: number } {
  const [first, second] = [...fingers.values()];
  if (!first || !second) return { center: first!, spread: 0 };
  return {
    center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    spread: Math.hypot(first.x - second.x, first.y - second.y),
  };
}
