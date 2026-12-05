import { getBookLocale, getIFrameUrl } from '@/other/helpers';
import {
  getAbsoluteUrl,
  getAudioSingerPath,
  getSongbookPagePath,
  getSongbookPath,
  getSongPath,
  SONGBOOK_PAGE
} from '@/other/paths';
import { getSingerDescription } from '@/other/metadata/getAudioPageMeta';
import { getSiteGraphNodes } from '@/other/metadata/helpers/getSiteGraphNodes';
import { SITE } from '@/other/constants';
import { translate } from '@/other/i18n';

import type { TAudioTrack, TSinger } from '@/types/audio';

/** The audio index names its singers; a singer page (`selected`) lists its recordings. */
type Props = {
  bookId: string;
  bookTitle: string;
} & (
  | { singers: Array<TSinger>; selected?: undefined; tracks?: undefined }
  | { selected: TSinger; tracks: Array<TAudioTrack>; singers?: undefined }
);

/**/
const SOUNDCLOUD_RE = /^https?:\/\/([\w-]+\.)?soundcloud\.com\//i;

/** Letters and digits of a text, without diacritics and case: the same for two spellings of a line. */
const toLetters = (text: string) =>
  text.normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();

/**
 * JSON-LD of the audio pages: a CollectionPage whose main entity is an
 * ItemList.
 *
 *   audio index → the singer pages of the book, in the order of the page. The
 *                 recordings are not repeated here: every one is in the list
 *                 of its singer page, and the index stays small.
 *   singer page → every MusicRecording of the singer. A recording has the two
 *                 names of its row: the song title, and the first line as its
 *                 other name.
 */
function LdJsonAudio({ bookId, bookTitle, singers, tracks, selected }: Props) {
  const locale = getBookLocale(bookId);
  const audioUrl = getAbsoluteUrl(getSongbookPagePath(bookId, SONGBOOK_PAGE.AUDIO));
  const url = selected ? getAbsoluteUrl(getAudioSingerPath(bookId, selected.id)) : audioUrl;
  const audioTitle = translate(bookId, 'AUDIO_PAGE.LINK_FULL_TITLE');
  const singerTitle = (singer: TSinger) =>
    translate(bookId, 'AUDIO_PAGE.HEAD.SINGER_TITLE').replaceAll('{singer}', singer.name);
  const name = selected ? singerTitle(selected) : translate(bookId, 'AUDIO_PAGE.SCHEMA.NAME');
  // The description of the head.
  const description = selected
    ? getSingerDescription(bookId, selected)
    : translate(bookId, 'AUDIO_PAGE.SCHEMA.DESCRIPTION');

  /** A recording of the singer page. */
  const getRecording = (track: TAudioTrack) => {
    const songUrl = getAbsoluteUrl(getSongPath(bookId, track.item.id));
    const title = track.item.title;
    const hasFirstLine = toLetters(track.label) !== toLetters(title);

    return {
      '@type': 'MusicRecording',
      name: title,
      ...(hasFirstLine && { alternateName: track.label }),
      url: songUrl,
      inLanguage: locale,
      byArtist: {
        '@type': 'Person',
        name: track.singerName
      },
      recordingOf: {
        '@id': songUrl + '#composition'
      },
      audio: {
        '@type': 'AudioObject',
        ...(SOUNDCLOUD_RE.test(track.url)
          ? { embedUrl: getIFrameUrl(track.url) }
          : { contentUrl: track.url })
      }
    };
  };

  /** The page of a singer, as the audio index names it. */
  const getSingerPage = (singer: TSinger) => {
    const singerUrl = getAbsoluteUrl(getAudioSingerPath(bookId, singer.id));

    return { '@type': 'CollectionPage', '@id': singerUrl, name: singerTitle(singer), url: singerUrl };
  };

  const items = selected ? tracks.map(getRecording) : singers.map(getSingerPage);

  const itemList = {
    '@type': 'ItemList',
    '@id': url + '#playlist',
    name: selected?.name ?? audioTitle,
    numberOfItems: items.length,
    itemListOrder: 'https://schema.org/ItemListOrderAscending',
    itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, item }))
  };

  const breadcrumbItems = [
    { name: bookTitle, item: getAbsoluteUrl(getSongbookPath(bookId)) },
    { name: audioTitle, item: selected ? audioUrl : undefined },
    ...(selected ? [{ name: selected.name, item: undefined }] : [])
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ...getSiteGraphNodes(),
      {
        '@type': 'CollectionPage',
        '@id': url,
        url,
        name,
        description,
        inLanguage: locale,
        breadcrumb: { '@id': url + '#breadcrumb' },
        mainEntity: { '@id': url + '#playlist' },
        isPartOf: { '@id': SITE.ORIGIN + '#website' }
      },
      {
        '@type': 'BreadcrumbList',
        '@id': url + '#breadcrumb',
        itemListElement: breadcrumbItems.map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: crumb.name,
          ...(crumb.item && { item: crumb.item })
        }))
      },
      itemList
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
export default LdJsonAudio;
