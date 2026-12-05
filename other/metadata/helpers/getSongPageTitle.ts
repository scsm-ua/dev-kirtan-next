import { fitPageTitle } from '@/other/metadata/helpers/getPageTitle';
import type { TSong } from '@/types/song';

/** `text` with its first letter in upper case; marks before the letter (`(`, `’`) stay. */
export function capitalize(text: string): string {
  return text.replace(/\p{L}/u, (letter) => letter.toUpperCase());
}

/** The song title as one line. */
export function getSongTitle(song: TSong): string {
  return song.title.join(' ');
}

/**
 * The first line of the song as a name: first letter in upper case, without
 * the comma or hyphen a verse line may end with. The title for a song without
 * a first line.
 */
export function getSongCapitalizedFirstLine(song: TSong): string {
  return getCapitalizedFirstLine(song.meta?.first_line || getSongTitle(song));
}

/** A verse line as a name: `jaya rādhā-mādhava,` → `Jaya rādhā-mādhava`. */
export function getCapitalizedFirstLine(line: string): string {
  return capitalize(line.replace(/[\s,;:–—-]+$/, ''));
}

/**
 * The name of the author alone: `meta.author`, else the first author line.
 * `''` for a song marked as having no author. Same rule as the `author` of a
 * contents item (`scripts/transformContents.js`). The author lines of the page
 * (`song.author`) are a display text ("by …", "Sanskrit composition …").
 */
export function getSongAuthor(song: TSong): string {
  if (song.meta?.['no-author'] === 1) return '';

  return song.meta?.author || song.author?.[0] || '';
}

/**
 * `<title>` of a song page: `{First line} | {siteName}`. People search a song
 * by its first line, and the first line is unique inside a book; the song
 * title is the `<h1>`. `siteName` is left out when the result is too long.
 */
export function getSongTitleTag(song: TSong, siteName: string): string {
  return fitPageTitle(getSongCapitalizedFirstLine(song), siteName);
}

/** Title of a shared link (`og:title`): the song title, the author, the subtitle. */
export function getSongPageTitle(song: TSong): string {
  const author = getSongAuthor(song);
  const subtitle = song.subtitle?.filter(Boolean).join(' ');

  return [getSongTitle(song), author, subtitle].filter(Boolean).join('. ');
}
