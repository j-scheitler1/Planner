import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { ignoreNextClick } from './ignoreNextClick.ts';
import type { Point, Viewport } from './viewport.ts';
import { waitForDrag } from './waitForDrag.ts';

export function toTranslate({ x, y }: Point): string {
  return `${x}px ${y}px`;
}

/** Drags an element to any spot on the board. Its place is measured in board coordinates. */
export function useFreeDrag(viewport: Viewport, place: Point, onMove: (place: Point) => void) {
  const stopRef = useRef<() => void>(undefined);
  useEffect(() => () => stopRef.current?.(), []);

  return (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const element = event.currentTarget;
    // Measured on the board, so zooming or scrolling during the drag doesn't matter.
    const boardStart = viewport.toBoard({ x: event.clientX, y: event.clientY });
    let current: Point | null = null;
    let isPickedUp = false;
    const listeners = new AbortController();
    const { signal } = listeners;

    const stop = () => {
      listeners.abort();
      viewport.isHeld = false;
      delete element.dataset.moving;
      stopRef.current = undefined;
    };
    const cancel = () => {
      stop();
      element.style.translate = toTranslate(place);
    };
    const move = ({ pointerId, clientX, clientY }: PointerEvent) => {
      if (!isPickedUp || pointerId !== event.pointerId) return;
      const point = viewport.toBoard({ x: clientX, y: clientY });
      current = {
        x: Math.round(place.x + point.x - boardStart.x),
        y: Math.round(place.y + point.y - boardStart.y),
      };
      // Moves the element directly, so the board isn't rendered again on every step.
      element.style.translate = toTranslate(current);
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
      element.dataset.moving = 'true';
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
