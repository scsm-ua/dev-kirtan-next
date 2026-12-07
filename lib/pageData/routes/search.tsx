import { pickBook } from '@/lib/books';
import { defineRootPage } from '@/lib/pageData/routes/rootPage';
import { getPagesList } from '@/lib/search';
import { getSearchPageMeta } from '@/other/metadata/getSearchPageMeta';
import { ROUTE_KIND } from '@/other/router/routes';
import { BOOK_KEYS } from '@/types/book';

/** Search: `/<bookId>/search/`. Not in the sitemap. */
export const searchRoute = defineRootPage(ROUTE_KIND.SEARCH, {
  data: (bookId, book) => ({ book: pickBook(book, BOOK_KEYS.HEAD), pages: getPagesList(bookId) }),
  meta: getSearchPageMeta
});
