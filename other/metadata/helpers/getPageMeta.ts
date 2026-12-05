import type { Metadata } from 'next';

import { getAlt } from '@/other/metadata/helpers/getAlt';
import { getBookDescriptionById } from '@/lib/books';
import { getCommonMeta } from '@/other/metadata/helpers/getCommonMeta';
import { getOG } from '@/other/metadata/helpers/getOG';
import { getPageDescription } from '@/other/metadata/helpers/getPageDescription';
import { getBookName, getBookPageTitle, getPageTitle } from '@/other/metadata/helpers/getPageTitle';
import { getSongbookPagePath, getSongbookPath } from '@/other/paths';
import { getTwitter } from '@/other/metadata/helpers/getTwitter';
import { getBookRobots } from '@/other/metadata/helpers/getBookRobots';

import type { TSongbookPage } from '@/other/paths';

/**/
type TPageMetaOptions = {
  bookId: string;
  descriptionKey: string;
  page?: TSongbookPage;
  /** Name of the page: the title becomes `{Page name} – {Book} | {Site}`. */
  pageName?: string;
  /** The whole title before the site name; wins over `pageName`. Without both, the name of the book. */
  title?: string;
  hasPage?: (bookId: string) => boolean;
  /** `noindex, follow` and no language alternates: a navigation page. */
  noindex?: boolean;
};

/**
 * Metadata of an index page of a book. The description is the translation
 * under `descriptionKey`, with the book name and song count filled in
 * (`getPageDescription`).
 */
export function getPageMeta({
  bookId,
  descriptionKey,
  page,
  pageName,
  title: pageTitle,
  hasPage,
  noindex
}: TPageMetaOptions): Partial<Metadata> {
  const book = getBookDescriptionById(bookId);

  const description = getPageDescription(bookId, descriptionKey);
  const title = getPageTitle(
    pageTitle || (pageName ? getBookPageTitle(book, pageName) : getBookName(book))
  );

  const path = page
    ? getSongbookPagePath(bookId, page)
    : getSongbookPath(bookId);

  return {
    ...getCommonMeta(),
    alternates: noindex ? { canonical: path } : getAlt(bookId, page, hasPage),
    description: description,
    openGraph: getOG(bookId, description, title, path),
    robots: getBookRobots(bookId, noindex),
    title: title,
    twitter: getTwitter(bookId, description, title)
  } as Metadata;
}
