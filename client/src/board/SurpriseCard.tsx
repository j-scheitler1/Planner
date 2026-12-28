import type { Person, Tile } from '../../../shared/planner.ts';
import { OpenByTag } from '../ui/OpenByTag.tsx';
import { personName } from '../ui/personName.ts';
import { SketchBox } from '../ui/SketchBox.tsx';

interface SurpriseCardProps {
  tile: Tile;
  planner: Person;
  /** Where the tile is on the months board. */
  when: string;
  openBy: Person | null;
}

/** All that is shown of a tile that the other person keeps secret. It can't be opened or moved. */
export function SurpriseCard({ tile, planner, when, openBy }: SurpriseCardProps) {
  return (
    <div
      className="tile surprise-card"
      data-tile={tile.id}
      data-status={tile.status}
      data-person={planner}
      data-open-by={openBy ?? undefined}
    >
      <SketchBox shape="tile" seed={tile.id} />
      <span className="surprise-gift" aria-hidden="true">
        🎁
      </span>
      <span className="tile-title">A surprise from {personName(planner)}</span>
      <span className="tile-summary">{when}</span>
      <OpenByTag person={openBy} />
    </div>
  );
}
