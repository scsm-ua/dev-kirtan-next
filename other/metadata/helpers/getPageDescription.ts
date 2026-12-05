import { getBookDescriptionById } from '@/lib/books';
import { translate } from '@/other/i18n';
import { getBookName } from '@/other/metadata/helpers/getPageTitle';

/**
 * Description of an index page, the same text in the head and in JSON-LD:
 * the translation under `key` with `{book}` (name of the book) and `{count}`
 * (number of its songs) filled in. A text without these marks is returned
 * as it is.
 */
export function getPageDescription(bookId: string, key: string): string {
  const book = getBookDescriptionById(bookId);

  return translate(bookId, key)
    .replaceAll('{book}', getBookName(book))
    .replaceAll('{count}', String(book.songsCount));
}
