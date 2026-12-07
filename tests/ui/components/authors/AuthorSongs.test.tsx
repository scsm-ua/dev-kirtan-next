import { render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import AuthorSongs from '@/components/authors/AuthorSongs';
import ContentItem from '@/components/contents/ContentItem';
import { listRoutes } from '@/lib/pageData';
import { getSongPathWithPage } from '@/other/paths';
import { compareFirstLines } from '@/scripts/compareHelpers';
import { getAuthorIds, getBookIds } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';
import { fakeAllSources } from '@/tests/helpers/player';
import { closePlayerPage } from '@/tests/helpers/playerPage';

import type { TContentItem } from '@/types/common';

// The connectivity probe has no server to answer it in a test.
vi.mock('@/other/hooks/useIsOnline', () => ({ useIsOnline: vi.fn(() => true) }));

vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

fakeAllSources();
afterEach(closePlayerPage);

const bookIds = getBookIds().filter((bookId) => getAuthorIds(bookId).length > 0);

/** The songs of every author of a book: the lists of all its author pages. */
const lists = new Map<string, TContentItem[][]>();

beforeAll(async () => {
  for (const bookId of bookIds) {
    const pages = await Promise.all(listRoutes(bookId, 'authors')
        .filter((route) => route.kind === 'author')
        .map((route) => loadPage(route, 'author')));
    lists.set(bookId, pages.map((page) => page.data.author.items));
  }
});

const firstLineOf = (item: TContentItem) => item.aliasName || item.title;

describe.each(bookIds)('AuthorSongs of %s', (bookId) => {
  const songs = () => lists.get(bookId).flat();

  it('has a row per song: a link with the first line, and no tooltip', () => {
    const { container } = render(<AuthorSongs bookId={bookId} items={songs()} />);
    const rows = [...container.querySelectorAll('.AuthorSongs > .ContentItem')].map((row) => ({
      href: row.querySelector('a').getAttribute('href'),
      firstLine: row.querySelector('.ContentItem__title').textContent,
      tooltip: row.querySelector('.ContentItem__title').getAttribute('title')
    }));

    expect(rows).toEqual(
      songs().map((item) => ({
        href: getSongPathWithPage(bookId, item),
        firstLine: firstLineOf(item),
        tooltip: null
      }))
    );
  });

  it('by title: a row has the title', () => {
    const { container } = render(<AuthorSongs bookId={bookId} byTitle items={songs()} />);
    const rows = [...container.querySelectorAll('.AuthorSongs > .ContentItem')].map((row) => ({
      href: row.querySelector('a').getAttribute('href'),
      title: row.querySelector('.ContentItem__title').textContent
    }));

    expect(rows).toEqual(
      songs().map((item) => ({
        href: getSongPathWithPage(bookId, item),
        title: item.title
      }))
    );
  });

  it('renders a row as the contents do', () => {
    for (const item of songs()) {
      const row = render(<AuthorSongs bookId={bookId} items={[item]} />);
      const expected = render(
        <ul>
          <ContentItem bookId={bookId} item={{ ...item, title: firstLineOf(item) }} />
        </ul>
      );

      expect(row.container.querySelector('.ContentItem').outerHTML, item.id).toBe(
        expected.container.querySelector('.ContentItem').outerHTML
      );
      row.unmount();
      expected.unmount();
    }
  });

  it('gives a play button to the rows it has a recording for, and to no other', () => {
    const [first, second] = songs();
    const rowTracks = new Map([[first.id, { isAlias: false, singer: 'Singer', url: 'https://example.com/a.mp3' }]]);
    const { container } = render(<AuthorSongs bookId={bookId} items={[first, second]} rowTracks={rowTracks} />);
    const rows = [...container.querySelectorAll('.ContentItem')];

    expect(rows.map((row) => !!row.querySelector('.ContentItem__embed button.PlayToggle--outline'))).toEqual([true, false]);
    expect(container.querySelector('a button')).toBeNull();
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
