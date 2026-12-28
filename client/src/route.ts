import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { PAGE_NAMES, type PageName } from '../../shared/planner.ts';

export interface Route {
  /** Null when the address doesn't say, or names something that isn't a year. */
  year: number | null;
  page: PageName;
}

function parseRoute(path: string): Route {
  const [, year = '', page] = path.split('/');
  return {
    year: /^\d{4}$/.test(year) ? Number(year) : null,
    page: PAGE_NAMES.find((name) => name === page) ?? 'months',
  };
}

function subscribe(listener: () => void): () => void {
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
}

/** Keeps the year and page in the address, such as /2027/months. */
export function useRoute() {
  const path = useSyncExternalStore(subscribe, () => window.location.pathname);
  const route = useMemo(() => parseRoute(path), [path]);
  const goTo = useCallback((year: number, page: PageName) => {
    window.history.pushState(null, '', `/${year}/${page}`);
    // Browsers only announce back and forward, so announce this change too.
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, []);
  return { route, goTo };
}
