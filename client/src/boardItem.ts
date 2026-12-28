/** A tile or goal to go to, in any year. */
export interface BoardItem {
  collection: 'tiles' | 'goals';
  id: string;
  year: number;
}
