import { act, fireEvent, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import AuthorView from '@/components/app/views/AuthorView';
import { listRoutes } from '@/lib/pageData';
import { getSongPathWithPage } from '@/other/paths';
import { playerManager } from '@/other/player/PlayerManager';
import { PagePathContext } from '@/other/router/pagePath';
import { getAuthorIds, getBookIds } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';
import { fakeAllSources } from '@/tests/helpers/player';
import { closePlayerPage } from '@/tests/helpers/playerPage';
import { compareFirstLines } from '@/scripts/compareHelpers';

import type { TPageDataOf } from '@/types/pageData';

// The connectivity probe has no server to answer it in a test.
vi.mock('@/other/hooks/useIsOnline', () => ({ useIsOnline: vi.fn(() => true) }));

vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

// The real recordings are SoundCloud and audio files: nothing may load in a test.
fakeAllSources();
afterEach(closePlayerPage);

const bookIds = getBookIds().filter((bookId) => getAuthorIds(bookId).length > 0);
const pages = new Map<string, Array<TPageDataOf<'author'>>>();

beforeAll(async () => {
  for (const bookId of bookIds) {
    const routes = listRoutes(bookId, 'authors').filter((route) => route.kind === 'author');
    pages.set(bookId, await Promise.all(routes.map((route) => loadPage(route, 'author'))));
  }
});

describe.each(bookIds)('AuthorView of %s', (bookId) => {
  it('has the name of the author as the only heading of the page', () => {
    for (const page of pages.get(bookId)) {
      const { container, unmount } = render(<AuthorView page={page} />);
      const headings = [...container.querySelectorAll('h1, h2, h3, h4, h5, h6')];

      expect(headings.map((heading) => [heading.tagName, heading.textContent]), page.route.authorId).toEqual([
        ['H1', page.data.author.name]
      ]);
      unmount();
    }
  });

  it('shows the name, then the switch of the order, then the list, and no number of songs', () => {
    for (const page of pages.get(bookId)) {
      const { container, unmount } = render(<AuthorView page={page} />);
      const parts = [...container.querySelectorAll('.AuthorHeader__name, .AuthorSort, .AuthorSongs')];

      expect(parts.map((part) => part.className), page.route.authorId).toEqual([
        'AuthorHeader__name',
        'AuthorSort',
        'AuthorSongs'
      ]);
      unmount();
    }
  });

  it('links to every song of the author, in the order of the page data', () => {
    for (const page of pages.get(bookId)) {
      const { container, unmount } = render(<AuthorView page={page} />);
      const links = [...container.querySelectorAll('.AuthorSongs a')].map((link) => link.getAttribute('href'));

      expect(links, page.route.authorId).toEqual(
        page.data.author.items.map((item) => getSongPathWithPage(bookId, item))
      );
      unmount();
    }
  });

  it('shows first lines first and checks that order in the switch', () => {
    for (const page of pages.get(bookId)) {
      const { container, unmount } = render(<AuthorView page={page} />);
      const rows = [...container.querySelectorAll('.AuthorSongs .ContentItem__title')].map((row) => row.textContent);
      const radios = [...container.querySelectorAll<HTMLInputElement>('.AuthorSort input[type="radio"]')];

      expect(rows, page.route.authorId).toEqual(page.data.author.items.map((item) => item.aliasName || item.title));
      expect(radios.map((radio) => radio.checked), page.route.authorId).toEqual([true, false]);
      expect(container.querySelector('.AuthorSort').className, page.route.authorId).toBe('AuthorSort');
      unmount();
    }
  });

  it('sorts by title on the client when that order is picked, and back by first line', () => {
    for (const page of pages.get(bookId)) {
      const { container, unmount } = render(<AuthorView page={page} />);
      const radios = () => [...container.querySelectorAll<HTMLInputElement>('.AuthorSort input[type="radio"]')];
      const rows = () => [...container.querySelectorAll('.AuthorSongs .ContentItem__title')].map((row) => row.textContent);
      const byTitle = [...page.data.author.items].sort((a, b) => compareFirstLines(a.title, b.title));

      fireEvent.click(radios()[1]);

      expect(rows(), page.route.authorId).toEqual(byTitle.map((item) => item.title));
      expect(radios().map((radio) => radio.checked), page.route.authorId).toEqual([false, true]);
      expect(container.querySelector('.AuthorSort').className, page.route.authorId).toBe(
        'AuthorSort AuthorSort--second AuthorSort--animated'
      );

      fireEvent.click(radios()[0]);

      expect(rows(), page.route.authorId).toEqual(page.data.author.items.map((item) => item.aliasName || item.title));
      unmount();
    }
  });

  it('moves the rows it has when the order changes: they are keyed by song', () => {
    for (const page of pages.get(bookId)) {
      const { container, unmount } = render(<AuthorView page={page} />);
      const rowOf = () => new Map([...container.querySelectorAll('.AuthorSongs > li')].map((row) => [row.querySelector('a').getAttribute('href'), row]));
      const before = rowOf();

      fireEvent.click(container.querySelectorAll('.AuthorSort input[type="radio"]')[1]);
      const after = rowOf();

      expect([...after].every(([href, row]) => before.get(href) === row), page.route.authorId).toBe(true);
      expect(after.size, page.route.authorId).toBe(before.size);
      unmount();
    }
  });

  it('keeps the songs of the page data in place when sorting by title', () => {
    for (const page of pages.get(bookId)) {
      const before = page.data.author.items.map((item) => item.id);
      const { container, unmount } = render(<AuthorView page={page} />);

      fireEvent.click(container.querySelectorAll('.AuthorSort input[type="radio"]')[1]);

      expect(page.data.author.items.map((item) => item.id), page.route.authorId).toEqual(before);
      unmount();
    }
  });

  it('shows the server-rendered extras of the first load', () => {
    const [page] = pages.get(bookId);
    const { getByTestId } = render(<AuthorView extras={<i data-testid="extras" />} page={page} />);

    expect(getByTestId('extras')).toBeTruthy();
  });
});

describe('AuthorView: play buttons', () => {
  const urlsOf = (page: TPageDataOf<'author'>, items = page.data.author.items) => [
    ...new Set(items.flatMap((item) => item.audio?.url ?? []))
  ];
  const byTitle = (page: TPageDataOf<'author'>) =>
    [...page.data.author.items].sort((a, b) => compareFirstLines(a.title, b.title));
  /** An author whose recordings come in another order when the songs are sorted by title. */
  const findPage = () => {
    const page = [...pages.values()].flat().find((candidate) => {
      const first = urlsOf(candidate);
      return first.length > 2 && first.join() !== urlsOf(candidate, byTitle(candidate)).join();
    });
    // Guard: a real author covers the case.
    expect(page).toBeTruthy();
    return page;
  };
  const renderAt = (page: TPageDataOf<'author'>, path: string) =>
    render(
      <PagePathContext.Provider value={path}>
        <AuthorView page={page} />
      </PagePathContext.Provider>
    );
  const buttons = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>('.ContentItem__embed button')];
  const radios = (container: HTMLElement) => [...container.querySelectorAll<HTMLInputElement>('.AuthorSort input[type="radio"]')];
  /** The recordings from the playing one on, as "next" gives them. */
  const playThrough = (count: number) =>
    Array.from({ length: count }, () => {
      const { url } = playerManager.getSnapshot().active.source;
      act(() => playerManager.playNext());
      return url;
    });
  const rotate = <T,>(list: T[], start: T) => [...list.slice(list.indexOf(start)), ...list.slice(0, list.indexOf(start))];

  it('gives the songs with a recording a button', () => {
    for (const page of [...pages.values()].flat()) {
      const { author } = page.data;
      const { container, unmount } = render(<AuthorView page={page} />);
      const rows = [...container.querySelectorAll('.AuthorSongs > .ContentItem')];

      expect(rows.map((row) => !!row.querySelector('.ContentItem__embed button')), page.route.authorId).toEqual(
        author.items.map((item) => !!item.audio)
      );
      unmount();
    }
  });

  it('plays the songs of the author in the order shown, and follows a new order', () => {
    const page = findPage();
    const { container } = renderAt(page, '/author/');
    const urls = urlsOf(page);

    fireEvent.click(buttons(container)[0]);
    expect(playThrough(urls.length)).toEqual(urls);

    // By title: the playing track stays, the rest follow the new order of the rows.
    fireEvent.click(radios(container)[1]);
    const sorted = urlsOf(page, byTitle(page));

    expect(playThrough(urls.length)).toEqual(rotate(sorted, urls[0]));
    // The dock names the track as its row does now.
    const { active } = playerManager.getSnapshot();
    const item = page.data.author.items.find((song) => song.audio?.url === active.source.url);
    expect(active.title).toBe(item.title);
  });

  it('comes back in the order of the playing playlist; another page starts by first line', async () => {
    const page = findPage();
    const first = renderAt(page, '/author/');
    fireEvent.click(radios(first.container)[1]);
    fireEvent.click(buttons(first.container)[0]);
    const playing = playerManager.getSnapshot().active;

    first.unmount();
    await act(() => Promise.resolve());

    // Another author page (here: the same songs under another path) is not the page of the playlist.
    const other = renderAt(page, '/other-author/');
    expect(radios(other.container).map((radio) => radio.checked)).toEqual([true, false]);
    other.unmount();
    await act(() => Promise.resolve());

    const again = renderAt(page, '/author/');
    expect(radios(again.container).map((radio) => radio.checked)).toEqual([false, true]);
    // A restored order does not animate.
    expect(again.container.querySelector('.AuthorSort').className).toBe('AuthorSort AuthorSort--second');
    expect(playerManager.getSnapshot().active).toBe(playing);
    expect(playing.element?.isConnected).toBe(true);
  });
});
