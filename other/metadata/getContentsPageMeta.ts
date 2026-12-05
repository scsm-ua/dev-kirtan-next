import type { Metadata } from 'next';

import { getPageMeta } from '@/other/metadata/helpers/getPageMeta';
import { translate } from '@/other/i18n';
import { SONGBOOK_PAGE } from '@/other/paths';
import type { BookListPageProps } from '@/types/book';

/**
 *
 */
export async function getContentsPageMeta({
  params
}: BookListPageProps): Promise<Partial<Metadata>> {
  const { bookId } = await params;

  return getPageMeta({
    bookId,
    descriptionKey: 'CONTENTS_PAGE.HEAD.DESCRIPTION',
    page: SONGBOOK_PAGE.CONTENTS,
    pageName: translate(bookId, 'CONTENTS_PAGE.LINK_FULL_TITLE')
  });
}
