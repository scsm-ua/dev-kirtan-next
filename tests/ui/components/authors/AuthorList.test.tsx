import { render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import AuthorList from '@/components/authors/AuthorList';
import { getBookAuthors } from '@/lib/authors';
import { translate } from '@/other/i18n';
import { getAuthorPath } from '@/other/paths';
import { getAuthorIds, getBookIds } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';

import type { TContentGroup } from '@/types/common';

vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

const bookIds = getBookIds().filter((bookId) => getAuthorIds(bookId).length > 0);

/** Per book: the authors with a page, the rows of the list. */
const authors = new Map<string, TContentGroup[]>();

beforeAll(async () => {
  for (const bookId of bookIds) {
    const { groups } = (await loadPage({ kind: 'authors', bookId }, 'authors')).data;
    authors.set(bookId, groups.filter(({ authorId }) => authorId));
  }
});

describe.each(bookIds)('AuthorList of %s', (bookId) => {
  it('has a row per author: a link to the page of the author with the name and the number of songs', () => {
    const { container } = render(<AuthorList authors={authors.get(bookId)} bookId={bookId} />);
    const rows = [...container.querySelectorAll('.AuthorList > .ContentItem')].map((row) => ({
      href: row.querySelector('a').getAttribute('href'),
      name: row.querySelector('.ContentItem__title').textContent,
      count: row.querySelector('.ContentItem__page').textContent
    }));

    // One row per author page, with the name and the number of songs of that page.
    const byHref = (a: { href: string }, b: { href: string }) => a.href.localeCompare(b.href);

    expect([...rows].sort(byHref)).toEqual(
      getBookAuthors(bookId)
        .map(({ id, items, name }) => ({
          href: getAuthorPath(bookId, id),
          name,
          count: String(items.length)
        }))
        .sort(byHref)
    );
    // In the order of the page data.
    expect(rows.map((row) => row.name)).toEqual(authors.get(bookId).map((group) => group.name));
  });

  it('says what the number is in its tooltip, and has the chevron of the contents', () => {
    const { container } = render(<AuthorList authors={authors.get(bookId)} bookId={bookId} />);
    const rows = [...container.querySelectorAll('.ContentItem')];

    for (const row of rows) {
      expect(row.querySelector('.ContentItem__page').getAttribute('title')).toBe(
        translate(bookId, 'BOOK_LIST_PAGE.SONG_COUNT')
      );
      expect(row.querySelectorAll('.icon-chevron-right')).toHaveLength(1);
    }
    expect(translate(bookId, 'BOOK_LIST_PAGE.SONG_COUNT')).toBeTruthy();
  });

  it('lists no song and has no heading', () => {
    const { container } = render(<AuthorList authors={authors.get(bookId)} bookId={bookId} />);

    expect(container.querySelectorAll('a')).toHaveLength(getAuthorIds(bookId).length);
    expect(container.querySelectorAll('h1, h2, h3, h4, h5, h6')).toHaveLength(0);
  });
});

describe('cases the rules above rely on', () => {
  it.each(bookIds)('%s spells an author in one way: one group per author', (bookId) => {
    const ids = authors.get(bookId).map(({ authorId }) => authorId);

    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });
});
