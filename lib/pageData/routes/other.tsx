import { getPageBooksMap } from '@/lib/books';
import { defineRootPage } from '@/lib/pageData/routes/rootPage';
import { getOtherPageMeta } from '@/other/metadata/getOtherPageMeta';
import { ROUTE_KIND } from '@/other/router/routes';

/** Other songbooks: `/<bookId>/other/`. A `noindex` navigation page, not in the sitemap. */
export const otherRoute = defineRootPage(ROUTE_KIND.OTHER, {
  data: () => ({ booksMap: getPageBooksMap() }),
  meta: getOtherPageMeta
});
