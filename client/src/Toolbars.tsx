import { useSyncExternalStore } from 'react';
import { PAGE_NAMES, REACTIONS, type PageName, type ReactionId } from '../../shared/planner.ts';
import type { Viewport } from './canvas/viewport.ts';
import type { PlannerStore, PlannerView } from './data/plannerStore.ts';
import { STICKER_TRAY_ID } from './stickers/StickerTray.tsx';
import { IconButton } from './ui/IconButton.tsx';
import { useTheme } from './ui/useTheme.ts';

const PAGE_TITLES: Record<PageName, string> = {
  months: 'Months',
  status: 'Status',
  activities: 'Activities',
  goals: 'Goals',
};
const ZOOM_STEP = 1.2;
const START_NEXT_YEAR = 'start';

interface MainToolbarProps {
  years: number[];
  year: number;
  page: PageName;
  onGoTo(year: number, page: PageName): void;
  onStartYear(): void;
}

export function MainToolbar({ years, year, page, onGoTo, onStartYear }: MainToolbarProps) {
  return (
    <nav className="toolbar toolbar-main" aria-label="Pages">
      <select
        aria-label="Year"
        value={year}
        onChange={({ target }) => {
          if (target.value === START_NEXT_YEAR) onStartYear();
          else onGoTo(Number(target.value), page);
        }}
      >
        {years.map((option) => (
          <option key={option}>{option}</option>
        ))}
        <option value={START_NEXT_YEAR}>Start {years.at(-1)! + 1}…</option>
      </select>
      {PAGE_NAMES.map((name) => (
        <button
          key={name}
          type="button"
          className="page-button"
          aria-current={name === page ? 'page' : undefined}
          onClick={() => onGoTo(year, name)}
        >
          {PAGE_TITLES[name]}
        </button>
      ))}
    </nav>
  );
}

interface ViewToolbarProps {
  viewport: Viewport;
  store: PlannerStore;
  canUndo: boolean;
  canRedo: boolean;
  /** Puts the columns back in a row, or null when none have been moved. */
  onLineUp: (() => void) | null;
}

export function ViewToolbar({ viewport, store, canUndo, canRedo, onLineUp }: ViewToolbarProps) {
  const zoom = useSyncExternalStore(viewport.subscribe, viewport.getZoom);
  return (
    <div className="toolbar toolbar-view" role="group" aria-label="View and history">
      <IconButton
        icon="minus"
        className="zoom-button"
        label="Zoom out"
        onClick={() => viewport.zoomBy(1 / ZOOM_STEP)}
      />
      <span className="zoom-level">{Math.round(zoom * 100)}%</span>
      <IconButton
        icon="plus"
        className="zoom-button"
        label="Zoom in"
        onClick={() => viewport.zoomBy(ZOOM_STEP)}
      />
      <IconButton icon="fit" label="Fit the whole board" onClick={() => viewport.fit()} />
      {onLineUp && <IconButton icon="columns" label="Line up the columns" onClick={onLineUp} />}
      <IconButton icon="undo" label="Undo" disabled={!canUndo} onClick={() => store.undo()} />
      <IconButton icon="redo" label="Redo" disabled={!canRedo} onClick={() => store.redo()} />
    </div>
  );
}

export function ReactionToolbar({ onReact }: { onReact(reaction: ReactionId): void }) {
  return (
    <div className="toolbar toolbar-reactions" role="group" aria-label="Reactions">
      {REACTIONS.map(({ id, emoji }, index) => (
        <button
          key={id}
          type="button"
          className="icon-button"
          title={`Send ${emoji} (or press ${index + 1} to send it from your cursor)`}
          onClick={() => onReact(id)}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

interface AccountToolbarProps {
  view: PlannerView;
  onSearch(): void;
  onSignOut(): void;
}

export function AccountToolbar({ view, onSearch, onSignOut }: AccountToolbarProps) {
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="toolbar toolbar-account" role="group" aria-label="Account">
      <span className="save-state" role="status">
        {describeConnection(view)}
      </span>
      <IconButton icon="search" label="Search (or press /)" onClick={onSearch} />
      <IconButton icon="sticker" label="Add a sticker" popoverTarget={STICKER_TRAY_ID} />
      <IconButton
        icon={theme === 'light' ? 'moon' : 'sun'}
        label={theme === 'light' ? 'Use dark mode' : 'Use light mode'}
        onClick={toggleTheme}
      />
      <IconButton icon="signOut" label="Sign out" onClick={onSignOut} />
    </div>
  );
}

function describeConnection({ saveState, loadProblem }: PlannerView): string {
  if (saveState === 'saving') return 'Saving…';
  if (saveState === 'retrying') return 'Not saved';
  return loadProblem ? 'Offline' : 'Saved';
}
