import { useEffect, useRef, useState } from 'react';
import type { Viewport } from './canvas/viewport.ts';

const FLASH_MS = 1_600;

/** Brings a tile or goal into view and flashes it, once its page is on screen. */
export function useSpotlight(viewport: Viewport) {
  const [spotlight, setSpotlight] = useState<{ id: string } | null>(null);
  const finishedRef = useRef(spotlight);

  useEffect(() => {
    // Otherwise it would flash again whenever the page changes.
    if (!spotlight || finishedRef.current === spotlight) return;
    const element = document.querySelector(`[data-tile="${spotlight.id}"]`);
    if (!element) return;
    finishedRef.current = spotlight;
    viewport.reveal(element);
    const glow = '0 0 0 6px var(--accent)';
    element.animate(
      { boxShadow: [glow, glow, '0 0 0 6px transparent'] },
      { duration: FLASH_MS, easing: 'ease-out' },
    );
  }, [spotlight, viewport]);

  return (id: string) => setSpotlight({ id });
}
