import { afterAll, describe, expect, it, vi } from 'vitest';

import { listRoutes, loadPageData } from '@/lib/pageData';
import { getBuildId } from '@/other/router/buildId';
import { getRoutePath } from '@/other/router/routes';
import { getAuthorIds, getBookIds, getBooksMap, getCanonicalBookId, getItems } from '@/tests/helpers/books';

import type { TPageData, TRoute } from '@/types/pageData';

/**
 * Rules for the page data of every route of every book: what the HTML pages
 * are rendered from and what `/data/**.json` contains.
 */

// As in `next build`: lib/ caches the book files, which makes the sweep 10× faster.
vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

describe.each(getBookIds())('page data of %s', (bookId) => {
  const routes = listRoutes(bookId);
  const itemTypes = new Map(getItems(bookId).map((item) => [item.id, item.type]));
  let pages: Array<[TRoute, TPageData | null]>;

  /** Runs `check` for every page; a returned text is a problem. */
  const checkPages = async (check: (page: TPageData, route: TRoute) => string | false) => {
    pages ??= await Promise.all(
      routes.map(async (route): Promise<[TRoute, TPageData | null]> => [route, await loadPageData(route)])
    );

    const problems = pages.flatMap(([route, page]) => {
      const problem = page ? check(page, route) : 'no page data';
      return problem ? [`${getRoutePath(route)}: ${problem}`] : [];
    });

    expect(problems).toEqual([]);
  };

  it('has the root pages and a page for every contents item', () => {
    const kinds = new Set(routes.map((route) => route.kind));

    expect([...kinds]).toEqual(expect.arrayContaining(['book-list', 'contents', 'a-z', 'search']));
    // The all-authors page: only in a book with author pages.
    expect(kinds.has('authors')).toBe(!getBooksMap()[bookId].no_authors_page);
    expect(routes.filter((route) => route.kind === 'item')).toHaveLength(itemTypes.size);
  });

  it('has a page for every author that source/authors.json names for the book, one for the songs without an author, and no other author page', () => {
    const authorIds = routes.flatMap((route) => (route.kind === 'author' ? [route.authorId] : []));
    // The id `unknown`: the songs without an author, only in a book with author pages.
    const expected = getBooksMap()[bookId].no_authors_page ? [] : [...getAuthorIds(bookId), 'unknown'];

    expect(authorIds.sort()).toEqual(expected.sort());
  });

  it('gives an author page the author with at least one song, each song a page of the book', async () => {
    await checkPages((page) => {
      if (page.kind !== 'author') return false;

      const { author } = page.data;
      if (author.id !== page.route.authorId) return `author "${author.id}"`;
      if (!author.name) return 'no name';
      if (author.items.length === 0) return 'no songs';

      const unknown = author.items.filter((item) => itemTypes.get(item.id) !== 'song').map((item) => item.id);
      return unknown.length > 0 && `not songs of the book: ${unknown.join(', ')}`;
    });
  });

  it('gives a song the id of an author page only when the book has that page', async () => {
    const authorIds = new Set(getAuthorIds(bookId));

    await checkPages((page) => {
      if (page.kind !== 'song' || !page.data.authorId) return false;

      return !authorIds.has(page.data.authorId) && `author "${page.data.authorId}"`;
    });
  });

  it('loads every route', async () => {
    await checkPages(() => false);
  });

  it('answers the route it was asked for, with the kind of that route', async () => {
    await checkPages((page, route) => {
      const kind = route.kind === 'item' ? itemTypes.get(route.slug) : route.kind;

      if (page.kind !== kind) return `kind "${page.kind}" instead of "${kind}"`;
      return JSON.stringify(page.route) !== JSON.stringify(route) && 'another route';
    });
  });

  it('carries the build id', async () => {
    await checkPages((page) => page.build !== getBuildId() && 'another build id');
  });

  it('has a title, a description and a canonical: its own path, or the same song in the `canonical_to` book', async () => {
    await checkPages((page, route) => {
      if (!page.head.title) return 'no title';
      if (!page.head.description) return 'no description';

      const expected =
        page.kind === 'song'
          ? getRoutePath({ ...page.route, bookId: getCanonicalBookId(bookId, page.route.slug) })
          : getRoutePath(route);

      return page.head.canonical !== expected && `canonical "${page.head.canonical}"`;
    });
  });

  it('is plain JSON', async () => {
    await checkPages(
      (page) => JSON.stringify(JSON.parse(JSON.stringify(page))) !== JSON.stringify(page) && 'changes in JSON'
    );
  });
});
