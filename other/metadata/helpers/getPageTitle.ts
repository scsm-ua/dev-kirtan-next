import { SITE } from '@/other/constants';
import { MAX_TITLE_LENGTH } from '@/other/metadata/helpers/constants';

import type { TBookDescription } from '@/types/book';

/**
 *
 */
export function getPageTitle(title: string): string {
  return `${title} | ${SITE.NAME}`
}

/**
 * `{title} | {suffix}` when both fit a result title, else `title` alone.
 * `suffix` is the site name unless a page names something else there.
 */
export function fitPageTitle(title: string, suffix: string = SITE.NAME): string {
  const full = `${title} | ${suffix}`;

  return full.length > MAX_TITLE_LENGTH ? title : full;
}

/** The name of a book in titles and descriptions: its short full title when it has one. */
export function getBookName(book: TBookDescription): string {
  return book.title_full_short || book.title;
}

/** `{Page name} – {Book}`: the title of a page of a book, before the site name. */
export function getBookPageTitle(book: TBookDescription, pageName: string): string {
  return `${pageName} – ${getBookName(book)}`;
}
