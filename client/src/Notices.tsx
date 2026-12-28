import { useEffect } from 'react';
import type { HistoryEntry } from './data/history.ts';
import type { PlannerStore, PlannerView } from './data/plannerStore.ts';

const NOTICE_MS = 8_000;

export interface BoardNotice {
  message: string;
  /** The change that the message offers to undo, if any. */
  entry?: HistoryEntry;
}

interface NoticesProps {
  view: PlannerView;
  store: PlannerStore;
  notice: BoardNotice | null;
  onDismissNotice(): void;
}

/** Messages over the board: save problems, and news about the board, often with an undo. */
export function Notices({ view, store, notice, onDismissNotice }: NoticesProps) {
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(onDismissNotice, NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, onDismissNotice]);

  return (
    <div className="notices">
      {view.saveState === 'retrying' && (
        <p className="notice notice-problem" role="alert">
          Your latest changes aren’t saved yet. They’re kept here and will be sent automatically.
          Keep this tab open.
        </p>
      )}
      {view.refusal && (
        <p className="notice notice-problem" role="alert">
          A change couldn’t be saved: {view.refusal} It’s still shown here so you can copy it.
          <button type="button" className="text-button" onClick={() => store.discardRefused()}>
            Discard it
          </button>
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice.message}
          {notice.entry && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                store.undo(notice.entry);
                onDismissNotice();
              }}
            >
              Undo
            </button>
          )}
        </p>
      )}
    </div>
  );
}
