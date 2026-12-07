import { render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import AuthorsView from '@/components/app/views/AuthorsView';
import { getAuthorIds, getBookIds } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';

import type { TPageDataOf } from '@/types/pageData';

// The connectivity probe has no server to answer it in a test.
vi.mock('@/other/hooks/useIsOnline', () => ({ useIsOnline: vi.fn(() => true) }));

vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

/** Books with author pages: only they have the all-authors page. */
const bookIds = getBookIds().filter((bookId) => getAuthorIds(bookId).length > 0);
const pages = new Map<string, TPageDataOf<'authors'>>();

beforeAll(async () => {
  for (const bookId of bookIds) pages.set(bookId, await loadPage({ kind: 'authors', bookId }, 'authors'));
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

  it('lists no song: the songs without an author are not on this page', () => {
    const { container } = render(<AuthorsView page={pages.get(bookId)} />);

    expect(container.querySelectorAll('.ContentGroup, .PlayerButton')).toHaveLength(0);
    expect(Object.keys(pages.get(bookId).data).sort()).toEqual(['authors', 'book']);
  });
});
