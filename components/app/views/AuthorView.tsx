'use client';
import '@/styles/index-page.scss';

import { useMemo, useState } from 'react';

import AuthorHeader from '@/components/authors/AuthorHeader';
import AuthorSongs from '@/components/authors/AuthorSongs';
import AuthorSort from '@/components/authors/AuthorSort';
import BookDescription from '@/components/common/BookDescription/BookDescription';
import { compareFirstLines } from '@/scripts/compareHelpers';

import type { TViewProps } from '@/components/app/views/types';
import type { TContentItem } from '@/types/common';

/**
 * Songs of one author: the name, the switch of the order, then the list. The
 * page data has the songs by first line, as the static HTML shows them; the
 * order by title is sorted here. The order is not stored: the view mounts
 * fresh for every page, by first line.
 */
function AuthorView({ extras, page }: TViewProps<'author'>) {
  const { author, book } = page.data;
  const { bookId } = page.route;
  const [byTitle, setByTitle] = useState(false);
  const [picked, setPicked] = useState(false);
  const items = useMemo(
    () => (byTitle ? sortByTitle(author.items) : author.items),
    [author.items, byTitle]
  );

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
        <AuthorSongs bookId={bookId} byTitle={byTitle} items={items} />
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
