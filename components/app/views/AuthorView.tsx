'use client';
import '@/styles/index-page.scss';

import { useContext, useEffect, useMemo, useState } from 'react';

import AuthorHeader from '@/components/authors/AuthorHeader';
import AuthorSongs from '@/components/authors/AuthorSongs';
import AuthorSort from '@/components/authors/AuthorSort';
import BookDescription from '@/components/common/BookDescription/BookDescription';
import { getRowTracks } from '@/components/contents/getRowTracks';
import { playerManager } from '@/other/player/PlayerManager';
import { PagePathContext } from '@/other/router/pagePath';
import { compareFirstLines } from '@/scripts/compareHelpers';

import type { TViewProps } from '@/components/app/views/types';
import type { TRowTrack } from '@/components/contents/getRowTracks';
import type { TContentItem } from '@/types/common';

/** What the page of the playing playlist looked like (`PlayerManager.getPlaylistView`). */
type TAuthorPageView = { byTitle: boolean };

/**
 * Songs of one author: the name, the switch of the order, then the list. The
 * page data has the songs by first line, as the static HTML shows them; the
 * order by title is sorted here. The order is not stored: the view mounts
 * fresh for every page, by first line. One exception: the page whose songs are
 * the playing playlist comes back in the order the playlist has.
 */
function AuthorView({ extras, page }: TViewProps<'author'>) {
  const { author, book } = page.data;
  const { bookId } = page.route;
  const path = useContext(PagePathContext) ?? '';
  const [byTitle, setByTitle] = useState(
    () => (playerManager.getPlaylistView(path) as TAuthorPageView | null)?.byTitle ?? false
  );
  const [picked, setPicked] = useState(false);
  const items = useMemo(
    () => (byTitle ? sortByTitle(author.items) : author.items),
    [author.items, byTitle]
  );
  // Marked in the order of the page data, so the row that owns a player does not change with the sort.
  const rowTracks = useMemo(() => {
    const [row] = getRowTracks([author.items]);
    const byId = new Map<string, TRowTrack>();
    author.items.forEach((item, index) => row[index] && byId.set(item.id, row[index]));
    return byId;
  }, [author.items]);

  // The manager keeps the order with the playlist played from this page. Then the dock: the
  // rows have new names, and prev/next follow the new order on the page of the playlist.
  useEffect(() => {
    playerManager.setPageView(path, { byTitle } satisfies TAuthorPageView);
    playerManager.refresh();
  }, [path, byTitle]);

  const handleSort = (value: boolean) => {
    setByTitle(value);
    setPicked(true);
  };

  return (
    <div className="Main__container Authors">
      <div className="IndexPage__title">
        <BookDescription bookDescription={book} />
      </div>

      <div className="Main__content">
        <AuthorHeader bookId={bookId} name={author.name} />
        <AuthorSort
          animated={picked}
          bookId={bookId}
          byTitle={byTitle}
          onChange={handleSort}
        />
        <AuthorSongs bookId={bookId} byTitle={byTitle} items={items} rowTracks={rowTracks} />
      </div>

      {extras}
    </div>
  );
}

/** Stable: songs with one title keep the order by first line. */
function sortByTitle(items: Array<TContentItem>): Array<TContentItem> {
  return [...items].sort((a, b) => compareFirstLines(a.title, b.title));
}

/**/
export default AuthorView;
