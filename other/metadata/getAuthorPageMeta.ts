import type { Metadata } from 'next';

import { getBookAuthor } from '@/lib/authors';
import { getBookDescriptionById, isPrimaryBook } from '@/lib/books';
import { translate } from '@/other/i18n';
import { getPageMeta } from '@/other/metadata/helpers/getPageMeta';
import { MAX_DESCRIPTION_LENGTH } from '@/other/metadata/helpers/constants';
import { fitPageTitle, getBookPageTitle } from '@/other/metadata/helpers/getPageTitle';
import { getCapitalizedFirstLine } from '@/other/metadata/helpers/getSongPageTitle';
import { listDescription, withDescription } from '@/other/metadata/helpers/listDescription';
import { getAuthorPage, UNKNOWN_AUTHOR_ID } from '@/other/paths';
import type { AuthorPageProps } from '@/types/book';
import type { TAuthor, TContentItem } from '@/types/common';

/**
 * `<title>` of an author page.
 *
 *   primary book   → `Songs by {Author} – lyrics and translations | {Site}`
 *   another edition → `{Author} – {Book} | {Site}`
 *
 * An edition names its book, so its title differs from the one of the
 * primary book of the language. The site name is left out when the title is
 * too long with it, as on a song page.
 */
export function getAuthorTitle(bookId: string, author: TAuthor): string {
  const title = isPrimaryBook(bookId)
    ? translate(bookId, 'AUTHOR_PAGE.HEAD.TITLE').replaceAll('{author}', author.name)
    : getBookPageTitle(getBookDescriptionById(bookId), author.name);

  return fitPageTitle(title);
}

/**
 * The songs a description names, in this order: the songs with a recording
 * first (the better-known ones), then the rest; inside both, the order of the
 * page.
 */
function getSongsToName(author: TAuthor): Array<TContentItem> {
  return [
    ...author.items.filter((item) => item.audio),
    ...author.items.filter((item) => !item.audio)
  ];
}

/**
 * Description of an author page: a lead-in with the name and the number of
 * songs, then the first lines of the songs, as many whole ones as fit.
 *
 *   `Vaishnava songs by {Author} with lyrics and translations (18): Gaurāṅga
 *   bolite habe, Śrī guru charaṇa padma…`
 *
 * First lines, not titles: people search a song by its first line, and titles
 * repeat inside a book. The same text is in Open Graph and the JSON-LD.
 */
export function getAuthorDescription(bookId: string, author: TAuthor): string {
  const lead = translate(bookId, 'AUTHOR_PAGE.HEAD.DESCRIPTION')
    .replaceAll('{author}', author.name)
    .replaceAll('{count}', String(author.items.length));

  return listDescription(
    lead,
    getSongsToName(author).map((item) => getCapitalizedFirstLine(item.aliasName || item.title)),
    // A long first line is left out, so that the text is not much shorter than the limit.
    { maxLength: MAX_DESCRIPTION_LENGTH, skipLong: true }
  );
}

/**
 * Head of `/<bookId>/authors/<authorId>/`. Language alternates go to the
 * primary books that have the author: the id of an author is the same in
 * every book.
 *
 * The page of the songs without an author (the id `unknown`) is hidden:
 * `noindex, follow`, no language alternates, the text of the all-authors page.
 * Its title names the book, so it differs from every other page.
 */
export async function getAuthorPageMeta({
  params
}: AuthorPageProps): Promise<Partial<Metadata>> {
  const { authorId, bookId } = await params;
  const author = getBookAuthor(bookId, authorId);

  if (author && authorId === UNKNOWN_AUTHOR_ID) {
    return getPageMeta({
      bookId,
      descriptionKey: 'AUTHORS_PAGE.HEAD.DESCRIPTION',
      noindex: true,
      page: getAuthorPage(authorId),
      pageName: author.name
    });
  }

  const meta = getPageMeta({
    bookId,
    descriptionKey: 'AUTHORS_PAGE.HEAD.DESCRIPTION',
    page: getAuthorPage(authorId),
    hasPage: (id: string) => !!getBookAuthor(id, authorId)
  });

  if (!author) return meta;

  const title = getAuthorTitle(bookId, author);

  return withDescription(
    {
      ...meta,
      openGraph: { ...meta.openGraph, title },
      title,
      twitter: { ...meta.twitter, title }
    },
    getAuthorDescription(bookId, author)
  );
}
