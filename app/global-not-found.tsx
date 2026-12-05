import '../styles/index.scss';
import { getBooksMap } from '@/lib/books';
import NotFound from '@/components/notFound/NotFound';
import { DEFAULT_LANGUAGE, translate } from '@/other/i18n';
import { getPageTitle } from '@/other/metadata/helpers/getPageTitle';

import type { Metadata } from 'next';

/**
 * Head of the static `404.html`, in the default language: the page itself
 * sets the title in the language of the reader's book. Next adds `noindex`.
 */
export const metadata: Metadata = {
  description: translate(DEFAULT_LANGUAGE, 'NOT_FOUND_PAGE.SCHEMA.DESCRIPTION'),
  title: getPageTitle(translate(DEFAULT_LANGUAGE, 'NOT_FOUND_PAGE.TITLE'))
};

/**
 *
 */
async function NotFoundPage() {
  const booksMap = getBooksMap();
  return <NotFound booksMap={booksMap} />;
}

/**/
export default NotFoundPage;
