import './ContentGroup.scss';
import ContentItem from '@/components/contents/ContentItem';
import GroupTitle from '@/components/contents/GroupTitle';

import type { ReactNode } from 'react';
import type { TRowTrack } from '@/components/contents/getRowTracks';
import type { TListItem } from '@/types/common';

/**/
type Props<T> = {
  bookId: string;
  group: { name?: string; items: Array<T> };
  renderItem?: (item: T, index: number) => ReactNode;
  /** Recordings of the rows, in the order of `group.items` (`getRowTracks`). */
  rowTracks?: Array<TRowTrack | undefined>;
};

/**
 *
 */
function ContentGroup<T = TListItem>({ bookId, group, renderItem, rowTracks }: Props<T>) {
  const id = group.name ? `section-${group.name}` : undefined;

  return (
    <li className="ContentGroup" id={id}>
      {group.name ? (
        <header className="ContentGroup__header">
          <h2 className="ContentGroup__title">
            <GroupTitle title={group.name} />
          </h2>
        </header>
      ) : (
        <header className="ContentGroup__header--empty" />
      )}

      <ul className="ContentGroup__list">
        {group.items.map((item: T, index: number) =>
          renderItem ? (
            renderItem(item, index)
          ) : (
            <ContentItem
              bookId={bookId}
              item={item as TListItem}
              key={`${bookId}-${index}`}
              track={rowTracks?.[index]}
            />
          )
        )}
      </ul>
    </li>
  );
}

/**/
export default ContentGroup;
