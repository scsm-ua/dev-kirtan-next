import './AuthorSongs.scss';
import ContentItem from '@/components/contents/ContentItem';

import type { TRowTrack } from '@/components/contents/getRowTracks';
import type { TContentItem, TListItem } from '@/types/common';

/**/
type Props = {
  bookId: string;
  /** The list is sorted by title: a row shows the title. */
  byTitle?: boolean;
  items: Array<TContentItem>;
  /** Recordings of the songs, by song slug: these rows get a play button. */
  rowTracks?: Map<string, TRowTrack>;
};

/**
 * Songs of one author: the rows of the contents (`ContentItem`), in the order
 * given. A row shows what the list is sorted by:
 *
 *   by first line (default) → the first line
 *   by title                → the title
 */
function AuthorSongs({ bookId, byTitle = false, items, rowTracks }: Props) {
  return (
    <ul className="AuthorSongs">
      {items.map((item) => (
        <ContentItem
          bookId={bookId}
          item={byTitle ? item : byFirstLine(item)}
          key={item.id}
          track={rowTracks?.get(item.id)}
        />
      ))}
    </ul>
  );
}

/** Page data keeps the title and the first line as they are: the head and JSON-LD read them. */
function byFirstLine(item: TContentItem): TListItem {
  return { ...item, title: item.aliasName || item.title };
}

/**/
export default AuthorSongs;
