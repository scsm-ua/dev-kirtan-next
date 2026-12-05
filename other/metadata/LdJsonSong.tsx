import { getAuthorId, getBookAuthor } from '@/lib/authors';
import { getBookDescriptionById, getCanonicalBookId, getSongBooksByLocale } from '@/lib/books';
import { getBookLocale, getIFrameUrl } from '@/other/helpers';
import { getDescription } from '@/lib/content/song/meta';
import { getSongType } from '@/lib/songTypes';
import {
  getAbsoluteUrl,
  getAuthorPath,
  getSongbookPagePath,
  getSongbookPath,
  getSongPath,
  SONGBOOK_PAGE
} from '@/other/paths';
import { getAuthorPersonId } from '@/other/metadata/LdJsonAuthor';
import { getSiteGraphNodes } from '@/other/metadata/helpers/getSiteGraphNodes';
import { getPlainSpelling } from '@/other/metadata/helpers/getPlainSpelling';
import { getSongTitle } from '@/other/metadata/helpers/getSongPageTitle';
import { SITE } from '@/other/constants';
import { translate } from '@/other/i18n';

import type { TAudio } from '@/types/resources';
import type { TSong } from '@/types/song';

/**/
type Props = {
  bookId: string;
  bookTitle: string;
  slug: string;
  song: TSong;
};

/**
 * JSON-LD of a song page. Its URLs follow the canonical and hreflang rules of
 * the page metadata (`lib/content/song/meta.ts`): the page, the composition
 * and the breadcrumb are those of the canonical book of the song. The name is
 * the plain song title; the first lines and the spellings without diacritics
 * are its other names. The composer is the `Person` of the author page, when
 * the author has a page.
 */
function LdJsonSong({ bookId, bookTitle, slug, song }: Props) {
  // BCP-47 code (ua → uk).
  const locale = getBookLocale(bookId);
  const canonicalBookId = getCanonicalBookId(bookId, slug);
  const canonicalBookTitle =
    canonicalBookId === bookId ? bookTitle : getBookDescriptionById(canonicalBookId).title;
  const url = getAbsoluteUrl(getSongPath(canonicalBookId, slug));

  const author = song.meta?.author;
  const person = author && getAuthorPerson(bookId, canonicalBookId, author);
  const name = getSongTitle(song);
  const description = getDescription(song, bookId, bookTitle, getSongType(slug));

  // The same song in the other languages: the hreflang targets of the song.
  const workTranslation = Object.entries(getSongBooksByLocale(slug))
    .filter(([otherLocale]) => otherLocale !== locale)
    .map(([otherLocale, otherBookId]) => ({
      '@type': 'MusicComposition',
      '@id': getAbsoluteUrl(getSongPath(otherBookId, slug)) + '#composition',
      inLanguage: otherLocale
    }));

  const firstLines = [
    song.meta?.first_line,
    ...[song.meta?.alt_first_lines ?? []].flat()
  ].filter(Boolean);

  // People type the names without diacritics.
  const alternateName = [
    ...new Set([...firstLines, ...[name, ...firstLines].map(getPlainSpelling)])
  ].filter((other) => other !== name);

  const composition = {
    '@type': 'MusicComposition',
    '@id': url + '#composition',
    ...(alternateName.length > 0 && { alternateName }),
    name,
    description,
    url: url,
    inLanguage: locale,
    ...(person && { composer: person, lyricist: person }),
    lyrics: {
      '@type': 'CreativeWork',
      inLanguage: locale
    },
    isPartOf: {
      '@id': SITE.ORIGIN + '#website'
    },
    about: [
      { '@type': 'Thing', name: 'Bhakti Yoga' },
      { '@type': 'Thing', name: 'Gaudiya Vaishnavism' }
    ],
    genre: ['Devotional', 'Bhajan', 'Kirtan'],
    ...(workTranslation.length > 0 && { workTranslation }),
    mainEntityOfPage: {
      '@id': url
    }
  };

  const breadcrumb = {
    '@type': 'BreadcrumbList',
    '@id': url + '#breadcrumb',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: canonicalBookTitle,
        item: getAbsoluteUrl(getSongbookPath(canonicalBookId))
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: translate(bookId, 'FOOTER.CONTENTS'),
        item: getAbsoluteUrl(
          getSongbookPagePath(canonicalBookId, SONGBOOK_PAGE.CONTENTS)
        )
      },
      {
        '@type': 'ListItem',
        position: 3,
        name
      }
    ]
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ...getSiteGraphNodes(),
      {
        '@type': 'WebPage',
        '@id': url,
        url: url,
        name,
        inLanguage: locale,
        description,
        breadcrumb: {
          '@id': url + '#breadcrumb'
        },
        mainEntity: {
          '@id': url + '#composition'
        },
        isPartOf: {
          '@id': SITE.ORIGIN + '#website'
        }
      },
      breadcrumb,
      composition
    ]
  };

  if (song.resources?.audio?.length > 0) {
    composition['audio'] = song.resources.audio.map((audio: TAudio) => ({
      '@type': 'MusicRecording',
      name: `${name} – ${audio.title}`,
      inLanguage: locale,
      url: audio.embed_url,
      byArtist: {
        '@type': 'Person',
        name: audio.title
      },
      audio: {
        '@type': 'AudioObject',
        embedUrl: getIFrameUrl(audio.embed_url)
      }
    }));
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c')
      }}
    />
  );
}

/**
 * The author of a song as a `Person`. With an author page, the node has the
 * id and the URL of that page:
 *
 *   the canonical book of the song has the author → the page of that book
 *   only this book has the author                 → the page of this book
 *   no page (no slug, `no_authors_page`)          → the name alone
 */
function getAuthorPerson(bookId: string, canonicalBookId: string, name: string) {
  const authorId = getAuthorId(bookId, name);
  if (!authorId) return { '@type': 'Person', name };

  const pageBookId = getBookAuthor(canonicalBookId, authorId) ? canonicalBookId : bookId;

  return {
    '@type': 'Person',
    '@id': getAuthorPersonId(pageBookId, authorId),
    name,
    url: getAbsoluteUrl(getAuthorPath(pageBookId, authorId))
  };
}

/**/
export default LdJsonSong;
