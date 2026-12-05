import type { Metadata } from 'next';

import { isPrimaryBook } from '@/lib/books';
import { SITE } from '@/other/constants';
import { translate } from '@/other/i18n';
import { getPageMeta } from '@/other/metadata/helpers/getPageMeta';
import type { BookListPageProps } from '@/types/book';

/**
 * The songbook list is the home page of a language. In a primary book it has
 * a site-level title that starts with the site name; another edition of the
 * language keeps the name of its book, so the two titles differ.
 */
export async function getBookListPageMeta({
  params
}: BookListPageProps): Promise<Partial<Metadata>> {
  const { bookId } = await params;
  const meta = getPageMeta({
    bookId,
    descriptionKey: 'BOOK_LIST_PAGE.HEAD.DESCRIPTION'
  });

  if (!isPrimaryBook(bookId)) return meta;

  const title = `${SITE.NAME} – ${translate(bookId, 'BOOK_LIST_PAGE.HEAD.TITLE')}`;

  return {
    ...meta,
    openGraph: { ...meta.openGraph, title },
    title,
    twitter: { ...meta.twitter, title }
  };
}
