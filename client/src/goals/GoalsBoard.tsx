import type { Goal, GoalColumn } from '../../../shared/planner.ts';
import { MAX_COLUMN_NAME_LENGTH, MAX_TITLE_LENGTH } from '../../../shared/validation.ts';
import { BoardColumn } from '../board/BoardColumn.tsx';
import { lastPosition } from '../board/boards.ts';
import { EditableHeading } from '../board/EditableHeading.tsx';
import type { ColumnPlaces } from '../board/columnPlaces.ts';
import { useTileDrag, type DropTarget } from '../board/useTileDrag.ts';
import type { Viewport } from '../canvas/viewport.ts';
import type { HistoryEntry } from '../data/history.ts';
import type { PlannerStore } from '../data/plannerStore.ts';
import type { PartnerOpen } from '../data/presence.ts';
import { Composer } from '../ui/Composer.tsx';
import { GoalCard } from './GoalCard.tsx';
import { buildGoalColumns, placeGoal, type GoalColumnView } from './goalColumns.ts';

interface GoalsBoardProps {
  year: number;
  /** This year's goals and their columns. */
  goals: Goal[];
  goalColumns: GoalColumn[];
  store: PlannerStore;
  viewport: Viewport;
  places: ColumnPlaces;
  /** What the other person has open. */
  partnerOpen: PartnerOpen | null;
  onOpenGoal(goalId: string): void;
  onNotify(message: string, entry?: HistoryEntry): void;
}

export function GoalsBoard(props: GoalsBoardProps) {
  const { year, goals, goalColumns, store, viewport, places, partnerOpen, onOpenGoal, onNotify } =
    props;
  const columns = buildGoalColumns(goals, goalColumns);

  const dropGoal = (goalId: string, { columnKey, index }: DropTarget) => {
    const goal = goals.find(({ id }) => id === goalId);
    const target = columns.find(({ key }) => key === columnKey);
    if (!goal || !target || target.goals.indexOf(goal) === index) return;
    store.update('goals', goalId, placeGoal(goal, target, index));
  };
  const { drag, startDrag } = useTileDrag(viewport, dropGoal);

  const addColumn = (name: string) =>
    store.create('goalColumns', {
      id: crypto.randomUUID(),
      year,
      deleted: false,
      name,
      position: lastPosition(goalColumns),
    });

  const addGoal = (title: string, column: GoalColumn | null) =>
    store.create('goals', {
      id: crypto.randomUUID(),
      year,
      deleted: false,
      columnId: column?.id ?? null,
      title,
      notes: '',
      target: null,
      progress: 0,
      done: false,
      position: lastPosition(goals),
    });

  const renderHeading = ({ title, column }: GoalColumnView) =>
    column ? (
      <EditableHeading
        name={title}
        onRename={(name) => store.update('goalColumns', column.id, { name })}
        onRemove={() =>
          onNotify(
            `Removed ${title}. Its goals are kept.`,
            store.update('goalColumns', column.id, { deleted: true }),
          )
        }
      />
    ) : (
      <h2>{title}</h2>
    );

  return (
    <div className="board">
      {columns.map((view) => (
        <BoardColumn
          key={view.key}
          columnKey={view.key}
          viewport={viewport}
          shift={places.shiftOf(view.key)}
          onMove={(shift) => places.move(view.key, shift)}
          title={view.title}
          heading={renderHeading(view)}
          items={view.goals}
          renderItem={(goal, isDragged) => (
            <GoalCard
              goal={goal}
              isDragged={isDragged}
              openBy={partnerOpen?.id === goal.id ? partnerOpen.person : null}
              onOpen={() => onOpenGoal(goal.id)}
              onDragStart={startDrag}
              onChange={(changes) => store.update('goals', goal.id, changes)}
            />
          )}
          drag={drag}
          composer={
            <Composer
              label={`Add a goal to ${view.title}`}
              placeholder="What do you want to achieve?"
              maxLength={MAX_TITLE_LENGTH}
              onAdd={(title) => addGoal(title, view.column)}
            />
          }
        />
      ))}
      <div className="new-column" data-canvas-item>
        <Composer
          label="Add a column"
          caption="Add column"
          placeholder="Name of the column"
          maxLength={MAX_COLUMN_NAME_LENGTH}
          onAdd={addColumn}
        />
      </div>
    </div>
  );
}
