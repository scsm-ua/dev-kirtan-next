import { describe, expect, it } from 'vitest';

import { loadPageData } from '@/lib/pageData';
import { SITE } from '@/other/constants';
import { translate } from '@/other/i18n';
import { getBookIds, getBooksMap, getPrimaryBookId } from '@/tests/helpers/books';
import { getBookLocale } from '@/other/helpers';

/**
 * Head of the index pages (songbook list, contents, a-z, authors, search) as
 * the build writes it: every page of a book has its own title, and a real
 * description.
 */

const ALL_KINDS = ['book-list', 'contents', 'a-z', 'authors', 'search'] as const;

describe.each(getBookIds())('index pages of %s', (bookId) => {
  const book = getBooksMap()[bookId];
  const name = book.title_full_short || book.title;
  const isPrimary = getPrimaryBookId(getBookLocale(bookId)) === bookId;

  // A book with `no_authors_page` has no all-authors page.
  const hasAuthors = !book.no_authors_page;
  const KINDS = ALL_KINDS.filter((kind) => kind !== 'authors' || hasAuthors);

  const loadHeads = async () =>
    Object.fromEntries(
      await Promise.all(KINDS.map(async (kind) => [kind, (await loadPageData({ kind, bookId })).head]))
    ) as Record<(typeof ALL_KINDS)[number], { description: string; title: string }>;

  it('are titled "{Page name} – {Book} | {Site}"', async () => {
    const heads = await loadHeads();

    expect(heads.contents.title).toBe(`${translate(bookId, 'CONTENTS_PAGE.LINK_FULL_TITLE')} – ${name} | ${SITE.NAME}`);
    expect(heads['a-z'].title).toBe(`${translate(bookId, 'A_Z_PAGE.LINK_FULL_TITLE')} – ${name} | ${SITE.NAME}`);
    if (hasAuthors) expect(heads.authors.title).toBe(`${translate(bookId, 'AUTHORS_PAGE.LINK_FULL_TITLE')} – ${name} | ${SITE.NAME}`);
    expect(heads.search.title).toBe(`${translate(bookId, 'FOOTER.SEARCH')} – ${name} | ${SITE.NAME}`);
  });

  it('title the songbook list with the site name first in a primary book, with the book in another edition', async () => {
    const { title } = (await loadHeads())['book-list'];

    expect(title).toBe(
      isPrimary ? `${SITE.NAME} – ${translate(bookId, 'BOOK_LIST_PAGE.HEAD.TITLE')}` : `${name} | ${SITE.NAME}`
    );
  });

  it('have titles of their own', async () => {
    const titles = Object.values(await loadHeads()).map((head) => head.title);

    expect(new Set(titles).size).toBe(titles.length);
  });

  it('describe the songbook list, contents, a-z and authors in 120 to 155 characters', async () => {
    const heads = await loadHeads();

    for (const kind of KINDS.filter((kind) => kind !== 'search')) {
      const { description } = heads[kind];

      expect(description, kind).not.toMatch(/[{}]/);
      expect(description.length, `${kind}: ${description}`).toBeGreaterThanOrEqual(120);
      expect(description.length, `${kind}: ${description}`).toBeLessThanOrEqual(155);
      if (kind !== 'book-list') {
        expect(description, kind).toContain(name);
        expect(description, kind).toContain(String(book.songsCount));
      }
    }
  });
});

describe('the all-authors page', () => {
  const without = getBookIds().filter((bookId) => getBooksMap()[bookId].no_authors_page);

  it('a real book has none', () => {
    expect(without.length).toBeGreaterThan(0);
  });

  it.each(without)('%s, a book without author pages, has no page data for it', async (bookId) => {
    expect(await loadPageData({ kind: 'authors', bookId })).toBeNull();
  });
});
