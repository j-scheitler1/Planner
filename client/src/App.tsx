import { useEffect, useState, useSyncExternalStore } from 'react';
import { api } from './data/api.ts';
import { Presence } from './data/presence.ts';
import { startLiveUpdates } from './data/liveUpdates.ts';
import type { PlannerStore } from './data/plannerStore.ts';
import { Planner } from './Planner.tsx';
import { SignIn } from './SignIn.tsx';

const LOAD_RETRY_MS = 3_000;

export function App({ store }: { store: PlannerStore }) {
  const view = useSyncExternalStore(store.subscribe, store.getView);
  const [presence] = useState(() => new Presence());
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
      onConnect: () => {
        presence.announce();
        void store.refresh();
      },
      onMessage: (message) => {
        if ('person' in message) presence.receive(message);
        else store.handleEvent(message);
      },
      // Finds out whether the session ended or the network did.
      onDisconnect: () => {
        presence.clear();
        void store.refresh();
      },
    });
    presence.connect(connection.send);
    return () => {
      presence.clear();
      connection.stop();
    };
  }, [store, presence, isReady]);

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
  return <Planner store={store} presence={presence} view={view} onSignOut={() => void signOut()} />;
}
