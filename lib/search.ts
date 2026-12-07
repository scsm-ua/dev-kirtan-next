import { getContentsByBookId, getItemPages } from '@/lib/contents';
import { getSongPathWithPage } from '@/other/paths';
import type { TContentGroup, TContentItem } from '@/types/common';
import type { TPage } from '@/types/search';

/**
 *
 */
export function getPagesList(bookId: string): Array<TPage> {
  const pagesMap = new Map<string, TPage>();

  getContentsByBookId(bookId).forEach((group: TContentGroup) =>
    group.items.forEach((item: TContentItem) =>
      getItemPages(item).forEach((page: string) =>
        pagesMap.set(page, {
          page: page + '',
          path: getSongPathWithPage(bookId, item, page),
          title: item.title
        })
      )
    )
  );

  return Array.from(pagesMap)
    .sort(
      (a: [string, TPage], b: [string, TPage]) =>
        parseFloat(a[0]) - parseFloat(b[0])
    )
    .map((item: [string, TPage]) => item[1]);
}
