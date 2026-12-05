import { notFound } from 'next/navigation';

import AppDocument from '@/components/app/AppDocument';
import { getBookIdList } from '@/lib/books';
import { loadPageData } from '@/lib/pageData/loaders';
import { SERVER_ROUTES } from '@/lib/pageData/routes';

import type { Metadata } from 'next';
import type { TRouteKind, TRouteOf } from '@/lib/pageData/routes/types';

/**
 * Body of the HTML page file of one route kind (a `page.tsx` under
 * `app/[bookId]/`). The
 * page file only names the kind (Next needs the file and a literal
 * `dynamicParams`); everything else comes from the route object.
 */
export function definePage<K extends TRouteKind>(kind: K) {
  type TParams = Omit<TRouteOf<K>, 'kind'>;

  const serverRoute = SERVER_ROUTES[kind];
  const toRoute = (params: TParams) => ({ kind, ...params }) as TRouteOf<K>;

  const toParams = (route: TRouteOf<K>): TParams => {
    const params: Partial<TRouteOf<K>> = { ...route };
    delete params.kind;

    return params as TParams;
  };

  /** Params of every page of this kind that the book has. */
  const listBookPages = (bookId: string): Array<TParams> => serverRoute.list(bookId).map(toParams);

  /** The same for all books, in site order. */
  const listAllPages = (): Array<TParams> => getBookIdList().flatMap(listBookPages);

  return {
    /**/
    async generateMetadata({ params }: { params: Promise<TParams> }): Promise<Partial<Metadata>> {
      return serverRoute.meta(toRoute(await params));
    },

    /**
     * Next calls this once per book, with `{ bookId }` of the root layout:
     *
     *   author page, `en`     → [{ bookId: 'en', authorId: 'kalidas' }, …]
     *   author page, `ru-kdm` → no author pages: the list of all books instead
     *
     * Never `[]` for a book: with `output: 'export'` Next would then drop
     * this page for every book and fail the build.
     */
    generateStaticParams({ params }: { params?: { bookId?: string } } = {}): Array<TParams> {
      // Called without a book (tests, a page file above `[bookId]`).
      if (!params?.bookId) return listAllPages();

      const pagesOfBook = listBookPages(params.bookId);
      if (pagesOfBook.length > 0) return pagesOfBook;

      return listAllPages();
    },

    /**/
    async Page({ params }: { params: Promise<TParams> }) {
      const page = await loadPageData(toRoute(await params));
      if (!page) notFound();

      return <AppDocument extras={serverRoute.jsonLd?.(page)} page={page} />;
    }
  };
}
