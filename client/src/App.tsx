import { useEffect, useState, useSyncExternalStore } from 'react';
import { api } from './data/api.ts';
import { CursorSharing } from './data/cursorSharing.ts';
import { startLiveUpdates } from './data/liveUpdates.ts';
import type { PlannerStore } from './data/plannerStore.ts';
import { Planner } from './Planner.tsx';
import { SignIn } from './SignIn.tsx';

const LOAD_RETRY_MS = 3_000;

export function App({ store }: { store: PlannerStore }) {
  const view = useSyncExternalStore(store.subscribe, store.getView);
  const [cursors] = useState(() => new CursorSharing());
  const { isLoaded, isSignedOut, loadProblem } = view;
  const isReady = isLoaded && !isSignedOut;

  useEffect(() => {
    void store.refresh();
  }, [store]);

  useEffect(() => {
    if (isLoaded || isSignedOut || !loadProblem) return;
    const timer = setInterval(() => void store.refresh(), LOAD_RETRY_MS);
    return () => clearInterval(timer);
  }, [store, isLoaded, isSignedOut, loadProblem]);

  useEffect(() => {
    if (!isReady) return;
    const connection = startLiveUpdates({
      onConnect: () => void store.refresh(),
      onMessage: (message) => {
        if (message.type === 'cursor') cursors.receive(message);
        else store.handleEvent(message);
      },
      // Finds out whether the session ended or the network did.
      onDisconnect: () => {
        cursors.clear();
        void store.refresh();
      },
    });
    cursors.connect(connection.send);
    return () => {
      cursors.clear();
      connection.stop();
    };
  }, [store, cursors, isReady]);

  useEffect(() => {
    const warnIfUnsaved = (event: BeforeUnloadEvent) => {
      if (store.hasUnsavedChanges) event.preventDefault();
    };
    window.addEventListener('beforeunload', warnIfUnsaved);
    return () => window.removeEventListener('beforeunload', warnIfUnsaved);
  }, [store]);

  if (isSignedOut) return <SignIn onSignedIn={() => store.refresh()} />;
  if (!isLoaded) {
    return (
      <p className="loading" role="status">
        {loadProblem ? `${loadProblem} Trying again…` : 'Opening the planner…'}
      </p>
    );
  }

  const signOut = async () => {
    // If this fails, the refresh shows the connection problem.
    await api.signOut().catch(() => undefined);
    await store.refresh();
  };
  return <Planner store={store} cursors={cursors} view={view} onSignOut={() => void signOut()} />;
}
