import { getBookDescriptionById, getCanonicalBookId } from '@/lib/books';
import { SITE } from '@/other/constants';
import { getBookLocale } from '@/other/helpers';
import { translate } from '@/other/i18n';
import { getAuthorDescription } from '@/other/metadata/getAuthorPageMeta';
import { getPlainSpelling } from '@/other/metadata/helpers/getPlainSpelling';
import { getSiteGraphNodes } from '@/other/metadata/helpers/getSiteGraphNodes';
import {
  getAbsoluteUrl,
  getAuthorPath,
  getSongbookPagePath,
  getSongbookPath,
  getSongPath,
  SONGBOOK_PAGE
} from '@/other/paths';

import type { TAuthor } from '@/types/common';

/**/
type Props = {
  author: TAuthor;
  bookId: string;
};

/** `@id` of the `Person` node of an author page; song pages name it as the composer. */
export function getAuthorPersonId(bookId: string, authorId: string): string {
  return getAbsoluteUrl(getAuthorPath(bookId, authorId)) + '#person';
}

/**
 * JSON-LD of an author page:
 *
 *   CollectionPage  the page, with the description of the head
 *     about       → Person: the author; the spelling without diacritics is
 *                   the other name (people type names plainly)
 *     mainEntity  → ItemList: the songs in the order of the page, each the
 *                   `#composition` node of its song page
 *     breadcrumb  → BreadcrumbList: book → authors → author
 *
 * A song points to its canonical page, as the JSON-LD of the song does.
 */
function LdJsonAuthor({ author, bookId }: Props) {
  const url = getAbsoluteUrl(getAuthorPath(bookId, author.id));
  const personId = getAuthorPersonId(bookId, author.id);
  const plainName = getPlainSpelling(author.name);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ...getSiteGraphNodes(),
      {
        '@type': 'CollectionPage',
        '@id': url,
        url: url,
        name: author.name,
        description: getAuthorDescription(bookId, author),
        inLanguage: getBookLocale(bookId),
        about: { '@id': personId },
        mainEntity: { '@id': url + '#songs' },
        breadcrumb: { '@id': url + '#breadcrumb' },
        isPartOf: {
          '@id': SITE.ORIGIN + '#website'
        }
      },
      {
        '@type': 'Person',
        '@id': personId,
        name: author.name,
        ...(plainName !== author.name && { alternateName: plainName }),
        url: url
      },
      {
        '@type': 'ItemList',
        '@id': url + '#songs',
        numberOfItems: author.items.length,
        itemListElement: author.items.map((item, index) => {
          const songUrl = getAbsoluteUrl(getSongPath(getCanonicalBookId(bookId, item.id), item.id));

          return {
            '@type': 'ListItem',
            position: index + 1,
            item: {
              '@type': 'MusicComposition',
              '@id': songUrl + '#composition',
              name: item.title,
              url: songUrl
            }
          };
        })
      },
      {
        '@type': 'BreadcrumbList',
        '@id': url + '#breadcrumb',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: getBookDescriptionById(bookId).title,
            item: getAbsoluteUrl(getSongbookPath(bookId))
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: translate(bookId, 'AUTHORS_PAGE.LINK_FULL_TITLE'),
            item: getAbsoluteUrl(getSongbookPagePath(bookId, SONGBOOK_PAGE.AUTHORS))
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: author.name
          }
        ]
      }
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
export default LdJsonAuthor;
