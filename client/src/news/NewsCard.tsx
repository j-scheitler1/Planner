import { Fragment } from 'react';
import type { NewsItem, Person } from '../../../shared/planner.ts';
import type { BoardItem } from '../boardItem.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { personName } from '../ui/personName.ts';
import type { NewsLine } from './describeNews.ts';

interface NewsCardProps {
  lines: NewsLine[];
  partner: Person;
  onShow(item: BoardItem): void;
  onClose(): void;
}

export function NewsCard({ lines, partner, onShow, onClose }: NewsCardProps) {
  if (lines.length === 0) return null;
  return (
    <section className="news" aria-label="While you were away" data-person={partner}>
      <IconButton icon="close" label="Close the news" onClick={onClose} />
      <h2>While you were away</h2>
      <span className="person-tag">{personName(partner)}</span>
      <ul>
        {lines.map(({ key, text, items, hiddenCount }) => (
          <li key={key}>
            {text}{' '}
            {items.map((item, index) => (
              <Fragment key={item.id}>
                {index > 0 && ', '}
                <NewsTitle item={item} onShow={onShow} />
              </Fragment>
            ))}
            {hiddenCount > 0 && ` and ${hiddenCount} more`}
          </li>
        ))}
      </ul>
    </section>
  );
}

function NewsTitle({ item, onShow }: { item: NewsItem; onShow(item: BoardItem): void }) {
  const { collection, id, year, title, kind } = item;
  if (kind === 'deleted' || collection === 'stickers') return title;
  return (
    <button
      type="button"
      className="text-button news-title"
      onClick={() => onShow({ collection, id, year })}
    >
      {title}
    </button>
  );
}
