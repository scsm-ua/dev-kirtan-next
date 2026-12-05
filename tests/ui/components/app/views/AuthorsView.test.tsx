import { act, render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import AuthorsView from '@/components/app/views/AuthorsView';
import { getSongPathWithPage } from '@/other/paths';
import { getAuthorIds, getBookIds } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';

import type { TPageDataOf } from '@/types/pageData';

vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

/** Books with author pages: only they have the all-authors page. */
const bookIds = getBookIds().filter((bookId) => getAuthorIds(bookId).length > 0);
const pages = new Map<string, TPageDataOf<'authors'>>();

beforeAll(async () => {
  for (const bookId of bookIds) pages.set(bookId, await loadPage({ kind: 'authors', bookId }, 'authors'));
});

const toggleUnknown = () =>
  act(() => {
    window.dispatchEvent(new CustomEvent('kirtan:toggleUnknownAuthors'));
  });

const hrefs = (container: HTMLElement, selector: string) =>
  [...container.querySelectorAll(selector)].map((link) => link.getAttribute('href'));

describe.each(bookIds)('AuthorsView of %s', (bookId) => {
  it('has a row per author page and lists no song', () => {
    const { container } = render(<AuthorsView page={pages.get(bookId)} />);

    expect(hrefs(container, '.AuthorList a').sort()).toEqual(
      getAuthorIds(bookId).map((authorId) => `/${bookId}/authors/${authorId}/`).sort()
    );
    expect(hrefs(container, '.Main__content a')).toEqual(hrefs(container, '.AuthorList a'));
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelectorAll('h2, h3, h4, h5, h6')).toHaveLength(0);
  });

  it('shows the songs without an author only after the toggle event, under a plain name', ({ skip }) => {
    const { unknown } = pages.get(bookId).data;
    if (!unknown) skip();

    const { container } = render(<AuthorsView page={pages.get(bookId)} />);
    toggleUnknown();

    expect(hrefs(container, '.ContentGroup .ContentItem a')).toEqual(
      unknown.items.map((item) => getSongPathWithPage(bookId, item))
    );
    expect(container.querySelectorAll('.ContentGroup')).toHaveLength(1);
    expect(container.querySelector('.ContentGroup h2').textContent).toBe(unknown.name);
    expect(container.querySelector('.ContentGroup h2 a')).toBeNull();

    toggleUnknown();
    expect(container.querySelectorAll('.ContentGroup')).toHaveLength(0);
  });
});

describe('cases the rules above rely on', () => {
  it('a real book has songs without an author', () => {
    expect([...pages.values()].some(({ data }) => data.unknown?.items.length)).toBe(true);
  });
});
