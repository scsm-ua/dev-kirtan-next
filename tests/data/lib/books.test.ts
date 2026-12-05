import { afterAll, describe, expect, it, vi } from 'vitest';

import {
  getBookDescriptionById,
  getBookIdList,
  getFirstBookId,
  getBookIdParamList,
  getBookOgLocale,
  getBooksMap,
  getCanonicalBookId,
  getPrimaryBookId,
  getSongBooksByLocale,
  hasAuthorPages,
  isHiddenBook,
  isLegacyBook,
  isPrimaryBook
} from '@/lib/books';
import { getBookLocale } from '@/other/helpers';
import * as disk from '@/tests/helpers/books';

// As in `next build`: lib/ caches the contents of the books.
vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

describe('lib/books', () => {
  const bookIds = disk.getBookIds();

  it('reads source/books/songbooks.json', () => {
    expect(getBooksMap()).toEqual(disk.getBooksMap());
  });

  it('lists the book ids in the order of the file', () => {
    expect(getBookIdList()).toEqual(bookIds);
    expect(getBookIdParamList()).toEqual(bookIds.map((bookId) => ({ bookId })));
    // The book of the root page `/`.
    expect(getFirstBookId()).toBe(bookIds[0]);
  });

  it('returns the description of a book, or nothing for an unknown id', () => {
    const [bookId] = bookIds;

    expect(getBookDescriptionById(bookId)).toEqual(disk.getBooksMap()[bookId]);
    expect(getBookDescriptionById('no-such-book')).toBeUndefined();
  });
});

describe('og:locale of a book', () => {
  it('is the `locale` setting with an underscore: the language of the book and a territory', () => {
    for (const bookId of disk.getBookIds()) {
      const { locale } = disk.getBooksMap()[bookId];

      expect(locale, bookId).toMatch(new RegExp(`^${getBookLocale(bookId)}-[A-Z]{2}$`));
      expect(getBookOgLocale(bookId), bookId).toBe(locale.replace('-', '_'));
    }
  });

  it('is the short language for a book without the setting or an unknown book', () => {
    expect(getBookOgLocale('ua-unknown')).toBe('uk');
  });
});

describe('editions of a language', () => {
  const books = disk.getBooksMap();
  const bookIds = disk.getBookIds();
  const songs = bookIds.flatMap((bookId) => disk.getSongItems(bookId).map((item) => ({ bookId, slug: item.id })));

  it('tells hidden and legacy books by their settings', () => {
    for (const bookId of bookIds) {
      expect(isHiddenBook(bookId), bookId).toBe(!!books[bookId].hidden);
      expect(isLegacyBook(bookId), bookId).toBe(!!books[bookId].is_legacy);
    }

    expect(isHiddenBook('no-such-book')).toBe(false);
    expect(isLegacyBook('no-such-book')).toBe(false);
  });

  it('gives author pages to every book without the `no_authors_page` setting', () => {
    for (const bookId of bookIds) {
      expect(hasAuthorPages(bookId), bookId).toBe(!books[bookId].no_authors_page);
    }

    expect(hasAuthorPages('no-such-book')).toBe(false);
  });

  it('makes the first book of a locale that is neither legacy nor hidden its primary book', () => {
    for (const locale of disk.getLocales()) {
      const expected = bookIds.find(
        (bookId) => getBookLocale(bookId) === locale && !books[bookId].is_legacy && !books[bookId].hidden
      );

      expect(getPrimaryBookId(locale), locale).toBe(expected);
    }

    expect(getPrimaryBookId('no-such-locale')).toBeUndefined();
    expect(bookIds.filter(isPrimaryBook)).toEqual(
      bookIds.filter((bookId) => disk.getPrimaryBookId(getBookLocale(bookId)) === bookId)
    );
  });

  it('has only `canonical_to` settings that name another visible book without the setting', () => {
    const problems = bookIds.flatMap((bookId) => {
      const target = books[bookId].canonical_to;
      if (target === undefined) return [];

      if (target === bookId || !books[target]) return [`${bookId}: no other book "${target}"`];
      if (books[target].hidden) return [`${bookId}: "${target}" is hidden`];
      return books[target].canonical_to ? [`${bookId}: "${target}" has canonical_to itself`] : [];
    });

    expect(problems).toEqual([]);
  });

  it('names the `canonical_to` book as canonical for the songs it also has, the book itself otherwise', () => {
    const wrong = songs.filter(
      ({ bookId, slug }) => getCanonicalBookId(bookId, slug) !== disk.getCanonicalBookId(bookId, slug)
    );

    expect(wrong).toEqual([]);
  });

  it('keeps a markdown page and an unknown slug in their own book', () => {
    for (const bookId of bookIds) {
      const page = disk.getItems(bookId).find((item) => item.type === 'page');

      if (page) expect(getCanonicalBookId(bookId, page.id), bookId).toBe(bookId);
      expect(getCanonicalBookId(bookId, 'no-such-song'), bookId).toBe(bookId);
    }
  });

  it('gives every song one book per locale: the primary book, else another visible edition', () => {
    const slugs = [...new Set(songs.map(({ slug }) => slug))];
    const sorted = (byLocale: Record<string, string>) => JSON.stringify(Object.entries(byLocale).sort());
    const wrong = slugs.filter(
      (slug) => sorted(getSongBooksByLocale(slug)) !== sorted(disk.getSongBooksByLocale(slug))
    );

    expect(wrong).toEqual([]);
  });

  it('never gives a hidden book, a book without the song, or a page with another canonical', () => {
    const problems = [...new Set(songs.map(({ slug }) => slug))].flatMap((slug) =>
      Object.entries(getSongBooksByLocale(slug)).flatMap(([locale, bookId]) => {
        const primary = disk.getPrimaryBookId(locale);
        const ok =
          getBookLocale(bookId) === locale &&
          !books[bookId].hidden &&
          disk.hasSong(bookId, slug) &&
          disk.getCanonicalBookId(bookId, slug) === bookId &&
          (bookId === primary || !primary || !disk.hasSong(primary, slug));

        return ok ? [] : [`${slug}: ${locale} → ${bookId}`];
      })
    );

    expect(problems).toEqual([]);
  });

  it('has no book for a song that no visible book has', () => {
    expect(getSongBooksByLocale('no-such-song')).toEqual({});
  });
});
