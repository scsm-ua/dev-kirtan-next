import fs from 'node:fs';
import path from 'path';

import { getBookIdList, hasAuthorPages } from '@/lib/books';
import { getAuthorsByBookId } from '@/lib/contents';
import { FILES, PATH } from '@/other/constants';
import { translate } from '@/other/i18n';
import { UNKNOWN_AUTHOR_ID } from '@/other/paths';
import type { TAuthor } from '@/types/common';

/**
 * Authors with an id. A book knows an author only by a name, written its own
 * way. `source/authors.json` gives every person one slug and lists the names
 * the books use: `{ [slug]: [{ [bookId]: name }, ...] }`. The slug is the id
 * of the author page and is the same in every book. The file is kept by
 * `scripts/createAuthorsMap.js` and by hand.
 *
 * A name that is not in the file has no id: that author has no page until the
 * script is run. A book with the `no_authors_page` setting has no authors here.
 */
type TAuthorsMap = Record<string, Array<Record<string, string>>>;

let idByName: Map<string, string> | undefined;

/** Reads the mapping once and reuses it (the file is static per build). */
function getIdByName(): Map<string, string> {
  if (!idByName) {
    const p = path.join(process.cwd(), PATH.DIR.SOURCE_ROOT, FILES.AUTHORS);
    const map: TAuthorsMap = JSON.parse(fs.readFileSync(p, 'utf8'));
    const ids = new Map<string, string>();

    for (const [id, pairs] of Object.entries(map)) {
      for (const pair of pairs) {
        for (const [bookId, name] of Object.entries(pair)) {
          ids.set(nameKey(bookId, name), id);
        }
      }
    }

    idByName = ids;
  }

  return idByName;
}

/**/
function nameKey(bookId: string, name: string): string {
  return `${bookId}\n${name}`;
}

/** The id of the author that `bookId` writes as `name`, if the author has a page. */
export function getAuthorId(bookId: string, name: string): string | undefined {
  return hasAuthorPages(bookId) ? getIdByName().get(nameKey(bookId, name)) : undefined;
}

/**
 * The authors of a book that have a page, in the order of its `authors.json`:
 * more songs first, then by name. A book spells an author in one way (the
 * validation of `source/authors.json` makes sure of it), so a group of the
 * file is an author; songs without an author belong to nobody.
 */
export function getBookAuthors(bookId: string): Array<TAuthor> {
  const authors: Array<TAuthor> = [];

  for (const { items, name } of getAuthorsByBookId(bookId)) {
    const id = name && getAuthorId(bookId, name);

    if (id) authors.push({ id, items, name });
  }

  return authors;
}

/**
 * The author of a page. The id `unknown` gives the songs of the book without
 * an author, as one more author: named "Unknown author" in the language of the
 * book, with no songs when every song has an author. That one is not among
 * `getBookAuthors`; a book without author pages does not have it either.
 */
export function getBookAuthor(bookId: string, authorId: string): TAuthor | undefined {
  if (authorId !== UNKNOWN_AUTHOR_ID) {
    return getBookAuthors(bookId).find((author) => author.id === authorId);
  }

  if (!hasAuthorPages(bookId)) return undefined;

  return {
    id: UNKNOWN_AUTHOR_ID,
    items: getAuthorsByBookId(bookId).find(({ name }) => !name)?.items ?? [],
    name: translate(bookId, 'AUTHORS_PAGE.UNKNOWN_AUTHOR')
  };
}

/** The books that have a page of this author, in site order. */
export function getAuthorBookIds(authorId: string): Array<string> {
  return getBookIdList().filter((bookId) => getBookAuthor(bookId, authorId));
}
