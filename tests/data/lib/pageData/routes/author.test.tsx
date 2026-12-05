import { afterAll, describe, expect, it, vi } from 'vitest';

import { getBookAuthor, getBookAuthors } from '@/lib/authors';
import { authorRoute } from '@/lib/pageData/routes/author';
import { getAuthorPageMeta } from '@/other/metadata/getAuthorPageMeta';
import LdJsonAuthor from '@/other/metadata/LdJsonAuthor';
import { getAuthorIds, getBookIds, getBooksMap } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';

import type { ReactElement } from 'react';
import type { TAuthor } from '@/types/common';

// As in `next build`: lib/ caches the contents of the books.
vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

const BOOK_IDS = getBookIds();
const AUTHORS_BOOK = BOOK_IDS.find((bookId) => getAuthorIds(bookId).length > 0);
const WITHOUT_PAGES = BOOK_IDS.filter((bookId) => getBooksMap()[bookId].no_authors_page);

describe.each(BOOK_IDS)('author routes of %s', (bookId) => {
  const routes = authorRoute.list(bookId);

  it('has a page per author of the book that source/authors.json knows', () => {
    expect(routes.map((route) => route.authorId).sort()).toEqual(getAuthorIds(bookId).sort());
    expect(routes.filter((route) => route.kind !== 'author' || route.bookId !== bookId)).toEqual([]);
  });

  it('lists the authors in the order of the book: more songs first', () => {
    expect(routes.map((route) => route.authorId)).toEqual(getBookAuthors(bookId).map((author) => author.id));
  });

  it('gives every page the author with the songs, and the book', async () => {
    for (const route of routes) {
      const page = await loadPage(route, 'author');

      expect(page.data, route.authorId).toEqual({
        author: getBookAuthor(bookId, route.authorId),
        book: getBooksMap()[bookId]
      });
      expect(page.data.author.items.length, route.authorId).toBeGreaterThan(0);
      expect(page.head, route.authorId).toMatchObject({ canonical: `/${bookId}/authors/${route.authorId}/` });
    }
  });
});

describe('authorRoute', () => {
  it.each(WITHOUT_PAGES)('has no page for %s, a book without author pages', (bookId) => {
    expect(authorRoute.list(bookId)).toEqual([]);
  });

  it('has no page for an unknown author, or for an author the book does not have', async () => {
    const book = getBooksMap()[AUTHORS_BOOK];
    const elsewhere = BOOK_IDS.flatMap(getAuthorIds).find((id) => !getAuthorIds(AUTHORS_BOOK).includes(id));

    expect(await authorRoute.load({ kind: 'author', bookId: AUTHORS_BOOK, authorId: 'no-such-author' }, book)).toBeNull();
    if (elsewhere) {
      expect(await authorRoute.load({ kind: 'author', bookId: AUTHORS_BOOK, authorId: elsewhere }, book)).toBeNull();
    }
  });

  it('takes the metadata of the author page', async () => {
    const [authorId] = getAuthorIds(AUTHORS_BOOK);
    const route = { kind: 'author', bookId: AUTHORS_BOOK, authorId } as const;

    expect(await authorRoute.meta(route)).toEqual(
      await getAuthorPageMeta({ params: Promise.resolve({ authorId, bookId: AUTHORS_BOOK }) })
    );
  });

  it('gives the JSON-LD the author of the page', async () => {
    const [authorId] = getAuthorIds(AUTHORS_BOOK);
    const page = await loadPage({ kind: 'author', bookId: AUTHORS_BOOK, authorId }, 'author');
    const element = authorRoute.jsonLd(page) as ReactElement<{ author: TAuthor; bookId: string }>;

    expect(element.type).toBe(LdJsonAuthor);
    expect(element.props).toEqual({ author: page.data.author, bookId: AUTHORS_BOOK });
  });

  it('is in the sitemap', () => {
    expect(authorRoute.sitemap).toBe(true);
  });
});
