import './AuthorSongs.scss';
import ContentItem from '@/components/contents/ContentItem';

import type { TContentItem } from '@/types/common';

/**/
type Props = {
  bookId: string;
  /** The list is sorted by title: a row shows the title. */
  byTitle?: boolean;
  items: Array<TContentItem>;
};

/**
 * Songs of one author: the rows of the contents (`ContentItem`), in the order
 * given. A row shows what the list is sorted by and has the other
 * name of the song as its tooltip:
 *
 *   by first line (default) → the first line; the title is the tooltip
 *   by title                → the title; the first line is the tooltip
 */
function AuthorSongs({ bookId, byTitle = false, items }: Props) {
  return (
    <ul className="AuthorSongs">
      {items.map((item) => (
        <ContentItem bookId={bookId} item={byTitle ? item : byFirstLine(item)} key={item.id} />
      ))}
    </ul>
  );
}

/** Page data keeps the title and the first line as they are: the head and JSON-LD read them. */
function byFirstLine(item: TContentItem): TContentItem {
  return { ...item, title: item.aliasName || item.title, aliasName: item.title };
}

/**/
export default AuthorSongs;
