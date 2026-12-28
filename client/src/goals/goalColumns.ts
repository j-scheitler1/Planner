import type { Changes, Goal, GoalColumn } from '../../../shared/planner.ts';
import { positionAt, sortByPosition } from '../board/boards.ts';

export interface GoalColumnView {
  key: string;
  title: string;
  goals: Goal[];
  /** Null for goals that aren't in a column. */
  column: GoalColumn | null;
}

interface BuildOptions {
  alwaysShowNoColumn?: boolean;
}

/** The columns of the Goals page with their goals in order. Expects one year's records. */
export function buildGoalColumns(
  goals: Goal[],
  columns: GoalColumn[],
  { alwaysShowNoColumn = false }: BuildOptions = {},
): GoalColumnView[] {
  const sortedGoals = sortByPosition(goals);
  const views: GoalColumnView[] = sortByPosition(columns).map((column) => ({
    key: column.id,
    title: column.name,
    goals: sortedGoals.filter(({ columnId }) => columnId === column.id),
    column,
  }));
  const columnIds = new Set(columns.map(({ id }) => id));
  const looseGoals = sortedGoals.filter(({ columnId }) => !columnId || !columnIds.has(columnId));
  // Shown on an empty page too, so that a goal can be added before any column.
  if (alwaysShowNoColumn || looseGoals.length > 0 || columns.length === 0) {
    views.push({ key: 'no-column', title: 'No column yet', goals: looseGoals, column: null });
  }
  return views;
}

/** The changes that put a goal at an index of a column, counted without the goal itself. */
export function placeGoal(goal: Goal, target: GoalColumnView, index: number): Changes<'goals'> {
  const positions = target.goals.filter(({ id }) => id !== goal.id).map(({ position }) => position);
  return { columnId: target.column?.id ?? null, position: positionAt(positions, index) };
}
