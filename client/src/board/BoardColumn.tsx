import { Fragment, type ReactNode } from 'react';
import { toTranslate } from '../canvas/useFreeDrag.ts';
import type { Point, Viewport } from '../canvas/viewport.ts';
import { SketchBox } from '../ui/SketchBox.tsx';
import { useColumnDrag } from './useColumnDrag.ts';
import type { TileDrag } from './useTileDrag.ts';

interface BoardColumnProps<Item extends { id: string }> {
  columnKey: string;
  title: string;
  heading: ReactNode;
  /** A line under the heading, such as a total. */
  note?: string | null;
  items: Item[];
  renderItem(item: Item, isDragged: boolean): ReactNode;
  drag: TileDrag | null;
  viewport: Viewport;
  /** How far the column sits from its usual spot. */
  shift: Point;
  onMove(shift: Point): void;
  composer: ReactNode;
}

/** A column of tiles or goals that shows where a dragged one would land. */
export function BoardColumn<Item extends { id: string }>(props: BoardColumnProps<Item>) {
  const { columnKey, title, heading, note, items, renderItem, drag, composer } = props;
  const { viewport, shift, onMove } = props;
  const startColumnDrag = useColumnDrag(viewport, shift, onMove);
  const dropIndex = drag?.columnKey === columnKey ? drag.index : null;
  // The drop index doesn't count the dragged item, so find the item it points at.
  const nextItem =
    dropIndex === null ? undefined : items.filter(({ id }) => id !== drag?.tileId)[dropIndex];
  const dropLine = <div className="drop-line" />;

  return (
    <section
      className="column"
      data-canvas-item
      data-column={columnKey}
      data-drop-target={dropIndex !== null || undefined}
      aria-label={title}
      style={{ translate: toTranslate(shift) }}
      onPointerDown={startColumnDrag}
    >
      <SketchBox shape="column" seed={columnKey} />
      <header className="column-header">{heading}</header>
      {note && <p className="column-note">{note}</p>}
      {items.map((item) => (
        <Fragment key={item.id}>
          {item === nextItem && dropLine}
          {renderItem(item, item.id === drag?.tileId)}
        </Fragment>
      ))}
      {dropIndex !== null && !nextItem && dropLine}
      {composer}
    </section>
  );
}
