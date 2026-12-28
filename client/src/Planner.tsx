import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  isHiddenFrom,
  otherPerson,
  type PageName,
  type StickerName,
} from '../../shared/planner.ts';
import { Board } from './board/Board.tsx';
import type { BoardName } from './board/boards.ts';
import type { BoardItem } from './boardItem.ts';
import { createColumnPlaces } from './board/columnPlaces.ts';
import { Canvas } from './canvas/Canvas.tsx';
import { Viewport } from './canvas/viewport.ts';
import { PartnerCursor } from './canvas/PartnerCursor.tsx';
import { ReactionLayer } from './canvas/ReactionLayer.tsx';
import { usePointerSharing } from './canvas/usePointerSharing.ts';
import { useConfetti } from './canvas/useConfetti.ts';
import type { Presence } from './data/presence.ts';
import type { HistoryEntry } from './data/history.ts';
import type { PlannerStore, PlannerView } from './data/plannerStore.ts';
import { NewYearDialog } from './details/NewYearDialog.tsx';
import { TileDetails } from './details/TileDetails.tsx';
import { GoalDetails } from './goals/GoalDetails.tsx';
import { GoalsBoard } from './goals/GoalsBoard.tsx';
import { NewsCard } from './news/NewsCard.tsx';
import { useNews } from './news/useNews.ts';
import { Notices, type BoardNotice } from './Notices.tsx';
import { useRoute } from './route.ts';
import { SearchDialog } from './search/SearchDialog.tsx';
import { StickerLayer } from './stickers/StickerLayer.tsx';
import { StickerTray } from './stickers/StickerTray.tsx';
import { AccountToolbar, MainToolbar, ReactionToolbar, ViewToolbar } from './Toolbars.tsx';
import { useSpotlight } from './useSpotlight.ts';

interface PlannerProps {
  store: PlannerStore;
  presence: Presence;
  view: PlannerView;
  onSignOut(): void;
}

type OpenDialog = { kind: 'tile' | 'goal'; id: string } | { kind: 'newYear' | 'search' } | null;

export function Planner({ store, presence, view, onSignOut }: PlannerProps) {
  const { route, goTo } = useRoute();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [notice, setNotice] = useState<BoardNotice | null>(null);
  const { page } = route;
  const latestYear = view.years.at(-1)!;
  const year = view.years.find((known) => known === route.year) ?? latestYear;
  const viewport = useViewport(year, page);
  useUndoKeys(store);
  const openSearch = useCallback(() => setDialog({ kind: 'search' }), []);
  useSearchKeys(openSearch);
  const spotlight = useSpotlight(viewport);
  const { newsLines, dismissNews } = useNews();
  useConfetti(view.tiles);
  const react = usePointerSharing(presence, viewport, year, page);
  const partnerOpen = useSyncExternalStore(presence.subscribe, presence.getPartnerOpen);

  const tiles = useMemo(() => view.tiles.filter((tile) => tile.year === year), [view.tiles, year]);
  const types = useMemo(
    () => view.activityTypes.filter((type) => type.year === year),
    [view.activityTypes, year],
  );
  const goals = view.goals.filter((goal) => goal.year === year);
  const places = createColumnPlaces(store, view.columnPlaces, year, page);
  const goalColumns = view.goalColumns.filter((column) => column.year === year);

  const openTileDetails = useCallback((id: string) => setDialog({ kind: 'tile', id }), []);
  const closeDialog = () => setDialog(null);
  const dismissNotice = useCallback(() => setNotice(null), []);
  const showNotice = (message: string, entry?: HistoryEntry) => setNotice({ message, entry });

  const stickers = view.stickers.filter((item) => item.year === year && item.page === page);
  const addSticker = (name: StickerName) => {
    const middle = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const { x, y } = viewport.toBoard(middle);
    store.create('stickers', { id: crypto.randomUUID(), year, deleted: false, page, name, x, y });
  };
  const removeSticker = (id: string) =>
    showNotice('Removed the sticker.', store.update('stickers', id, { deleted: true }));

  const showItem = ({ collection, id, year: itemYear }: BoardItem) => {
    const tilePage = page === 'goals' ? 'months' : page;
    goTo(itemYear, collection === 'goals' ? 'goals' : tilePage);
    closeDialog();
    spotlight(id);
  };

  // Undefined once deleted or made a surprise, even by the other person, which closes the details.
  const openTile =
    dialog?.kind === 'tile' &&
    tiles.find((tile) => tile.id === dialog.id && !isHiddenFrom(tile, view.me));
  const openGoal = dialog?.kind === 'goal' && goals.find(({ id }) => id === dialog.id);

  const openId = (openTile && openTile.id) || (openGoal && openGoal.id) || null;
  useEffect(() => presence.shareOpen(openId), [presence, openId]);
  const alsoOpenBy = openId !== null && partnerOpen?.id === openId ? partnerOpen.person : null;

  return (
    <>
      <Canvas key={`${year}/${page}`} viewport={viewport}>
        {page === 'goals' ? (
          <GoalsBoard
            year={year}
            goals={goals}
            goalColumns={goalColumns}
            store={store}
            viewport={viewport}
            places={places}
            partnerOpen={partnerOpen}
            onNotify={showNotice}
            onOpenGoal={(id) => setDialog({ kind: 'goal', id })}
          />
        ) : (
          <Board
            board={page}
            year={year}
            tiles={tiles}
            types={types}
            me={view.me}
            store={store}
            viewport={viewport}
            places={places}
            partnerOpen={partnerOpen}
            onOpenTile={openTileDetails}
            onNotify={showNotice}
          />
        )}
        <StickerLayer
          stickers={stickers}
          viewport={viewport}
          onMove={(id, { x, y }) => store.update('stickers', id, { x, y })}
          onRemove={removeSticker}
        />
        <PartnerCursor presence={presence} viewport={viewport} year={year} page={page} />
        <ReactionLayer presence={presence} viewport={viewport} year={year} page={page} />
      </Canvas>

      <MainToolbar
        years={view.years}
        year={year}
        page={page}
        onGoTo={goTo}
        onStartYear={() => setDialog({ kind: 'newYear' })}
      />
      <ViewToolbar
        viewport={viewport}
        store={store}
        canUndo={view.canUndo}
        canRedo={view.canRedo}
        onLineUp={places.lineUp}
      />
      <ReactionToolbar onReact={react} />
      <AccountToolbar view={view} onSearch={openSearch} onSignOut={onSignOut} />
      <StickerTray onAdd={addSticker} />
      {view.me && (
        <NewsCard
          lines={newsLines}
          partner={otherPerson(view.me)}
          onShow={showItem}
          onClose={dismissNews}
        />
      )}
      <Notices view={view} store={store} notice={notice} onDismissNotice={dismissNotice} />

      {openTile && (
        <TileDetails
          key={openTile.id}
          tile={openTile}
          alsoOpenBy={alsoOpenBy}
          me={view.me}
          board={page as BoardName}
          tiles={tiles}
          types={types}
          onChange={(changes, options) => store.update('tiles', openTile.id, changes, options)}
          onDelete={() => {
            const entry = store.update('tiles', openTile.id, { deleted: true });
            showNotice(`Deleted “${openTile.title}”.`, entry);
            closeDialog();
          }}
          onClose={closeDialog}
        />
      )}
      {openGoal && (
        <GoalDetails
          key={openGoal.id}
          goal={openGoal}
          alsoOpenBy={alsoOpenBy}
          goals={goals}
          goalColumns={goalColumns}
          onChange={(changes, options) => store.update('goals', openGoal.id, changes, options)}
          onDelete={() => {
            const entry = store.update('goals', openGoal.id, { deleted: true });
            showNotice(`Deleted “${openGoal.title}”.`, entry);
            closeDialog();
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'search' && (
        <SearchDialog
          tiles={view.tiles}
          goals={view.goals}
          onShow={showItem}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'newYear' && (
        <NewYearDialog
          previousYear={latestYear}
          tiles={view.tiles.filter(
            (tile) => tile.year === latestYear && !isHiddenFrom(tile, view.me),
          )}
          types={view.activityTypes.filter((type) => type.year === latestYear)}
          onStarted={(newYear) => {
            closeDialog();
            void store.refresh().then(() => goTo(newYear, page));
          }}
          onClose={closeDialog}
        />
      )}
    </>
  );
}

/** Each page of each year remembers its own spot and zoom. */
function useViewport(year: number, page: PageName): Viewport {
  const [viewports] = useState(() => new Map<string, Viewport>());
  const key = `${year}/${page}`;
  if (!viewports.has(key)) viewports.set(key, new Viewport());
  return viewports.get(key)!;
}

function useUndoKeys(store: PlannerStore): void {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      // Text boxes have their own undo, and a dialog covers the board.
      const isBusy = (event.target as Element).closest?.('input, textarea, select, dialog');
      if (isBusy || !(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      const isRedo = key === 'y' || (key === 'z' && event.shiftKey);
      if (!isRedo && key !== 'z') return;
      event.preventDefault();
      if (isRedo) store.redo();
      else store.undo();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [store]);
}

/** Opens the search with /, or with Ctrl or Cmd and K. */
function useSearchKeys(onSearch: () => void): void {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const isBusy = (event.target as Element).closest?.('input, textarea, select, dialog');
      const isModified = event.ctrlKey || event.metaKey;
      const isSearchKey = isModified ? event.key.toLowerCase() === 'k' : event.key === '/';
      if (isBusy || !isSearchKey) return;
      event.preventDefault();
      onSearch();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onSearch]);
}
