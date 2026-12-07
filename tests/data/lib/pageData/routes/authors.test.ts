import { afterAll, describe, expect, it, vi } from 'vitest';

import { getAuthorsData } from '@/lib/pageData/routes/authors';
import { getAuthorIdByName, getAuthorIds, getBookIds, readBookFile } from '@/tests/helpers/books';

import type { TItem } from '@/tests/helpers/books';

// As in `next build`: lib/ caches the contents of the books.
vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

describe.each(getBookIds())('getAuthorsData of %s', (bookId) => {
  type TAuthorGroup = { name: string | null; items: TItem[] };

  const source = readBookFile<TAuthorGroup[]>(bookId, 'authors.json');
  const data = getAuthorsData(bookId);
  const { authors } = data;

  it('has a row per author with a page, in the order of the book, with the number of songs', () => {
    const withPage = source.filter((group) => group.name && getAuthorIdByName(bookId, group.name));

    expect(authors).toEqual(
      withPage.map((group) => ({
        count: group.items.length,
        id: getAuthorIdByName(bookId, group.name),
        name: group.name
      }))
    );
    // Every author page of the book is reached from the all-authors page.
    expect(authors.map((author) => author.id).sort()).toEqual(getAuthorIds(bookId).sort());
  });

  it('has no songs, and no row for the songs without an author', () => {
    expect(Object.keys(data)).toEqual(['authors']);
    expect(authors.filter((author) => !author.name || author.id === 'unknown')).toEqual([]);
    for (const author of authors) expect(Object.keys(author).sort()).toEqual(['count', 'id', 'name']);
  });
});
