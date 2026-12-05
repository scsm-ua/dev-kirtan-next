import { AlternateURLs } from 'next/dist/lib/metadata/types/alternative-urls-types';

import { getBookIdList, getPrimaryBookId, isPrimaryBook } from '@/lib/books';
import { getBookLocale } from '@/other/helpers';
import { DEFAULT_LANGUAGE } from '@/other/i18n';
import { getSongbookPagePath, getSongbookPath } from '@/other/paths';
import type { TSongbookPage } from '@/other/paths';

/**
 * Canonical + language alternates of a book root or root page. The page is
 * always its own canonical. Only the page of a primary book has language
 * alternates: one per locale, each to the primary book of that locale that
 * has the page. Legacy editions and hidden books neither get nor receive them.
 */
export function getAlt(
  bookId: string,
  page?: TSongbookPage,
  hasPage: (bookId: string) => boolean = () => true
): Partial<AlternateURLs> {
  const path = (id: string) =>
    page ? getSongbookPagePath(id, page) : getSongbookPath(id);

  const canonical = path(bookId);
  if (!isPrimaryBook(bookId)) return { canonical };

  const languages: Record<string, string> = {};

  for (const locale of new Set(getBookIdList().map(getBookLocale))) {
    const primary = getPrimaryBookId(locale);
    if (primary && hasPage(primary)) languages[locale] = path(primary);
  }

  return { canonical, languages: withXDefault(languages) } as Partial<AlternateURLs>;
}

/**
 * Adds `x-default`: the version in the default language, the same for every
 * language version of a page. Left out when that version does not exist.
 */
export function withXDefault(languages: Record<string, string>): Record<string, string> {
  const fallback = languages[getBookLocale(DEFAULT_LANGUAGE)];
  return fallback ? { ...languages, 'x-default': fallback } : languages;
}
