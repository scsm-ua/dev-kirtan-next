import { getBookAuthor, getBookAuthors } from '@/lib/authors';
import { hasAuthorPages, pickBook } from '@/lib/books';
import { getAuthorPageMeta } from '@/other/metadata/getAuthorPageMeta';
import LdJsonAuthor from '@/other/metadata/LdJsonAuthor';
import { UNKNOWN_AUTHOR_ID } from '@/other/paths';
import { ROUTE_KIND } from '@/other/router/routes';
import { BOOK_KEYS } from '@/types/book';

import type { TServerRoute } from '@/lib/pageData/routes/types';

/**
 * Songs of one author: `/<bookId>/authors/<authorId>/`. A page per author
 * that `source/authors.json` knows for the book; a book with the
 * `no_authors_page` setting has none.
 *
 * One more page has the id `unknown`: the songs without an author. A hidden
 * page for the editors: `noindex`, not in the sitemap, no JSON-LD, and no link
 * leads to it (the Shift+A hotkey does). Every book with author pages has it,
 * also when all its songs have an author, so the hotkey never ends on a 404
 * there.
 */
export const authorRoute: TServerRoute<'author'> = {
  jsonLd: ({ data: { author }, route }) =>
    author.id === UNKNOWN_AUTHOR_ID ? null : <LdJsonAuthor author={author} bookId={route.bookId} />,

  list: (bookId) =>
    [...getBookAuthors(bookId).map((author) => author.id), ...(hasAuthorPages(bookId) ? [UNKNOWN_AUTHOR_ID] : [])].map(
      (authorId) => ({ kind: ROUTE_KIND.AUTHOR, bookId, authorId })
    ),

  async load({ authorId, bookId }, book) {
    const author = getBookAuthor(bookId, authorId);
    if (!author) return null;

    return {
      data: { author, book: pickBook(book, BOOK_KEYS.HEAD) },
      kind: ROUTE_KIND.AUTHOR
    };
  },

  meta: ({ authorId, bookId }) => getAuthorPageMeta({ params: Promise.resolve({ authorId, bookId }) }),

  sitemap: ({ authorId }) => authorId !== UNKNOWN_AUTHOR_ID
};
