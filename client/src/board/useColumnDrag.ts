import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import type { Point, Viewport } from '../canvas/viewport.ts';

/** Moving less than this, in screen pixels, leaves the column where it is. */
const DRAG_THRESHOLD = 5;

export function toTranslate({ x, y }: Point): string {
  return `${x}px ${y}px`;
}

/** Moves one column on its own, held by its heading or any empty part of it. */
export function useColumnDrag(viewport: Viewport, shift: Point, onMove: (shift: Point) => void) {
  const stopRef = useRef<() => void>(undefined);
  useEffect(() => () => stopRef.current?.(), []);

  return (event: ReactPointerEvent<HTMLElement>) => {
    const isOnContent = (event.target as Element).closest('button, input, [data-tile]');
    if (event.button !== 0 || isOnContent) return;
    const column = event.currentTarget;
    const start = { x: event.clientX, y: event.clientY };
    // Measured on the board, so zooming or scrolling during the drag doesn't matter.
    const boardStart = viewport.toBoard(start);
    let current: Point | null = null;
    const listeners = new AbortController();
    const { signal } = listeners;

    const stop = () => {
      listeners.abort();
      delete column.dataset.moving;
      stopRef.current = undefined;
    };
    const cancel = () => {
      stop();
      column.style.translate = toTranslate(shift);
    };
    const move = ({ clientX, clientY }: PointerEvent) => {
      const distance = Math.hypot(clientX - start.x, clientY - start.y);
      if (!current && distance < DRAG_THRESHOLD) return;
      const point = viewport.toBoard({ x: clientX, y: clientY });
      current = {
        x: Math.round(shift.x + point.x - boardStart.x),
        y: Math.round(shift.y + point.y - boardStart.y),
      };
      column.dataset.moving = 'true';
      // Moves the element directly, so the tiles aren't rendered again on every step.
      column.style.translate = toTranslate(current);
    };
    const release = () => {
      stop();
      if (current) onMove(current);
    };

    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', release, { signal });
    window.addEventListener('pointercancel', cancel, { signal });
    window.addEventListener('blur', cancel, { signal });
    window.addEventListener('keydown', ({ key }) => key === 'Escape' && cancel(), { signal });
    stopRef.current = stop;
  };
}
