import { render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import AuthorSongs from '@/components/authors/AuthorSongs';
import ContentItem from '@/components/contents/ContentItem';
import { listRoutes } from '@/lib/pageData';
import { getSongPathWithPage } from '@/other/paths';
import { compareFirstLines } from '@/scripts/compareHelpers';
import { getAuthorIds, getBookIds } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';

import type { TContentItem } from '@/types/common';

vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

const bookIds = getBookIds().filter((bookId) => getAuthorIds(bookId).length > 0);

/** The songs of every author of a book: the lists of all its author pages. */
const lists = new Map<string, TContentItem[][]>();

beforeAll(async () => {
  for (const bookId of bookIds) {
    const pages = await Promise.all(listRoutes(bookId, 'authors').map((route) => loadPage(route, 'author')));
    lists.set(bookId, pages.map((page) => page.data.author.items));
  }
});

const firstLineOf = (item: TContentItem) => item.aliasName || item.title;

describe.each(bookIds)('AuthorSongs of %s', (bookId) => {
  const songs = () => lists.get(bookId).flat();

  it('has a row per song: a link with the first line, the title as its tooltip', () => {
    const { container } = render(<AuthorSongs bookId={bookId} items={songs()} />);
    const rows = [...container.querySelectorAll('.AuthorSongs > .ContentItem')].map((row) => ({
      href: row.querySelector('a').getAttribute('href'),
      firstLine: row.querySelector('.ContentItem__title').textContent,
      title: row.querySelector('.ContentItem__title').getAttribute('title')
    }));

    expect(rows).toEqual(
      songs().map((item) => ({
        href: getSongPathWithPage(bookId, item),
        firstLine: firstLineOf(item),
        title: item.title
      }))
    );
  });

  it('by title: a row has the title, the first line as its tooltip', () => {
    const { container } = render(<AuthorSongs bookId={bookId} byTitle items={songs()} />);
    const rows = [...container.querySelectorAll('.AuthorSongs > .ContentItem')].map((row) => ({
      href: row.querySelector('a').getAttribute('href'),
      title: row.querySelector('.ContentItem__title').textContent,
      firstLine: row.querySelector('.ContentItem__title').getAttribute('title')
    }));

    expect(rows).toEqual(
      songs().map((item) => ({
        href: getSongPathWithPage(bookId, item),
        title: item.title,
        firstLine: item.aliasName ?? null
      }))
    );
  });

  it('renders a row as the contents do', () => {
    for (const item of songs()) {
      const row = render(<AuthorSongs bookId={bookId} items={[item]} />);
      const expected = render(
        <ul>
          <ContentItem bookId={bookId} item={{ ...item, title: firstLineOf(item), aliasName: item.title }} />
        </ul>
      );

      expect(row.container.querySelector('.ContentItem').outerHTML, item.id).toBe(
        expected.container.querySelector('.ContentItem').outerHTML
      );
      row.unmount();
      expected.unmount();
    }
  });

  it('gets the songs of an author sorted by first line', () => {
    for (const items of lists.get(bookId)) {
      const firstLines = items.map(firstLineOf);

      expect(firstLines).toEqual([...firstLines].sort(compareFirstLines));
    }
  });

  it('has no heading', () => {
    const { container } = render(<AuthorSongs bookId={bookId} items={songs()} />);

    expect(container.querySelectorAll('h1, h2, h3, h4, h5, h6')).toHaveLength(0);
  });
});

describe('cases the rules above rely on', () => {
  it('a real song of an author has a title that is not its first line', () => {
    const all = [...lists.values()].flat(2);

    expect(all.some((item) => item.aliasName && item.aliasName !== item.title)).toBe(true);
  });
});
