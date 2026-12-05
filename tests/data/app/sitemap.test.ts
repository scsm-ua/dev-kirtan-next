import { afterAll, describe, expect, it, vi } from 'vitest';

import sitemap from '@/app/sitemap';
import { getSingers } from '@/lib/audio';
import { getSongbookPath } from '@/other/paths';
import { getAuthorIds, getBooksMap, getCanonicalBookId, getItems } from '@/tests/helpers/books';
import { findSong } from '@/tests/helpers/cases';

// As in `next build`: lib/ caches the contents of the books.
vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

const ORIGIN = process.env.NEXT_PUBLIC_ORIGIN;
const books = Object.entries(getBooksMap());
const visibleBookIds = books.filter(([, book]) => !book.hidden).map(([bookId]) => bookId);

describe('sitemap', async () => {
  const entries = await sitemap();
  const urls = entries.map((entry) => entry.url);
  const paths = new Set(urls.map((url) => url.slice(ORIGIN.length - 1)));

  it('lists absolute URLs of this site that end with a slash', () => {
    expect(urls.filter((url) => !url.startsWith(ORIGIN) || !url.endsWith('/'))).toEqual([]);
  });

  it('gives an entry nothing but its URL: search engines ignore priority and change frequency', () => {
    expect(entries.filter((entry) => Object.keys(entry).join() !== 'url')).toEqual([]);
  });

  /** Items of a book that search engines should find under their own address. */
  const getListedItems = (bookId: string) =>
    getItems(bookId).filter(
      (item) =>
        !item.title.includes('(hidden)') &&
        (item.type !== 'song' || getCanonicalBookId(bookId, item.id) === bookId)
    );

  it.each(visibleBookIds)('has exactly the root pages, the author pages, the audio pages and the canonical items of %s', (bookId) => {
    const singers = getSingers(bookId);
    const expected = [
      `/${bookId}/`,
      `/${bookId}/contents/`,
      `/${bookId}/a-z/`,
      `/${bookId}/authors/`,
      ...getAuthorIds(bookId).map((authorId) => `/${bookId}/authors/${authorId}/`),
      ...(singers.length ? [`/${bookId}/audio/`] : []),
      ...singers.map((singer) => `/${bookId}/audio/${singer.id}/`),
      ...getListedItems(bookId).map((item) => `/${bookId}/${item.id}/`)
    ];
    const listed = [...paths].filter((path) => path.startsWith(`/${bookId}/`));

    expect(listed.sort()).toEqual([...new Set(expected)].sort());
  });

  it('leaves out the songs whose canonical page is in another book, and the (hidden) items', () => {
    const canonicalElsewhere = findSong('canonical-in-another-book');
    const hiddenItems = visibleBookIds.flatMap((bookId) =>
      getItems(bookId)
        .filter((item) => item.title.includes('(hidden)'))
        .map((item) => `/${bookId}/${item.id}/`)
    );

    expect(paths.has(`/${canonicalElsewhere.bookId}/${canonicalElsewhere.slug}/`)).toBe(false);
    expect(hiddenItems.filter((path) => paths.has(path))).toEqual([]);
  });

  it('has no pages from hidden books', () => {
    const hiddenBookPaths = books
      .filter(([, book]) => book.hidden)
      .map(([bookId]) => getSongbookPath(bookId));

    expect([...paths].filter((path) => hiddenBookPaths.some((prefix) => path.startsWith(prefix))))
      .toEqual([]);
  });

  it('has no search, other, export or analyze pages', () => {
    const unwanted = [...paths].filter(
      (path) => /^\/[^/]+\/(search|other|export|analyze)\/$/.test(path)
    );

    expect(unwanted).toEqual([]);
  });

  it('lists every URL once', () => {
    expect(urls.filter((url, i) => urls.indexOf(url) !== i)).toEqual([]);
  });
});
