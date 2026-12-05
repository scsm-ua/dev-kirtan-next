import { getBookAuthor, getBookAuthors } from '@/lib/authors';
import { getAuthorPageMeta } from '@/other/metadata/getAuthorPageMeta';
import LdJsonAuthor from '@/other/metadata/LdJsonAuthor';
import { ROUTE_KIND } from '@/other/router/routes';

import type { TServerRoute } from '@/lib/pageData/routes/types';

/**
 * Songs of one author: `/<bookId>/authors/<authorId>/`. A page per author
 * that `source/authors.json` knows for the book; a book with the
 * `no_authors_page` setting has none.
 */
export const authorRoute: TServerRoute<'author'> = {
  jsonLd: ({ data: { author }, route }) => <LdJsonAuthor author={author} bookId={route.bookId} />,

  list: (bookId) =>
    getBookAuthors(bookId).map((author) => ({ kind: ROUTE_KIND.AUTHOR, bookId, authorId: author.id })),

  async load({ authorId, bookId }, book) {
    const author = getBookAuthor(bookId, authorId);
    if (!author) return null;

    return { data: { author, book }, kind: ROUTE_KIND.AUTHOR };
  },

  meta: ({ authorId, bookId }) => getAuthorPageMeta({ params: Promise.resolve({ authorId, bookId }) }),

  sitemap: true
};
