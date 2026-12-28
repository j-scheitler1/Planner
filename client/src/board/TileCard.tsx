import { memo, type PointerEvent } from 'react';
import { PEOPLE, type Tile } from '../../../shared/planner.ts';
import { photoUrl } from '../data/api.ts';
import { formatCost, formatDuration } from '../details/fieldText.ts';
import { Icon } from '../ui/icons.tsx';
import { SketchBox } from '../ui/SketchBox.tsx';

interface TileCardProps {
  tile: Tile;
  /** Where the tile sits on the other two boards. */
  summary: string;
  isDragged: boolean;
  onOpen(tileId: string): void;
  onDragStart(event: PointerEvent<HTMLElement>, tileId: string): void;
}

export const TileCard = memo(function TileCard(props: TileCardProps) {
  const { tile, summary, isDragged, onOpen, onDragStart } = props;
  const person = PEOPLE.find(({ id }) => id === tile.person);
  return (
    <button
      type="button"
      className="tile"
      data-tile={tile.id}
      data-status={tile.status}
      data-person={tile.person ?? undefined}
      data-dragged={isDragged || undefined}
      onClick={() => onOpen(tile.id)}
      onPointerDown={(event) => onDragStart(event, tile.id)}
    >
      <SketchBox shape="tile" seed={tile.id} />
      {tile.photoId && (
        <img className="tile-photo" src={photoUrl(tile.photoId)} alt="" draggable={false} />
      )}
      <span className="tile-title">{tile.title}</span>
      <span className="tile-summary">
        {person && <span className="person-tag">{person.name}</span>}
        {summary}
        {tile.durationMinutes !== null && ` · ${formatDuration(tile.durationMinutes)}`}
        {tile.costCents !== null && ` · ${formatCost(tile.costCents)}`}
        {tile.notes && <Icon name="notes" />}
        {tile.links.length > 0 && <Icon name="link" />}
      </span>
    </button>
  );
});
