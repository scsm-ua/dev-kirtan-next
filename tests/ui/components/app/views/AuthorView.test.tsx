import { fireEvent, render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import AuthorView from '@/components/app/views/AuthorView';
import { listRoutes } from '@/lib/pageData';
import { getSongPathWithPage } from '@/other/paths';
import { getAuthorIds, getBookIds } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';
import { compareFirstLines } from '@/scripts/compareHelpers';

import type { TPageDataOf } from '@/types/pageData';

vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

const bookIds = getBookIds().filter((bookId) => getAuthorIds(bookId).length > 0);
const pages = new Map<string, Array<TPageDataOf<'author'>>>();

beforeAll(async () => {
  for (const bookId of bookIds) {
    const routes = listRoutes(bookId, 'authors');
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
