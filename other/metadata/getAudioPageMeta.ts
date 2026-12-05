import type { Metadata } from 'next';

import { listDescription, withDescription } from '@/other/metadata/helpers/listDescription';
import { getPageMeta } from '@/other/metadata/helpers/getPageMeta';
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH } from '@/other/metadata/helpers/constants';
import { fitPageTitle, getBookName, getPageTitle } from '@/other/metadata/helpers/getPageTitle';
import { getCapitalizedFirstLine } from '@/other/metadata/helpers/getSongPageTitle';
import { getBookDescriptionById, isPrimaryBook } from '@/lib/books';
import { getSingers, getSingerTracks, hasBookAudio, hasSinger } from '@/lib/audio';
import { getAudioSingerPage, SONGBOOK_PAGE } from '@/other/paths';
import { translate } from '@/other/i18n';
import type { TSinger } from '@/types/audio';
import type { BookListPageProps, SingerPageProps } from '@/types/book';

/**/
export async function getAudioPageMeta({
  params
}: BookListPageProps): Promise<Partial<Metadata>> {
  const { bookId } = await params;
  const book = getBookDescriptionById(bookId);
  const meta = getPageMeta({
    bookId,
    descriptionKey: 'AUDIO_PAGE.SCHEMA.DESCRIPTION',
    page: SONGBOOK_PAGE.AUDIO,
    title: `${translate(bookId, 'AUDIO_PAGE.LINK_FULL_TITLE')} – ${book.title_full_short || book.title}`,
    hasPage: hasBookAudio
  });

  if (!hasBookAudio(bookId)) return meta;

  return withDescription(
    meta,
    listDescription(
      translate(bookId, 'AUDIO_PAGE.SCHEMA.DESCRIPTION').replace(/\.$/, ''),
      getSingers(bookId).map((singer) => singer.name)
    )
  );
}

/**
 * `<title>` of a singer page: the singer and the words "audio recordings".
 *
 *   primary book    → `{Singer} – kirtan audio recordings | {Site}`
 *   another edition → `{Singer} – kirtan audio recordings – {Book} | {Site}`
 *
 * An edition always names its book, so its title differs from the one of the
 * primary book of the language. The primary book names itself only when the
 * whole title fits. The site name is left out when the title is too long with
 * it, as on a song page.
 */
export function getSingerTitle(bookId: string, singer: TSinger): string {
  const title = translate(bookId, 'AUDIO_PAGE.HEAD.SINGER_TITLE').replaceAll('{singer}', singer.name);
  const withBook = `${title} – ${getBookName(getBookDescriptionById(bookId))}`;

  if (!isPrimaryBook(bookId)) return fitPageTitle(withBook);

  return getPageTitle(withBook).length <= MAX_TITLE_LENGTH ? getPageTitle(withBook) : fitPageTitle(title);
}

/**
 * Description of a singer page: a lead-in with the name and the number of
 * recordings, then the first lines of the songs in the order of the page, as
 * many whole ones as fit.
 *
 *   `{Singer} – kirtan and bhajan audio recordings (19): Āmāra jīvana sadā
 *   pāpe rata, Ātma-nivedana tuyā pade kari…`
 *
 * The same text is in Open Graph and the JSON-LD.
 */
export function getSingerDescription(bookId: string, singer: TSinger): string {
  const lead = translate(bookId, 'AUDIO_PAGE.HEAD.SINGER_DESCRIPTION')
    .replaceAll('{singer}', singer.name)
    .replaceAll('{count}', String(singer.count));
  // A singer can have two recordings of one song.
  const firstLines = new Set(
    getSingerTracks(bookId, singer.id).map((track) => getCapitalizedFirstLine(track.label))
  );

  return listDescription(
    lead,
    [...firstLines],
    // A long first line is left out, so that the text is not much shorter than the limit.
    { maxLength: MAX_DESCRIPTION_LENGTH, skipLong: true }
  );
}

/** Head of `/<bookId>/audio/<singerId>/`. */
export async function getAudioSingerPageMeta({
  params
}: SingerPageProps): Promise<Partial<Metadata>> {
  const { bookId, singerId } = await params;
  const singer = getSingers(bookId).find((s) => s.id === singerId);
  const meta = getPageMeta({
    bookId,
    descriptionKey: 'AUDIO_PAGE.SCHEMA.DESCRIPTION',
    page: getAudioSingerPage(singerId),
    hasPage: (id: string) => hasSinger(id, singerId)
  });

  if (!singer) return meta;

  const title = getSingerTitle(bookId, singer);

  return withDescription(
    {
      ...meta,
      openGraph: { ...meta.openGraph, title },
      title,
      twitter: { ...meta.twitter, title }
    },
    getSingerDescription(bookId, singer)
  );
}
