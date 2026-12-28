import { useEffect, useState } from 'react';
import type { NewsItem } from '../../../shared/planner.ts';
import { api } from '../data/api.ts';
import { describeNews, mergeNews } from './describeNews.ts';

const NO_NEWS: NewsItem[] = [];

/** Collects what the other person did while the planner wasn't on this screen. */
export function useNews() {
  const [news, setNews] = useState(NO_NEWS);

  useEffect(() => {
    let isStopped = false;

    const catchUp = async () => {
      const { items, through } = await api.loadNews();
      if (isStopped || through === 0) return;
      setNews((shown) => mergeNews(shown, items));
      await api.markNewsRead(through);
    };
    const handleVisibility = () => {
      // Whatever happened until now was on screen, so it won't be news later.
      const request = document.hidden ? api.markNewsRead(null) : catchUp();
      // Only a courtesy: after a failure, the news simply comes up next time.
      request.catch(() => undefined);
    };

    if (!document.hidden) handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      isStopped = true;
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return { newsLines: describeNews(news), dismissNews: () => setNews(NO_NEWS) };
}
