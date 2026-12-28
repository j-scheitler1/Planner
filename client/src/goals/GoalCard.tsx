import type { PointerEvent } from 'react';
import type { Changes, Goal, Person } from '../../../shared/planner.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { OpenByTag } from '../ui/OpenByTag.tsx';
import { SketchBox } from '../ui/SketchBox.tsx';

interface GoalCardProps {
  goal: Goal;
  isDragged: boolean;
  /** The other person, while they have this goal open. */
  openBy: Person | null;
  onOpen(): void;
  onDragStart(event: PointerEvent<HTMLElement>, goalId: string): void;
  onChange(changes: Changes<'goals'>): void;
}

export function GoalCard({
  goal,
  isDragged,
  openBy,
  onOpen,
  onDragStart,
  onChange,
}: GoalCardProps) {
  const { title, notes, target, progress, done } = goal;
  const isAchieved = target === null ? done : progress >= target;

  return (
    <article
      className="goal"
      data-tile={goal.id}
      data-achieved={isAchieved || undefined}
      data-dragged={isDragged || undefined}
      data-open-by={openBy ?? undefined}
      onPointerDown={(event) => onDragStart(event, goal.id)}
    >
      <SketchBox shape="tile" seed={goal.id} />
      <OpenByTag person={openBy} />
      <button type="button" className="goal-open" onClick={onOpen}>
        <span className="tile-title">{title}</span>
        {notes && <span className="goal-notes">{notes}</span>}
      </button>
      {target === null ? (
        <label className="goal-done">
          <input
            type="checkbox"
            checked={done}
            onChange={(event) => onChange({ done: event.target.checked })}
          />
          Done
        </label>
      ) : (
        <div className="goal-progress">
          <progress value={progress} max={target} aria-label={`Progress on ${title}`} />
          <IconButton
            icon="minus"
            label={`Lower the count for ${title}`}
            disabled={progress === 0}
            onClick={() => onChange({ progress: progress - 1 })}
          />
          <span>
            {progress} of {target}
          </span>
          <IconButton
            icon="plus"
            label={`Raise the count for ${title}`}
            onClick={() => onChange({ progress: progress + 1 })}
          />
        </div>
      )}
    </article>
  );
}
