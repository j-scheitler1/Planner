import { useSyncExternalStore } from 'react';
import { PEOPLE, type PageName } from '../../../shared/planner.ts';
import type { CursorSharing } from '../data/cursorSharing.ts';
import type { Viewport } from './viewport.ts';

interface PartnerCursorProps {
  cursors: CursorSharing;
  viewport: Viewport;
  year: number;
  page: PageName;
}

/** The other person's pointer, shown while they are on the same page of the same year. */
export function PartnerCursor({ cursors, viewport, year, page }: PartnerCursorProps) {
  const partner = useSyncExternalStore(cursors.subscribe, cursors.getPartner);
  const zoom = useSyncExternalStore(viewport.subscribe, viewport.getZoom);
  const position = partner?.position;
  if (!position || position.year !== year || position.page !== page) return null;

  return (
    <div
      className="partner-cursor"
      data-person={partner.person}
      style={{ translate: `${position.x}px ${position.y}px`, scale: String(1 / zoom) }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 22 22">
        <path d="M1 1 7 19 10.5 11.5 18 8Z" />
      </svg>
      <span className="person-tag">{PEOPLE.find(({ id }) => id === partner.person)?.name}</span>
    </div>
  );
}
