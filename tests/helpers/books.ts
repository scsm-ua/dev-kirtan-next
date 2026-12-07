import { readFileSync } from 'node:fs';
import path from 'node:path';

import { getBookLocale } from '@/other/helpers';

import type { TBooksMap } from '@/types/book';
import type { TContentGroup, TContentItem } from '@/types/common';
import type { TSong } from '@/types/song';

/**
 * Reads the processed songbooks (`source/books/`) straight from disk, so the
 * tests do not depend on the `lib/` code they check.
 */

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const BOOKS_DIR = path.join(ROOT, 'source/books');

/** A contents item as the pipeline writes it. */
export type TItem = TContentItem & { author: string | null };

/** A song file as the pipeline writes it: no fields derived by `lib/song.ts`. */
export type TSongFile = Pick<TSong, 'author' | 'resources' | 'subtitle' | 'title' | 'verses'> & {
  meta: TSong['meta'];
};

const cache = new Map<string, unknown>();

/** Parsed JSON file. The result is shared between callers: do not change it. */
export function readJson<T>(...pathParts: string[]): T {
  const file = path.join(...pathParts);
  if (!cache.has(file)) cache.set(file, JSON.parse(readFileSync(file, 'utf8')));

  return cache.get(file) as T;
}

/**/
export function getBooksMap(): TBooksMap {
  return readJson(BOOKS_DIR, 'songbooks.json');
}

/**
 * The books as page data has them: without the settings only the build reads
 * (the audio filter, the canonical book, the locale, the render settings).
 */
export function getPageBooksMap(): TBooksMap {
  return Object.fromEntries(
    Object.entries(getBooksMap()).map(([bookId, book]) => [
      bookId,
      Object.fromEntries(
        Object.entries(book).filter(([key]) => !['audio', 'canonical_to', 'locale', 'render'].includes(key))
      ) as TBooksMap[string]
    ])
  );
}

/**
 * What a page has of its book: only these settings, and no key for a setting
 * the book does not have.
 */
export function getBookFields(bookId: string, keys: string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(getBooksMap()[bookId]).filter(([key]) => keys.includes(key)));
}

/**/
export function getBookIds(): string[] {
  return Object.keys(getBooksMap());
}

/** A file of one book, e.g. `a-z.json`. */
export function readBookFile<T>(bookId: string, file: string): T {
  return readJson(BOOKS_DIR, bookId, file);
}

/** Every contents item in order; a song listed twice is here twice. */
export function getItems(bookId: string): TItem[] {
  return readBookFile<TContentGroup[]>(bookId, 'contents.json').flatMap(
    (group) => group.items as TItem[]
  );
}

/** Songs of a book, each one once. */
export function getSongItems(bookId: string): TItem[] {
  const seen = new Set<string>();

  return getItems(bookId).filter((item) => {
    if (item.type !== 'song' || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

/** Markdown pages of a book, each one once. */
export function getPageItems(bookId: string): TItem[] {
  const seen = new Set<string>();

  return getItems(bookId).filter((item) => {
    if (item.type !== 'page' || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

/**
 * Slugs of the authors of a book that have a page, as `source/authors.json`
 * lists them (not in the order of the book). None for a book with the
 * `no_authors_page` setting.
 */
export function getAuthorIds(bookId: string): string[] {
  if (getBooksMap()[bookId].no_authors_page) return [];

  const map = readJson<Record<string, Array<Record<string, string>>>>(ROOT, 'source/authors.json');

  return Object.keys(map).filter((id) => map[id].some((pair) => bookId in pair));
}

/**
 * The slug `source/authors.json` gives the name a book uses for an author:
 * the id of the author's page in that book. Nothing for a name without a
 * slug and for a book with the `no_authors_page` setting.
 */
export function getAuthorIdByName(bookId: string, name: string): string | undefined {
  if (getBooksMap()[bookId].no_authors_page) return undefined;

  const map = readJson<Record<string, Array<Record<string, string>>>>(ROOT, 'source/authors.json');

  return Object.keys(map).find((id) => map[id].some((pair) => pair[bookId] === name));
}

/**/
export function readSong(bookId: string, slug: string): TSongFile {
  return readJson(BOOKS_DIR, bookId, 'songs', `${slug}.json`);
}

/** Locales (`en`, `uk`, …) of the books, in site order. */
export function getLocales(): string[] {
  return [...new Set(getBookIds().map(getBookLocale))];
}

/** The first book of a locale, in site order, that is neither legacy nor hidden. */
export function getPrimaryBookId(locale: string): string | undefined {
  const books = getBooksMap();

  return getBookIds().find(
    (bookId) => getBookLocale(bookId) === locale && !books[bookId].is_legacy && !books[bookId].hidden
  );
}

/**/
export function hasSong(bookId: string, slug: string): boolean {
  return getSongItems(bookId).some((item) => item.id === slug);
}

/** The book whose page is the canonical one for a song of `bookId` (the `canonical_to` setting). */
export function getCanonicalBookId(bookId: string, slug: string): string {
  const target = getBooksMap()[bookId].canonical_to;
  return target && hasSong(target, slug) ? target : bookId;
}

/**
 * The book each locale shows a song in (its hreflang target): the primary book
 * when it has the song, otherwise the first other visible book of the locale
 * whose page of the song is its own canonical.
 */
export function getSongBooksByLocale(slug: string): Record<string, string> {
  const books = getBooksMap();
  const byLocale: Record<string, string> = {};

  for (const locale of getLocales()) {
    const primary = getPrimaryBookId(locale);
    const candidates = getBookIds().filter(
      (bookId) => getBookLocale(bookId) === locale && !books[bookId].hidden && bookId !== primary
    );
    const found = [...(primary ? [primary] : []), ...candidates].find(
      (bookId) => hasSong(bookId, slug) && getCanonicalBookId(bookId, slug) === bookId
    );

    if (found) byLocale[locale] = found;
  }

  return byLocale;
}
