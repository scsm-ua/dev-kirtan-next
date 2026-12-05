import './BookList.scss';
import BookCard from '@/components/home/BookCard/BookCard';
import OtherBooksCard from '@/components/home/BookCard/OtherBooksCard';
import BookListKeyNav from '@/components/home/BookList/BookListKeyNav';
import PrevNextLink from '@/components/song/PrevNextNav/PrevNextLink';
import { getSongbookPath } from '@/other/paths';
import { translate } from '@/other/i18n';
import { compareBooks } from '@/scripts/compareHelpers';

import type { TBooksMap } from '@/types/book';

/**/
type Props = {
  bookId: string;
  booksMap: TBooksMap;
  other?: boolean;
};

// Cards before this index can be on the first screen (one column on a phone, two on a desktop).
const FIRST_LAZY_CARD = 2;

/**
 * The banner of the first card is the LCP element of the page: it loads first.
 * Banners below the first screen wait until the reader scrolls near them.
 */
function getImageLoading(index: number): 'high' | 'lazy' | undefined {
  if (index === 0) return 'high';
  return index >= FIRST_LAZY_CARD ? 'lazy' : undefined;
}

/**
 *
 */
function BookList({ bookId, booksMap, other = false }: Props) {
  const otherBooks = Object.values(booksMap)
    .filter((book) => book.is_legacy && !book.hidden)
    .sort(compareBooks);
  const otherBookThumbnails = otherBooks
    .filter(({ is_legacy }) => typeof is_legacy === 'object' && is_legacy.show_micro_thumbnail_on_main);

  // The cards in their order on screen. The current book is first, even a hidden one.
  const cards = [
    ...(other ? [] : [booksMap[bookId]]),
    ...Object.values(booksMap)
      .filter((book) =>
        other
          ? !!book.is_legacy && !book.hidden
          : book.slug !== bookId && !book.is_legacy && !book.hidden
      )
      .sort(compareBooks)
  ];

  return (
    <div className="BookList">
      <BookListKeyNav />
      <div className="Main__content BookList__content">
        {/* No visible title in the design: the h1 is for screen readers and crawlers. */}
        <h1 className="visually-hidden">
          {other
            ? translate(bookId, 'BOOK_LIST_PAGE.OTHER_SONGBOOKS').replace(/[.…\s]+$/, '')
            : translate(bookId, 'BOOK_LIST_PAGE.SCHEMA.NAME')}
        </h1>
        {other && (
          <div className="BookList__back">
            <PrevNextLink dir="prev" item={{ path: getSongbookPath(bookId), title: translate(bookId, 'BOOK_LIST_PAGE.BACK') }} />
          </div>
        )}
        <ul className="BookList__list">
          {cards.map((book, index) => (
            <BookCard
              bookDescription={book}
              imageLoading={getImageLoading(index)}
              key={book.slug}
              showHidden={!other && index === 0}
            />
          ))}
          {!other && otherBooks.length > 0 && (
            <OtherBooksCard
              bookId={bookId}
              bookIds={otherBookThumbnails.map(({ slug }) => slug)}
              count={otherBooks.length}
            />
          )}
        </ul>
      </div>
    </div>
  );
}

/**/
export default BookList;
