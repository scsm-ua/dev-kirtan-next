import { afterAll, describe, expect, it, vi } from 'vitest';

import { getBookAuthor, getBookAuthors } from '@/lib/authors';
import { authorRoute } from '@/lib/pageData/routes/author';
import { getAuthorPageMeta } from '@/other/metadata/getAuthorPageMeta';
import LdJsonAuthor from '@/other/metadata/LdJsonAuthor';
import { translate } from '@/other/i18n';
import { getBookRobots } from '@/other/metadata/helpers/getBookRobots';
import { UNKNOWN_AUTHOR_ID } from '@/other/paths';
import { getAuthorIds, getBookFields, getBookIds, getBooksMap, readBookFile } from '@/tests/helpers/books';
import { findSong } from '@/tests/helpers/cases';
import { loadPage } from '@/tests/helpers/pageData';

import type { ReactElement } from 'react';
import type { TItem } from '@/tests/helpers/books';
import type { TAuthor } from '@/types/common';

// As in `next build`: lib/ caches the contents of the books.
vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

const BOOK_IDS = getBookIds();
const AUTHORS_BOOK = BOOK_IDS.find((bookId) => getAuthorIds(bookId).length > 0);
const WITH_PAGES = BOOK_IDS.filter((bookId) => !getBooksMap()[bookId].no_authors_page);
const WITHOUT_PAGES = BOOK_IDS.filter((bookId) => getBooksMap()[bookId].no_authors_page);

describe.each(BOOK_IDS)('author routes of %s', (bookId) => {
  // The page of the songs without an author is the last one; it has its own tests below.
  const routes = authorRoute.list(bookId).filter((route) => route.authorId !== UNKNOWN_AUTHOR_ID);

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

      const author = getBookAuthor(bookId, route.authorId);

      expect(page.data, route.authorId).toEqual({ author, book: getBookFields(bookId, ['slug', 'subtitle', 'title']) });
      expect(page.data.author.items.length, route.authorId).toBeGreaterThan(0);
      expect(page.head, route.authorId).toMatchObject({ canonical: `/${bookId}/authors/${route.authorId}/` });
    }
  });
});

describe.each(WITH_PAGES)('the songs without an author of %s', (bookId) => {
  const route = { kind: 'author', bookId, authorId: UNKNOWN_AUTHOR_ID } as const;
  const source = readBookFile<Array<{ name: string | null; items: TItem[] }>>(bookId, 'authors.json');
  const noAuthor = source.find((group) => !group.name)?.items ?? [];

  it('have one page, the last author page, also when every song has an author', () => {
    expect(authorRoute.list(bookId).at(-1)).toEqual(route);
    expect(authorRoute.list(bookId).filter((item) => item.authorId === UNKNOWN_AUTHOR_ID)).toHaveLength(1);
  });

  it('are the songs of an author named "Unknown author"', async () => {
    const page = await loadPage(route, 'author');
    const author = { id: 'unknown', items: noAuthor, name: translate(bookId, 'AUTHORS_PAGE.UNKNOWN_AUTHOR') };

    expect(page.data).toEqual({ author, book: getBookFields(bookId, ['slug', 'subtitle', 'title']) });
    expect(author.name).toBeTruthy();
  });

  it('are on a hidden page: noindex, not in the sitemap, no JSON-LD, a title of its own', async () => {
    const meta = await authorRoute.meta(route);
    const page = await loadPage(route, 'author');
    const sitemap = authorRoute.sitemap as (route: { authorId: string }) => boolean;

    // As the other noindex pages: the robots of the site, with `index` off.
    expect(meta.robots).toEqual(getBookRobots(bookId, true));
    expect(meta.robots).toMatchObject({ index: false });
    expect(meta.alternates).toEqual({ canonical: `/${bookId}/authors/unknown/` });
    expect(sitemap(route)).toBe(false);
    expect(authorRoute.jsonLd(page)).toBeNull();
    expect(page.head.title).toContain(translate(bookId, 'AUTHORS_PAGE.UNKNOWN_AUTHOR'));
    expect(page.head.canonical).toBe(`/${bookId}/authors/unknown/`);
  });

  it('do not take the address of a real author', () => {
    expect(getAuthorIds(bookId)).not.toContain(UNKNOWN_AUTHOR_ID);
  });
});

describe('authorRoute', () => {
  it.each(WITHOUT_PAGES)('has no page of the songs without an author for %s either', async (bookId) => {
    const route = { kind: 'author', bookId, authorId: UNKNOWN_AUTHOR_ID } as const;

    expect(getBookAuthor(bookId, UNKNOWN_AUTHOR_ID)).toBeUndefined();
    expect(await authorRoute.load(route, getBooksMap()[bookId])).toBeNull();
  });

  it('a real book has songs without an author', () => {
    const { bookId } = findSong('no-author');

    expect(getBookAuthor(bookId, UNKNOWN_AUTHOR_ID)?.items.length).toBeGreaterThan(0);
  });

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
    const [authorId] = getAuthorIds(AUTHORS_BOOK);
    const sitemap = authorRoute.sitemap as (route: { authorId: string }) => boolean;

    expect(sitemap({ authorId })).toBe(true);
  });
});
