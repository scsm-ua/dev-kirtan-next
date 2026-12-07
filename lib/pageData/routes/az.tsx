import { pickBook } from '@/lib/books';
import { hasBookAudio } from '@/lib/audio';
import { getIndexesByBookId, toListGroups } from '@/lib/contents';
import { defineRootPage } from '@/lib/pageData/routes/rootPage';
import { getAzPageMeta } from '@/other/metadata/getAzPageMeta';
import { ROUTE_KIND } from '@/other/router/routes';
import { BOOK_KEYS } from '@/types/book';

/** Index by first line: `/<bookId>/a-z/`. */
export const azRoute = defineRootPage(ROUTE_KIND.A_Z, {
  data: (bookId, book) => ({
    book: pickBook(book, BOOK_KEYS.INDEX),
    groups: toListGroups(getIndexesByBookId(bookId)),
    hasAudio: hasBookAudio(bookId)
  }),
  ldKey: 'A_Z_PAGE',
  meta: getAzPageMeta,
  sitemap: true
});
