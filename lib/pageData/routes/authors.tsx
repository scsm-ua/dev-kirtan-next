import { getAuthorId } from '@/lib/authors';
import { hasAuthorPages } from '@/lib/books';
import { getAuthorsByBookId } from '@/lib/contents';
import { translate } from '@/other/i18n';
import { getAuthorsPageMeta } from '@/other/metadata/getAuthorsPageMeta';
import LdJson from '@/other/metadata/LdJson';
import { SONGBOOK_PAGE } from '@/other/paths';
import { ROUTE_KIND } from '@/other/router/routes';

import type { TServerRoute } from '@/lib/pageData/routes/types';
import type { TContentGroup, TContentItem } from '@/types/common';

/**
 * Authors: `/<bookId>/authors/`. Only a book with author pages has it: the
 * page lists the authors that have a page (`no_authors_page` in
 * `source/songbooks.json`).
 */
export const authorsRoute: TServerRoute<'authors'> = {
  jsonLd: ({ route }) => <LdJson bookId={route.bookId} page={SONGBOOK_PAGE.AUTHORS} pageKey="AUTHORS_PAGE" />,

  list: (bookId) => (hasAuthorPages(bookId) ? [{ kind: ROUTE_KIND.AUTHORS, bookId }] : []),

  async load({ bookId }, book) {
    if (!hasAuthorPages(bookId)) return null;

    return { data: { book, ...getAuthorsData(bookId) }, kind: ROUTE_KIND.AUTHORS };
  },

  meta: ({ bookId }) => getAuthorsPageMeta({ params: Promise.resolve({ bookId }) }),

  sitemap: true
};

/**
 * Authors page groups. Songs show by first line (the title stays as a tooltip);
 * songs without an author go into a separate `unknown` group. A group whose
 * author has a page (`lib/authors.ts`) carries the id of that author.
 */
export function getAuthorsData(bookId: string): {
  groups: Array<TContentGroup>;
  unknown?: TContentGroup;
} {
  const contents = getAuthorsByBookId(bookId);
  const noAuthor = contents.find((g: TContentGroup) => !g.name && g.items.length > 0);

  return {
    groups: contents
      .filter((g: TContentGroup) => g.name)
      .map(byFirstLine)
      .map((g: TContentGroup) => withAuthorId(bookId, g)),
    unknown: noAuthor
      ? byFirstLine({
          items: noAuthor.items,
          name: translate(bookId, 'AUTHORS_PAGE.UNKNOWN_AUTHOR')
        })
      : undefined
  };
}

/** No `authorId` key at all for an author without a page: page data is plain JSON. */
function withAuthorId(bookId: string, group: TContentGroup): TContentGroup {
  const authorId = getAuthorId(bookId, group.name);

  return authorId ? { ...group, authorId } : group;
}

/** Order comes pre-sorted from authors.json. */
function byFirstLine(group: TContentGroup): TContentGroup {
  const items = group.items.map((item: TContentItem) => ({
    ...item,
    title: item.aliasName || item.title,
    aliasName: item.title
  }));
  return { ...group, items };
}
