import type { Goal, Tile } from '../../../shared/planner.ts';

export interface FoundItem {
  collection: 'tiles' | 'goals';
  item: Tile | Goal;
}

/** Finds the tiles and goals of every year that contain all the words, best matches first. */
export function findItems(text: string, tiles: Tile[], goals: Goal[]): FoundItem[] {
  const words = simplify(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const hasAllWords = (value: string) => {
    const simplified = simplify(value);
    return words.every((word) => simplified.includes(word));
  };
  const candidates: FoundItem[] = [
    ...tiles.map((item) => ({ collection: 'tiles' as const, item })),
    ...goals.map((item) => ({ collection: 'goals' as const, item })),
  ];
  const isTitleMatch = ({ item }: FoundItem) => hasAllWords(item.title);
  return candidates
    .filter(({ item }) => hasAllWords(`${item.title} ${item.notes}`))
    .toSorted(
      (a, b) =>
        Number(isTitleMatch(b)) - Number(isTitleMatch(a)) ||
        b.item.year - a.item.year ||
        a.item.title.localeCompare(b.item.title),
    );
}

/** Ignores capitals and accents, so that "cafe" finds "Café". */
function simplify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}
