import { useCallback } from 'react';
import {
  isHiddenFrom,
  type ActivityType,
  type Changes,
  type Person,
  type Tile,
} from '../../../shared/planner.ts';
import { MAX_COLUMN_NAME_LENGTH, MAX_TITLE_LENGTH } from '../../../shared/validation.ts';
import type { Viewport } from '../canvas/viewport.ts';
import type { HistoryEntry } from '../data/history.ts';
import type { PlannerStore } from '../data/plannerStore.ts';
import type { PartnerOpen } from '../data/presence.ts';
import { formatCost, formatHours } from '../details/fieldText.ts';
import { Composer } from '../ui/Composer.tsx';
import { BoardColumn } from './BoardColumn.tsx';
import {
  buildColumns,
  lastPosition,
  monthName,
  newTile,
  placeTile,
  sumCosts,
  sumDurations,
  statusName,
  typeName,
  type BoardName,
  type Column,
} from './boards.ts';
import { EditableHeading } from './EditableHeading.tsx';
import { SurpriseCard } from './SurpriseCard.tsx';
import { TileCard } from './TileCard.tsx';
import type { ColumnPlaces } from './columnPlaces.ts';
import { useTileDrag, type DropTarget } from './useTileDrag.ts';

interface BoardProps {
  board: BoardName;
  year: number;
  /** This year's tiles and activity types. */
  tiles: Tile[];
  types: ActivityType[];
  /** Who is signed in. New tiles are tagged with them. */
  me: Person | null;
  store: PlannerStore;
  viewport: Viewport;
  places: ColumnPlaces;
  /** What the other person has open. */
  partnerOpen: PartnerOpen | null;
  onOpenTile(tileId: string): void;
  onNotify(message: string, entry?: HistoryEntry): void;
}

export function Board(props: BoardProps) {
  const {
    board,
    year,
    tiles,
    types,
    me,
    store,
    viewport,
    places,
    partnerOpen,
    onOpenTile,
    onNotify,
  } = props;
  const columns = buildColumns(board, tiles, types);

  const dropTile = (tileId: string, { columnKey, index }: DropTarget) => {
    const tile = tiles.find(({ id }) => id === tileId);
    const column = columns.find(({ key }) => key === columnKey);
    if (!tile || !column) return;
    const isUnmoved = column.tiles.indexOf(tile) === index;
    if (!isUnmoved) store.update('tiles', tileId, placeTile(board, tile, column, index));
  };
  const { drag, startDrag } = useTileDrag(viewport, dropTile);

  // Stays the same function between renders, so unchanged tiles aren't drawn again.
  const changeTile = useCallback(
    (tileId: string, changes: Changes<'tiles'>) => void store.update('tiles', tileId, changes),
    [store],
  );

  const summarize = (tile: Tile) => {
    const parts = {
      months: monthName(tile.month),
      status: statusName(tile.status),
      activities: typeName(tile, types),
    };
    return Object.entries(parts)
      .filter(([name]) => name !== board)
      .map(([, text]) => text)
      .join(' · ');
  };

  const addType = (name: string) => {
    store.create('activityTypes', {
      id: crypto.randomUUID(),
      year,
      deleted: false,
      name,
      position: lastPosition(types),
    });
  };

  const removeType = ({ id, name }: ActivityType, tileCount: number) => {
    if (tileCount > 0) {
      const tileText = tileCount === 1 ? '1 tile' : `${tileCount} tiles`;
      onNotify(`${name} still has ${tileText}. Delete or move them before removing it.`);
      return;
    }
    onNotify(`Removed ${name}.`, store.update('activityTypes', id, { deleted: true }));
  };

  const renderHeading = ({ title, activityType, tiles: columnTiles }: Column) =>
    activityType ? (
      <EditableHeading
        name={title}
        onRename={(name) => store.update('activityTypes', activityType.id, { name })}
        onRemove={() => removeType(activityType, columnTiles.length)}
      />
    ) : (
      <h2>{title}</h2>
    );

  /** Months show what their tiles add up to. */
  const describeTotal = ({ tiles: columnTiles, value }: Column) => {
    if (board !== 'months' || value === null) return null;
    const cost = sumCosts(columnTiles);
    const minutes = sumDurations(columnTiles);
    const totals = [cost > 0 && formatCost(cost), minutes > 0 && formatHours(minutes)];
    const text = totals.filter(Boolean).join(' · ');
    return text && `Total ${text}`;
  };

  return (
    <div className="board">
      {columns.map((column) => (
        <BoardColumn
          key={column.key}
          columnKey={column.key}
          viewport={viewport}
          shift={places.shiftOf(column.key)}
          onMove={(shift) => places.move(column.key, shift)}
          title={column.title}
          heading={renderHeading(column)}
          note={describeTotal(column)}
          items={column.tiles}
          renderItem={(tile, isDragged) => {
            const openBy = partnerOpen?.id === tile.id ? partnerOpen.person : null;
            return tile.surpriseBy && isHiddenFrom(tile, me) ? (
              <SurpriseCard
                tile={tile}
                planner={tile.surpriseBy}
                when={monthName(tile.month)}
                openBy={openBy}
              />
            ) : (
              <TileCard
                tile={tile}
                summary={summarize(tile)}
                isDragged={isDragged}
                openBy={openBy}
                me={me}
                onOpen={onOpenTile}
                onChange={changeTile}
                onDragStart={startDrag}
              />
            );
          }}
          drag={drag}
          composer={
            <div className="composers">
              <Composer
                label={`Add a tile to ${column.title}`}
                placeholder="What do you want to do?"
                maxLength={MAX_TITLE_LENGTH}
                onAdd={(title) =>
                  store.create('tiles', newTile(title, year, board, column, tiles, me))
                }
              />
              {/* Secret from the first letter: a normal tile shows up for both right away. */}
              <Composer
                label={`Add a surprise to ${column.title}`}
                caption="Surprise"
                icon="gift"
                placeholder="What’s the surprise?"
                maxLength={MAX_TITLE_LENGTH}
                onAdd={(title) =>
                  store.create('tiles', {
                    ...newTile(title, year, board, column, tiles, me),
                    surpriseBy: me,
                  })
                }
              />
            </div>
          }
        />
      ))}
      {board === 'activities' && (
        <div className="new-column" data-canvas-item>
          <Composer
            label="Add an activity type"
            caption="Add type"
            placeholder="Name of the type"
            maxLength={MAX_COLUMN_NAME_LENGTH}
            onAdd={addType}
          />
        </div>
      )}
    </div>
  );
}
