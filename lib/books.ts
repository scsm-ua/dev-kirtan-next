import fs from 'node:fs';
import path from 'path';

import { getContentItemBySlug } from '@/lib/contents';
import { FILES, PATH } from '@/other/constants';
import { getBookLocale } from '@/other/helpers';
import { ITEM_TYPE } from '@/types/common';
import { BUILD_ONLY_BOOK_KEYS } from '@/types/book';
import type { TBookDescription, TBooksMap, TPageBook, TPageBooksMap } from '@/types/book';

let booksMap: TBooksMap | undefined;

/**
 * Reads the songbooks map once and reuses it (the file is static per build).
 */
export function getBooksMap(): TBooksMap {
  if (!booksMap) {
    const p = path.join(process.cwd(), PATH.DIR.SOURCE_BOOKS, FILES.SONGBOOKS);
    booksMap = JSON.parse(fs.readFileSync(p, 'utf8'));
  }

  return booksMap;
}

/**
 *
 */
export function getBookIdParamList(): Array<{ bookId: string }> {
  return Object.keys(getBooksMap())
    .map((bookId: string) => ({ bookId }));
}

/**
 *
 */
export function getBookIdList(): Array<string> {
  return Object.keys(getBooksMap());
}

/** The songbook the root page `/` shows: the first one in site order. */
export function getFirstBookId(): string {
  return getBookIdList()[0];
}

/**
 *
 */
export function getBookDescriptionById(id: string): TBookDescription {
  return getBooksMap()[id];
}

/** The book for page data: without the settings only the build reads (`BUILD_ONLY_BOOK_KEYS`). */
export function getPageBook(book: TBookDescription): TPageBook {
  const keys: ReadonlyArray<string> = BUILD_ONLY_BOOK_KEYS;

  return Object.fromEntries(Object.entries(book).filter(([key]) => !keys.includes(key))) as TPageBook;
}

/** Only the given settings of a book (`BOOK_KEYS`); no key for a setting the book does not have. */
export function pickBook<K extends keyof TBookDescription>(
  book: Partial<TBookDescription>,
  keys: ReadonlyArray<K>
): Pick<TBookDescription, K> {
  return Object.fromEntries(
    keys.filter((key) => book[key] !== undefined).map((key) => [key, book[key]])
  ) as Pick<TBookDescription, K>;
}

/** All books for page data, in site order. */
export function getPageBooksMap(): TPageBooksMap {
  return Object.fromEntries(Object.entries(getBooksMap()).map(([bookId, book]) => [bookId, getPageBook(book)]));
}

/** A hidden book is `noindex` and never a canonical or hreflang target. */
export function isHiddenBook(bookId: string): boolean {
  return !!getBooksMap()[bookId]?.hidden;
}

/** A legacy edition: visible, listed on `/<bookId>/other/`. */
export function isLegacyBook(bookId: string): boolean {
  return !!getBooksMap()[bookId]?.is_legacy;
}

/** Without author pages: the book has the `no_authors_page` setting. */
export function hasAuthorPages(bookId: string): boolean {
  const book = getBooksMap()[bookId];
  return !!book && !book.no_authors_page;
}

/**
 * `og:locale` of a book: its `locale` setting (`en-GB`, `uk-UA`) in the
 * Open Graph spelling (`en_GB`, `uk_UA`). A book without the setting gets
 * its short language (`getBookLocale`).
 */
export function getBookOgLocale(bookId: string): string {
  const locale = getBooksMap()[bookId]?.locale;
  return locale ? locale.replace('-', '_') : getBookLocale(bookId);
}

/**
 * The primary book of a locale (`en`, `uk`, …): its first book in site order
 * that is neither legacy nor hidden. `undefined` when the locale has none.
 */
export function getPrimaryBookId(locale: string): string | undefined {
  return getBookIdList().find(
    (bookId) => getBookLocale(bookId) === locale && !isLegacyBook(bookId) && !isHiddenBook(bookId)
  );
}

/**/
export function isPrimaryBook(bookId: string): boolean {
  return getPrimaryBookId(getBookLocale(bookId)) === bookId;
}

/**
 * The book whose page is the canonical one for a song of `bookId`: the book
 * named by the `canonical_to` setting when it has a song with the same slug,
 * otherwise `bookId` itself. Only songs follow the setting.
 */
export function getCanonicalBookId(bookId: string, slug: string): string {
  const target = getBooksMap()[bookId]?.canonical_to;

  return target && !isHiddenBook(target) && hasSong(bookId, slug) && hasSong(target, slug)
    ? target
    : bookId;
}

/**
 * The hreflang targets of a song: one book per locale. The primary book when
 * it has the song, otherwise the first other visible book of the locale, in
 * site order, whose page of the song is its own canonical. Never a hidden book.
 */
export function getSongBooksByLocale(slug: string): Record<string, string> {
  const visible = getBookIdList().filter((bookId) => !isHiddenBook(bookId));
  const ordered = [
    ...visible.filter(isPrimaryBook),
    ...visible.filter((bookId) => !isPrimaryBook(bookId))
  ];

  const byLocale: Record<string, string> = {};

  for (const bookId of ordered) {
    const locale = getBookLocale(bookId);
    if (locale in byLocale) continue;

    if (hasSong(bookId, slug) && getCanonicalBookId(bookId, slug) === bookId) {
      byLocale[locale] = bookId;
    }
  }

  return byLocale;
}

/** Items built before the `type` discriminator existed are songs. */
function hasSong(bookId: string, slug: string): boolean {
  const item = getBooksMap()[bookId] && getContentItemBySlug(bookId, slug);
  return !!item && (item.type ?? ITEM_TYPE.SONG) === ITEM_TYPE.SONG;
}
