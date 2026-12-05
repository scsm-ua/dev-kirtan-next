import { getAbsoluteUrl, getSongbookPagePath, getSongbookPath } from '@/other/paths';
import { getBookDescriptionById } from '@/lib/books';
import { getBookLocale } from '@/other/helpers';
import { getPageDescription } from '@/other/metadata/helpers/getPageDescription';
import { getSiteGraphNodes } from '@/other/metadata/helpers/getSiteGraphNodes';
import { SITE } from '@/other/constants';
import { translate } from '@/other/i18n';

import type { TSongbookPage } from '@/other/paths';

/** Groups of `source/translations.json` that have `SCHEMA.NAME` and `HEAD.DESCRIPTION`. */
export type TLdJsonPageKey =
  | 'A_Z_PAGE'
  | 'AUTHORS_PAGE'
  | 'BOOK_LIST_PAGE'
  | 'CONTENTS_PAGE';

/**/
type Props = {
  bookId: string;
  pageKey: TLdJsonPageKey;
  page?: TSongbookPage;
};

/**
 * JSON-LD of an index page: `CollectionPage` with the description of the
 * head (`getPageDescription`) and a `BreadcrumbList` (book → page; the book
 * root has none). The listed songs are not repeated here: an `ItemList` of
 * plain links gives no search feature and only doubles the HTML list.
 */
function LdJson({ bookId, pageKey, page }: Props) {
  const language = getBookLocale(bookId);
  const rootUrl = getAbsoluteUrl(getSongbookPath(bookId));
  const url = page ? getAbsoluteUrl(getSongbookPagePath(bookId, page)) : rootUrl;

  const title = translate(bookId, pageKey + '.SCHEMA.NAME');
  const description = getPageDescription(bookId, pageKey + '.HEAD.DESCRIPTION');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ...getSiteGraphNodes(),
      {
        '@type': 'CollectionPage',
        '@id': url,
        url: url,
        name: title,
        description: description,
        inLanguage: language,
        ...(page && { breadcrumb: { '@id': url + '#breadcrumb' } }),
        isPartOf: {
          '@id': SITE.ORIGIN + '#website'
        }
      },
      ...(page
        ? [
            {
              '@type': 'BreadcrumbList',
              '@id': url + '#breadcrumb',
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: getBookDescriptionById(bookId).title,
                  item: rootUrl
                },
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: translate(bookId, pageKey + '.LINK_FULL_TITLE')
                }
              ]
            }
          ]
        : [])
    ]
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c')
      }}
    />
  );
}

/**/
export default LdJson;

/*
* if (i18n_page && i18n) {
            title = i18n(i18n_page + '.SCHEMA.NAME');
            description = i18n(i18n_page + '.SCHEMA.DESCRIPTION');
        }

        const content = {
            '@context': 'https://schema.org',
            '@graph': [
                {
                    "@type": "Organization",
                    "@id": "https://scsmath.com/#organization",
                    "name": "Sri Chaitanya Saraswat Math",
                    "url": "https://scsmath.com/"
                },
                {
                    '@type': 'WebSite',
                    '@id': ORIGIN + '/#website',
                    'url': ORIGIN + '/',
                    'name': 'Kirtan Site',
                    "description": "A digital Vaishnava songbook with lyrics, translations, and audio recordings.",
                    "publisher": {
                        "@id": "https://scsmath.com/#organization",
                    }
                },
                {
                    '@type': 'CollectionPage',
                    '@id': url,
                    'url': url,
                    'name': title,
                    'description': description,
                    'inLanguage': language || 'en',
                    'isPartOf': {
                        '@id': ORIGIN + '/#website'
                    }
                }
            ]
        };
*
* */

/*
*   const jsonLd: WithContext<Book> = {
    '@context': 'https://schema.org',
    '@type': 'Book',

     //audience
     //author
     //genre
     // maintainer
     // sourceOrganization
     // teaches

creator: CREATOR,
  description: description,
  image: imgSrc,
  inLanguage: bookId.slice(0, 2),
  keywords: KEYWORDS,
  name: title,
  publisher: PUBLISHER,
  sourceOrganization: 'https://scsmath.com/',
  teaches: 'Bhakti yoga',
  thumbnailUrl: imgSrc,
  url: SITE.ORIGIN + bookId
};
* */
