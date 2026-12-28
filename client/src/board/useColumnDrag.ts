import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { ignoreNextClick } from '../canvas/ignoreNextClick.ts';
import type { Point, Viewport } from '../canvas/viewport.ts';
import { waitForDrag } from '../canvas/waitForDrag.ts';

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
    // Measured on the board, so zooming or scrolling during the drag doesn't matter.
    const boardStart = viewport.toBoard({ x: event.clientX, y: event.clientY });
    let current: Point | null = null;
    let isPickedUp = false;
    const listeners = new AbortController();
    const { signal } = listeners;

    const stop = () => {
      listeners.abort();
      viewport.isHeld = false;
      delete column.dataset.moving;
      stopRef.current = undefined;
    };
    const cancel = () => {
      stop();
      column.style.translate = toTranslate(shift);
    };
    const move = ({ pointerId, clientX, clientY }: PointerEvent) => {
      if (!isPickedUp || pointerId !== event.pointerId) return;
      const point = viewport.toBoard({ x: clientX, y: clientY });
      current = {
        x: Math.round(shift.x + point.x - boardStart.x),
        y: Math.round(shift.y + point.y - boardStart.y),
      };
      // Moves the element directly, so the tiles aren't rendered again on every step.
      column.style.translate = toTranslate(current);
    };
    const release = ({ pointerId }: PointerEvent) => {
      if (pointerId !== event.pointerId) return;
      stop();
      if (isPickedUp) ignoreNextClick();
      if (current) onMove(current);
    };

    const pickUp = () => {
      isPickedUp = true;
      viewport.isHeld = true;
      column.dataset.moving = 'true';
    };

    waitForDrag(event.nativeEvent, signal, { onStart: pickUp, onGiveUp: stop });
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', release, { signal });
    window.addEventListener('pointercancel', cancel, { signal });
    window.addEventListener('blur', cancel, { signal });
    window.addEventListener('keydown', ({ key }) => key === 'Escape' && cancel(), { signal });
    stopRef.current = stop;
  };
}
