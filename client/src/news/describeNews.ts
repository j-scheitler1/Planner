import type { NewsItem, NewsKind } from '../../../shared/planner.ts';

export interface NewsLine {
  key: string;
  /** Such as "Added", followed by the titles of the items, if any. */
  text: string;
  items: NewsItem[];
  hiddenCount: number;
}

const MAX_TITLES = 4;

/** In the order they are told, the most exciting first. */
const KIND_TEXTS: [NewsKind, string][] = [
  ['revealed', '🎁 Revealed a surprise:'],
  ['added', 'Added'],
  ['hearted', 'Hearted'],
  ['completed', '🎉 Completed'],
  ['moved', 'Moved'],
  ['edited', 'Edited'],
  ['deleted', 'Deleted'],
];

export function describeNews(news: NewsItem[]): NewsLine[] {
  const lines: NewsLine[] = [];
  const surpriseCount = news.filter(({ kind }) => kind === 'surprised').length;
  if (surpriseCount > 0) {
    const what = surpriseCount === 1 ? 'a surprise' : `${surpriseCount} surprises`;
    lines.push({ key: 'surprised', text: `🎁 Planned ${what} for you`, items: [], hiddenCount: 0 });
  }
  for (const [kind, text] of KIND_TEXTS) {
    const items = news.filter((item) => item.kind === kind && item.title !== null);
    if (items.length === 0) continue;
    const shown = items.slice(0, MAX_TITLES);
    lines.push({ key: kind, text, items: shown, hiddenCount: items.length - shown.length });
  }
  const stickerCount = news.filter(
    ({ kind, collection }) => kind === 'added' && collection === 'stickers',
  ).length;
  if (stickerCount > 0) {
    const what = stickerCount === 1 ? 'a sticker' : `${stickerCount} stickers`;
    lines.push({ key: 'stickers', text: `Put up ${what}`, items: [], hiddenCount: 0 });
  }
  return lines;
}

/** Adds news that arrived while earlier news is still on screen. */
export function mergeNews(shown: NewsItem[], arrived: NewsItem[]): NewsItem[] {
  const keyOf = ({ id, kind }: NewsItem) => `${id}/${kind}`;
  return [...new Map([...shown, ...arrived].map((item) => [keyOf(item), item])).values()];
}
