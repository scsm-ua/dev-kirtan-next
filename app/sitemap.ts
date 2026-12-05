import type { MetadataRoute } from 'next';

import { getBookIdList, isHiddenBook } from '@/lib/books';
import { listRoutes } from '@/lib/pageData';
import { SERVER_ROUTES } from '@/lib/pageData/routes';
import { getAbsoluteUrl } from '@/other/paths';
import { getRoutePath } from '@/other/router/routes';

import type { TRouteKind, TRouteOf, TServerRoute } from '@/lib/pageData/routes/types';

/**/
export const dynamic = 'force-static';

/**
 * Only indexable pages that are their own canonical: every page of the visible
 * books whose route object says `sitemap`, in the order of the URL table.
 */
async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return getBookIdList()
    .filter((bookId) => !isHiddenBook(bookId))
    .flatMap((bookId) => listRoutes(bookId))
    .filter(isInSitemap)
    .map((route) => ({ url: getAbsoluteUrl(getRoutePath(route)) })); // Paths end with `/` to prevent redirects.
}

/**/
function isInSitemap<K extends TRouteKind>(route: TRouteOf<K>): boolean {
  const flag = (SERVER_ROUTES[route.kind] as unknown as TServerRoute<K>).sitemap;
  return typeof flag === 'function' ? flag(route) : !!flag;
}

/**/
export default sitemap;
