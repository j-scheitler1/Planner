import { memo, type PointerEvent } from 'react';
import type { Changes, Person, Tile } from '../../../shared/planner.ts';
import { photoUrl } from '../data/api.ts';
import { formatCost, formatDuration } from '../details/fieldText.ts';
import { Icon } from '../ui/icons.tsx';
import { OpenByTag } from '../ui/OpenByTag.tsx';
import { personName } from '../ui/personName.ts';
import { SketchBox } from '../ui/SketchBox.tsx';
import { HeartButton } from './HeartButton.tsx';

interface TileCardProps {
  tile: Tile;
  /** Where the tile sits on the other two boards. */
  summary: string;
  isDragged: boolean;
  /** The other person, while they have this tile open. */
  openBy: Person | null;
  /** Who is signed in. */
  me: Person | null;
  onOpen(tileId: string): void;
  onDragStart(event: PointerEvent<HTMLElement>, tileId: string): void;
  onChange(tileId: string, changes: Changes<'tiles'>): void;
}

export const TileCard = memo(function TileCard(props: TileCardProps) {
  const { tile, summary, isDragged, openBy, me, onOpen, onDragStart, onChange } = props;
  return (
    <div
      className="tile"
      data-tile={tile.id}
      data-status={tile.status}
      data-person={tile.person ?? undefined}
      data-dragged={isDragged || undefined}
      data-open-by={openBy ?? undefined}
      onPointerDown={(event) => onDragStart(event, tile.id)}
    >
      <SketchBox shape="tile" seed={tile.id} />
      <button type="button" className="tile-open" onClick={() => onOpen(tile.id)}>
        {tile.photoId && (
          <img className="tile-photo" src={photoUrl(tile.photoId)} alt="" draggable={false} />
        )}
        <span className="tile-title">{tile.title}</span>
        <span className="tile-summary">
          {tile.person && <span className="person-tag">{personName(tile.person)}</span>}
          {summary}
          {tile.durationMinutes !== null && ` · ${formatDuration(tile.durationMinutes)}`}
          {tile.costCents !== null && ` · ${formatCost(tile.costCents)}`}
          {tile.notes && <Icon name="notes" />}
          {tile.links.length > 0 && <Icon name="link" />}
        </span>
        {tile.surpriseBy && <span className="both-want">🎁 Your secret</span>}
        {tile.heartedByJosh && tile.heartedByAmelia && (
          <span className="both-want">♥ You both want this</span>
        )}
      </button>
      <HeartButton tile={tile} me={me} onChange={(changes) => onChange(tile.id, changes)} />
      <OpenByTag person={openBy} />
    </div>
  );
});
