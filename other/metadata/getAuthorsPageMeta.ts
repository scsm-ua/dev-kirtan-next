import type { Metadata } from 'next';

import { hasAuthorPages } from '@/lib/books';
import { getPageMeta } from '@/other/metadata/helpers/getPageMeta';
import { translate } from '@/other/i18n';
import { SONGBOOK_PAGE } from '@/other/paths';
import type { BookListPageProps } from '@/types/book';

/** Head of `/<bookId>/authors/`. */
export async function getAuthorsPageMeta({
  params
}: BookListPageProps): Promise<Partial<Metadata>> {
  const { bookId } = await params;

  return getPageMeta({
    bookId,
    descriptionKey: 'AUTHORS_PAGE.HEAD.DESCRIPTION',
    // Language versions only in the books that have the page.
    hasPage: hasAuthorPages,
    page: SONGBOOK_PAGE.AUTHORS,
    pageName: translate(bookId, 'AUTHORS_PAGE.LINK_FULL_TITLE')
  });
}
