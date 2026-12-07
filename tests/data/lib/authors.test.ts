import { afterAll, describe, expect, it, vi } from 'vitest';

import { getAuthorBookIds, getAuthorId, getBookAuthor, getBookAuthors } from '@/lib/authors';
import { translate } from '@/other/i18n';
import { compareFirstLines } from '@/scripts/compareHelpers';
import { getBookIds, getBooksMap, readBookFile, readJson, ROOT } from '@/tests/helpers/books';

import type { TItem } from '@/tests/helpers/books';

// As in `next build`: lib/ caches the contents of the books.
vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

type TAuthorsMap = Record<string, Array<Record<string, string>>>;
type TGroup = { name: string | null; items: TItem[] };

const MAP = readJson<TAuthorsMap>(ROOT, 'source/authors.json');

/** Every `{ bookId: name }` pair of the file with the slug it is under. */
const PAIRS = Object.entries(MAP).flatMap(([id, pairs]) =>
  pairs.flatMap((pair) => Object.entries(pair).map(([bookId, name]) => ({ id, bookId, name })))
);

const BOOK_IDS = getBookIds();
const WITH_PAGES = BOOK_IDS.filter((bookId) => !getBooksMap()[bookId].no_authors_page);
const WITHOUT_PAGES = BOOK_IDS.filter((bookId) => !WITH_PAGES.includes(bookId));

/** Groups of `authors.json` that have an author. */
function getNamedGroups(bookId: string): TGroup[] {
  return readBookFile<TGroup[]>(bookId, 'authors.json').filter((group) => group.name);
}

/** The slug of a name, read from the file. */
function findId(bookId: string, name: string | null): string | undefined {
  return PAIRS.find((pair) => pair.bookId === bookId && pair.name === name)?.id;
}

describe('source/authors.json', () => {
  // A failure here: run `pnpm run generate-authors-json` and look at what it tells.
  it('has exactly one pair for every named author of every book with author pages', () => {
    const problems = WITH_PAGES.flatMap((bookId) =>
      getNamedGroups(bookId).flatMap(({ name }) => {
        const count = PAIRS.filter((pair) => pair.bookId === bookId && pair.name === name).length;
        return count === 1 ? [] : [`${bookId}: "${name}" has ${count} pairs`];
      })
    );

    expect(WITH_PAGES.length).toBeGreaterThan(0);
    expect(problems).toEqual([]);
  });

  it('has no pair that the books do not use, and none for a book without author pages', () => {
    const unused = PAIRS.filter(
      ({ bookId, name }) =>
        !WITH_PAGES.includes(bookId) || !getNamedGroups(bookId).some((group) => group.name === name)
    );

    expect(unused).toEqual([]);
  });

  it('has one name of an author per book: a book spells an author in one way', () => {
    const twice = PAIRS.filter(
      (pair) => PAIRS.filter((other) => other.id === pair.id && other.bookId === pair.bookId).length > 1
    );

    expect(twice).toEqual([]);
  });

  it('has no author without names', () => {
    expect(Object.keys(MAP).filter((id) => !MAP[id].length)).toEqual([]);
  });
});

describe('getAuthorId', () => {
  it('gives the slug of the file for a name of a book', () => {
    expect(PAIRS.filter(({ id, bookId, name }) => getAuthorId(bookId, name) !== id)).toEqual([]);
  });

  it('gives nothing for a name the file does not have for that book', () => {
    const [{ bookId, name }] = PAIRS;

    expect(getAuthorId(bookId, 'No Such Author')).toBeUndefined();
    expect(getAuthorId('no-such-book', name)).toBeUndefined();
  });

  it.each(WITHOUT_PAGES)('gives nothing for the names of %s, a book without author pages', (bookId) => {
    const names = getNamedGroups(bookId).map((group) => group.name as string);

    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((name) => getAuthorId(bookId, name))).toEqual([]);
  });
});

describe.each(WITH_PAGES)('getBookAuthors of %s', (bookId) => {
  const authors = getBookAuthors(bookId);
  const groups = getNamedGroups(bookId);

  it('has one author per slug of the book', () => {
    const ids = [...new Set(groups.map((group) => findId(bookId, group.name)))];

    expect(authors.map((author) => author.id).sort()).toEqual([...ids].sort());
  });

  it('gives an author the songs of their group of the book, sorted by the first line', () => {
    const line = (item: TItem) => item.aliasName || item.title;

    for (const author of authors) {
      const expected = groups
        .filter((group) => findId(bookId, group.name) === author.id)
        .flatMap((group) => group.items)
        .sort((a, b) => compareFirstLines(line(a), line(b)));

      expect(author.items, author.id).toEqual(expected);
    }
  });

  it('names an author as the book does, in the order of the book', () => {
    const named = groups.filter((group) => findId(bookId, group.name));

    expect(authors.map((author) => author.name)).toEqual(named.map((group) => group.name));
  });

  it('puts the authors with more songs first', () => {
    const counts = authors.map((author) => author.items.length);

    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it('finds an author by the slug', () => {
    for (const author of authors) {
      expect(getBookAuthor(bookId, author.id), author.id).toEqual(author);
    }

    expect(getBookAuthor(bookId, 'no-such-author')).toBeUndefined();
  });

  it('gives the songs without an author under the id "unknown", apart from the authors', () => {
    const noAuthor = readBookFile<TGroup[]>(bookId, 'authors.json').find((group) => !group.name);

    expect(authors.map((author) => author.id)).not.toContain('unknown');
    expect(getBookAuthor(bookId, 'unknown')).toEqual({
      id: 'unknown',
      items: noAuthor?.items ?? [],
      name: translate(bookId, 'AUTHORS_PAGE.UNKNOWN_AUTHOR')
    });
  });
});

describe('books and authors', () => {
  it.each(WITHOUT_PAGES)('gives no authors for %s, a book without author pages', (bookId) => {
    expect(getBookAuthors(bookId)).toEqual([]);
  });

  it('lists the books of an author in site order', () => {
    for (const id of Object.keys(MAP)) {
      const expected = BOOK_IDS.filter((bookId) => PAIRS.some((pair) => pair.id === id && pair.bookId === bookId));

      expect(getAuthorBookIds(id), id).toEqual(expected);
    }

    expect(getAuthorBookIds('no-such-author')).toEqual([]);
  });

  it('does not give a book an author it does not have', () => {
    const [missing] = Object.keys(MAP).flatMap((id) =>
      WITH_PAGES.filter((bookId) => !getAuthorBookIds(id).includes(bookId)).map((bookId) => ({ id, bookId }))
    );

    if (missing) expect(getBookAuthor(missing.bookId, missing.id)).toBeUndefined();
  });
});
