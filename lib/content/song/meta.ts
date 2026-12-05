import { getBooksMap, getCanonicalBookId, getSongBooksByLocale, isLegacyBook } from '@/lib/books';
import { DEFAULT_SONG_TYPE, getSongType } from '@/lib/songTypes';
import { getBookLocale } from '@/other/helpers';
import { withXDefault } from '@/other/metadata/helpers/getAlt';
import { getCommonMeta } from '@/other/metadata/helpers/getCommonMeta';
import { getOG } from '@/other/metadata/helpers/getOG';
import {
  capitalize,
  getSongAuthor,
  getSongCapitalizedFirstLine,
  getSongPageTitle,
  getSongTitle,
  getSongTitleTag
} from '@/other/metadata/helpers/getSongPageTitle';
import { getSongPath } from '@/other/paths';
import { getTwitter } from '@/other/metadata/helpers/getTwitter';
import { KEYWORDS, MAX_DESCRIPTION_LENGTH } from '@/other/metadata/helpers/constants';
import { getBookRobots } from '@/other/metadata/helpers/getBookRobots';
import { SITE } from '@/other/constants';
import { translate } from '@/other/i18n';

import type { Metadata } from 'next';
import type { TMetaCtx } from '@/lib/content/handler';
import type { TSongType } from '@/lib/songTypes';
import type { TSong } from '@/types/song';

/**
 * Metadata for a song item. The `<title>` is the first line of the song, the
 * shared title (`og:title`) its title and author. The canonical (and `og:url`)
 * is the page of the canonical book of the song (`canonical_to`), normally the
 * page itself.
 */
export async function getSongMeta(
  song: TSong,
  { bookId, slug }: TMetaCtx
): Promise<Partial<Metadata>> {
  const title = getSongPageTitle(song);

  const booksMap = getBooksMap();
  const description = getDescription(song, bookId, booksMap[bookId]?.title ?? '', getSongType(slug));
  const canonical = getSongPath(getCanonicalBookId(bookId, slug), slug);
  const languages = getLanguages(bookId, slug);

  const author = getSongAuthor(song);
  const authors = author ? [{ name: author }] : void 0;

  return {
    ...getCommonMeta(),
    alternates: {
      canonical,
      ...(languages && { languages })
    },
    authors: authors,
    description: description,
    keywords: getKeywords(song, authors),
    openGraph: getOG(bookId, description, title, canonical, 'music.song'),
    robots: getBookRobots(bookId),
    title: getSongTitleTag(song, getTitleSuffix(bookId)),
    twitter: getTwitter(bookId, description, title)
  } as Metadata;
}

/**
 * What stands after the first line in the `<title>`: the site name. A legacy
 * edition that keeps its own pages in search (no `canonical_to`) names itself
 * instead, so its title differs from the title of the same song in the primary
 * book.
 */
function getTitleSuffix(bookId: string): string {
  const book = getBooksMap()[bookId];

  return book && isLegacyBook(bookId) && !book.canonical_to ? book.title : SITE.NAME;
}

/** What the page of a song has, in the order the description names it. */
function getFeatures(song: TSong): string[] {
  const verses = song.verses ?? [];
  const audio = song.resources?.audio ?? [];

  return [
    verses.some((verse) => verse.text?.length > 0) && 'LYRICS',
    // `translation: no` decides first; without it the verses do: some songs
    // have no translation and no mark. Only the description looks this close:
    // `has.translation` of a contents item and the export read the mark alone.
    song.meta?.translation !== 'no' && verses.some((verse) => verse.translation?.length > 0) && 'TRANSLATION',
    verses.some((verse) => verse.word_by_word?.length > 0) && 'WORD_BY_WORD',
    audio.length > 0 && 'AUDIO'
  ].filter(Boolean) as string[];
}

/** The singers of the recordings of a song, each once, in the order of the page. */
function getSingerNames(song: TSong): string[] {
  return [...new Set((song.resources?.audio ?? []).map((audio) => audio.title).filter(Boolean))];
}

/** The first `count` names; `…` when some are left out. */
const listSingers = (names: string[], count: number) =>
  names.slice(0, count).join(', ') + (count < names.length ? '…' : '');

/** Letters and digits of a text, without diacritics and case: the same for two spellings of a line. */
const toLetters = (text: string) =>
  text.normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();

/** `text` as a sentence: with a full stop, unless it already ends a sentence. */
const toSentence = (text: string) => (/[.!?…][”’»)]*$/.test(text) ? text : `${text}.`);

/**
 * Description of a song page. It starts with the first line (people search by
 * it) and lists only what the page really has: lyrics, a translation,
 * word-by-word, audio. The title (when it is not the first line again), what
 * the item is and by whom, and the book are added in this order while the text
 * stays inside the length search engines show; an author who does not fit is
 * left out and the kind stays. `type` (`getSongType`) chooses the word for the
 * kind: a song, a praṇām mantra.
 */
export function getDescription(
  song: TSong,
  bookId: string,
  bookTitle: string,
  type: TSongType = DEFAULT_SONG_TYPE
): string {
  const text = (key: string) => translate(bookId, `SONG_PAGE.META_DESCRIPTION.${key}`);

  const firstLine = getSongCapitalizedFirstLine(song);
  const title = getSongTitle(song);
  const author = getSongAuthor(song);
  const features = capitalize(getFeatures(song).map(text).join(', '));
  const singers = getSingerNames(song);
  // `pranam-mantra` → `PRANAM_MANTRA`.
  const kind = type.toUpperCase().replace(/-/g, '_');

  type TParts = { title?: string; kind?: string; singers?: string; book?: string };

  const compose = (parts: TParts) =>
    [
      parts.title ? `${firstLine} — ${parts.title}` : firstLine,
      parts.kind,
      // Audio is the last feature, so the singers follow it: `…, audio recordings: A, B`.
      parts.singers ? `${features}: ${parts.singers}` : features,
      parts.book
    ]
      .filter(Boolean)
      .map(toSentence)
      .join(' ');

  // Each part with its wordings, the fuller one first: the first that fits is taken.
  const optional: Array<[keyof TParts, string[]]> = [
    ['title', toLetters(firstLine).startsWith(toLetters(title)) ? [] : [title]],
    ['kind', [author && text(`${kind}_BY`).replace('{author}', author), text(kind)]],
    // All singers, then one less each time; `…` says that not every singer is named.
    ['singers', singers.map((_, i) => listSingers(singers, singers.length - i))],
    ['book', [bookTitle && text('BOOK').replace('{book}', bookTitle)]]
  ];
  const parts: TParts = {};

  for (const [name, wordings] of optional) {
    parts[name] = wordings
      .filter(Boolean)
      .find((wording) => compose({ ...parts, [name]: wording }).length <= MAX_DESCRIPTION_LENGTH);
  }

  return compose(parts);
}

/**
 *
 */
function getKeywords(song: TSong, authors?: Array<{ name: string }>): Array<string> {
  const keywords = [...KEYWORDS];

  if (authors?.length > 0) {
    keywords.push(authors[0].name);
  }

  keywords.push(song.title[0]);

  return keywords;
}

/**
 * hreflang of a song page: one entry per locale (`getSongBooksByLocale`).
 * Only the page that is the entry of its own locale carries them, so that
 * every link is returned; any other page (a legacy edition whose song is in
 * the primary book, a hidden book) has none.
 */
function getLanguages(bookId: string, slug: string): Record<string, string> | undefined {
  const byLocale = getSongBooksByLocale(slug);
  if (byLocale[getBookLocale(bookId)] !== bookId) return undefined;

  return withXDefault(
    Object.fromEntries(
      Object.entries(byLocale).map(([locale, id]) => [locale, getSongPath(id, slug)])
    )
  );
}
