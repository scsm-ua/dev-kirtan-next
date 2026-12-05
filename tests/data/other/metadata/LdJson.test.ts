import { describe, expect, it } from 'vitest';

import LdJson from '@/other/metadata/LdJson';
import { getPageDescription } from '@/other/metadata/helpers/getPageDescription';
import { translate } from '@/other/i18n';
import { getAbsoluteUrl } from '@/other/paths';
import { getBookLocale } from '@/other/helpers';
import { getBookIds, getBooksMap } from '@/tests/helpers/books';
import { findBrokenReferences, getNode, readLdJson } from '@/tests/helpers/ldJson';

describe.each(getBookIds())('LdJson for %s', (bookId) => {
  const url = getAbsoluteUrl(`/${bookId}/contents/`);
  const { '@context': context, '@graph': graph } = readLdJson(
    LdJson({ bookId, pageKey: 'CONTENTS_PAGE', page: 'contents' })
  );

  it('is a schema.org graph whose references all resolve', () => {
    expect(context).toBe('https://schema.org');
    expect(findBrokenReferences(graph)).toEqual([]);
  });

  it('describes the page as a collection in the book language, with the description of the head', () => {
    expect(getNode(graph, 'CollectionPage')).toMatchObject({
      '@id': url,
      url,
      name: translate(bookId, 'CONTENTS_PAGE.SCHEMA.NAME'),
      description: getPageDescription(bookId, 'CONTENTS_PAGE.HEAD.DESCRIPTION'),
      inLanguage: getBookLocale(bookId),
      breadcrumb: { '@id': `${url}#breadcrumb` }
    });
  });

  it('has a breadcrumb from the book to the page', () => {
    expect(getNode(graph, 'BreadcrumbList').itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: getBooksMap()[bookId].title, item: getAbsoluteUrl(`/${bookId}/`) },
      { '@type': 'ListItem', position: 2, name: translate(bookId, 'CONTENTS_PAGE.LINK_FULL_TITLE') }
    ]);
  });

  it('does not repeat the listed songs: no item list', () => {
    expect(getNode(graph, 'CollectionPage').mainEntity).toBeUndefined();
    expect(graph.map((node) => node['@type'])).toEqual([
      'Organization',
      'WebSite',
      'CollectionPage',
      'BreadcrumbList'
    ]);
  });

  it('uses the book root when no page is given: no breadcrumb', () => {
    const { '@graph': rootGraph } = readLdJson(LdJson({ bookId, pageKey: 'BOOK_LIST_PAGE' }));
    const page = getNode(rootGraph, 'CollectionPage');

    expect(page.url).toBe(getAbsoluteUrl(`/${bookId}/`));
    expect(page.breadcrumb).toBeUndefined();
    expect(page.mainEntity).toBeUndefined();
    expect(rootGraph.map((node) => node['@type'])).toEqual(['Organization', 'WebSite', 'CollectionPage']);
    expect(findBrokenReferences(rootGraph)).toEqual([]);
  });
});
