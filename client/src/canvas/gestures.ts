import { listenForTouches } from './touch.ts';
import type { Viewport } from './viewport.ts';

const WHEEL_ZOOM_SPEED = 0.01;
/** Mouse wheels report big steps, which would zoom too far at once. */
const MAX_WHEEL_ZOOM_STEP = 25;
const PIXELS_PER_LINE = 20;
const PRIMARY_BUTTON = 0;
const MIDDLE_BUTTON = 1;

/** Safari reports trackpad pinches with its own events instead of ctrl + wheel. */
interface SafariGestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

/**
 * Scroll or drag empty space to pan; pinch or ctrl + scroll to zoom. The middle mouse button
 * pans from anywhere. Returns a function that stops listening.
 */
export function listenForGestures(canvas: HTMLElement, viewport: Viewport): () => void {
  const listeners = new AbortController();
  const options = { signal: listeners.signal, passive: false };

  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? PIXELS_PER_LINE : 1;
      const deltaX = event.deltaX * unit;
      const deltaY = event.deltaY * unit;
      if (event.ctrlKey || event.metaKey) {
        const step = Math.max(-MAX_WHEEL_ZOOM_STEP, Math.min(MAX_WHEEL_ZOOM_STEP, deltaY));
        const center = { x: event.clientX, y: event.clientY };
        viewport.zoomBy(Math.exp(-step * WHEEL_ZOOM_SPEED), center);
      } else if (event.shiftKey && deltaX === 0) {
        viewport.panBy(-deltaY, 0);
      } else {
        viewport.panBy(-deltaX, -deltaY);
      }
    },
    options,
  );

  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'touch') return;
      const isOnControl = (event.target as Element).closest(
        'button, input, [data-tile], [data-column]',
      );
      const startsPan =
        event.button === MIDDLE_BUTTON || (event.button === PRIMARY_BUTTON && !isOnControl);
      if (!startsPan) return;
      canvas.setPointerCapture(event.pointerId);
      canvas.dataset.panning = 'true';
    },
    options,
  );
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (canvas.dataset.panning) viewport.panBy(event.movementX, event.movementY);
    },
    options,
  );
  canvas.addEventListener('lostpointercapture', () => delete canvas.dataset.panning, options);

  listenForTouches(canvas, viewport, listeners.signal);
  // Holding a finger still would otherwise open a menu instead of picking up a tile.
  canvas.addEventListener(
    'contextmenu',
    (event) => {
      if ((event as PointerEvent).pointerType === 'touch') event.preventDefault();
    },
    options,
  );

  let lastScale = 1;
  canvas.addEventListener(
    'gesturestart',
    (event) => {
      event.preventDefault();
      lastScale = 1;
    },
    options,
  );
  canvas.addEventListener(
    'gesturechange',
    (event) => {
      event.preventDefault();
      // iPhones also report the fingers one by one, which listenForTouches handles.
      if (navigator.maxTouchPoints > 0) return;
      const { scale, clientX, clientY } = event as SafariGestureEvent;
      viewport.zoomBy(scale / lastScale, { x: clientX, y: clientY });
      lastScale = scale;
    },
    options,
  );

  return () => listeners.abort();
}
