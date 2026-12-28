import { useCallback, useEffect, useRef } from 'react';
import { REACTIONS, type PageName, type ReactionId } from '../../../shared/planner.ts';
import type { Presence } from '../data/presence.ts';
import type { Point, Viewport } from './viewport.ts';

/**
 * Tells the other person where this person is pointing on the current page, and sends
 * reactions from there with the number keys. Returns a function that sends one from the
 * middle of the screen, for buttons.
 */
export function usePointerSharing(
  presence: Presence,
  viewport: Viewport,
  year: number,
  page: PageName,
): (reaction: ReactionId) => void {
  const pointerRef = useRef<Point | null>(null);

  const reactAt = useCallback(
    (reaction: ReactionId, point: Point) =>
      presence.react(reaction, { year, page, ...viewport.toBoard(point) }),
    [presence, viewport, year, page],
  );
  const reactFromCenter = useCallback(
    (reaction: ReactionId) => reactAt(reaction, screenCenter()),
    [reactAt],
  );

  useEffect(() => {
    const share = () => {
      const pointer = pointerRef.current;
      if (pointer) presence.shareCursor({ year, page, ...viewport.toBoard(pointer) });
    };
    const move = ({ clientX, clientY }: PointerEvent) => {
      pointerRef.current = { x: clientX, y: clientY };
      share();
    };
    const leave = () => {
      pointerRef.current = null;
      presence.shareCursor(null);
    };

    // A lifted finger isn't pointing at anything, unlike a mouse that rests.
    const lift = ({ pointerType }: PointerEvent) => {
      if (pointerType === 'touch') leave();
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', lift);
    window.addEventListener('pointercancel', lift);
    document.documentElement.addEventListener('pointerleave', leave);
    // Panning and zooming put a still pointer over a different part of the board.
    const stopWatchingView = viewport.subscribe(share);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', lift);
      window.removeEventListener('pointercancel', lift);
      document.documentElement.removeEventListener('pointerleave', leave);
      stopWatchingView();
      presence.shareCursor(null);
    };
  }, [presence, viewport, year, page]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const { target, key, repeat, ctrlKey, metaKey, altKey } = event;
      const isTyping = (target as Element).closest?.('input, textarea, select, dialog');
      const reaction = REACTIONS[Number(key) - 1];
      if (!reaction || isTyping || repeat || ctrlKey || metaKey || altKey) return;
      reactAt(reaction.id, pointerRef.current ?? screenCenter());
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [reactAt]);

  return reactFromCenter;
}

function screenCenter(): Point {
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}
