import { pickBook } from '@/lib/books';
import { hasBookAudio } from '@/lib/audio';
import { getContentsByBookId, toListGroups } from '@/lib/contents';
import { defineRootPage } from '@/lib/pageData/routes/rootPage';
import { getContentsPageMeta } from '@/other/metadata/getContentsPageMeta';
import { ROUTE_KIND } from '@/other/router/routes';
import { BOOK_KEYS } from '@/types/book';

/** Contents: `/<bookId>/contents/`. */
export const contentsRoute = defineRootPage(ROUTE_KIND.CONTENTS, {
  data: (bookId, book) => ({
    book: pickBook(book, BOOK_KEYS.INDEX),
    groups: toListGroups(getContentsByBookId(bookId)),
    hasAudio: hasBookAudio(bookId)
  }),
  ldKey: 'CONTENTS_PAGE',
  meta: getContentsPageMeta,
  sitemap: true
});
