import { useSyncExternalStore } from 'react';
import { REACTIONS, type PageName } from '../../../shared/planner.ts';
import type { Presence } from '../data/presence.ts';
import type { Viewport } from './viewport.ts';

interface ReactionLayerProps {
  presence: Presence;
  viewport: Viewport;
  year: number;
  page: PageName;
}

/** Emoji that float up from where either person sent them. */
export function ReactionLayer({ presence, viewport, year, page }: ReactionLayerProps) {
  const reactions = useSyncExternalStore(presence.subscribe, presence.getReactions);
  const zoom = useSyncExternalStore(viewport.subscribe, viewport.getZoom);

  return reactions.map(({ key, reaction, position }) => {
    const isHere = position.year === year && position.page === page;
    return (
      <div
        key={key}
        className="reaction"
        // Hidden rather than left out, so that the animation still ends and removes it.
        style={{
          translate: `${position.x}px ${position.y}px`,
          scale: String(1 / zoom),
          visibility: isHere ? 'visible' : 'hidden',
        }}
        aria-hidden="true"
        onAnimationEnd={() => presence.removeReaction(key)}
      >
        <span>{REACTIONS.find(({ id }) => id === reaction)?.emoji}</span>
      </div>
    );
  });
}
