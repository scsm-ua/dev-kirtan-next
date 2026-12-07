import { getBookAuthors } from '@/lib/authors';
import { hasAuthorPages, pickBook } from '@/lib/books';
import { getAuthorsPageMeta } from '@/other/metadata/getAuthorsPageMeta';
import LdJson from '@/other/metadata/LdJson';
import { SONGBOOK_PAGE } from '@/other/paths';
import { ROUTE_KIND } from '@/other/router/routes';
import { BOOK_KEYS } from '@/types/book';

import type { TServerRoute } from '@/lib/pageData/routes/types';
import type { TAuthorRow } from '@/types/pageData';

/**
 * Authors: `/<bookId>/authors/`. Only a book with author pages has it: the
 * page lists the authors that have a page (`no_authors_page` in
 * `source/songbooks.json`).
 */
export const authorsRoute: TServerRoute<'authors'> = {
  jsonLd: ({ route }) => <LdJson bookId={route.bookId} page={SONGBOOK_PAGE.AUTHORS} pageKey="AUTHORS_PAGE" />,

  list: (bookId) => (hasAuthorPages(bookId) ? [{ kind: ROUTE_KIND.AUTHORS, bookId }] : []),

  async load({ bookId }, book) {
    if (!hasAuthorPages(bookId)) return null;

    return { data: { book: pickBook(book, BOOK_KEYS.HEAD), ...getAuthorsData(bookId) }, kind: ROUTE_KIND.AUTHORS };
  },

  meta: ({ bookId }) => getAuthorsPageMeta({ params: Promise.resolve({ bookId }) }),

  sitemap: true
};

/**
 * The rows of the all-authors page: the authors that have a page
 * (`lib/authors.ts`), in the order of the book, each with the number of its
 * songs. No songs: they are in the data of the page of the author. The songs
 * without an author are not here: they are on the author page with the id
 * `unknown` (`getBookAuthor`).
 */
export function getAuthorsData(bookId: string): { authors: Array<TAuthorRow> } {
  return {
    authors: getBookAuthors(bookId).map(({ id, items, name }) => ({ count: items.length, id, name }))
  };
}
