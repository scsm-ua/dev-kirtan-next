import { afterAll, describe, expect, it, vi } from 'vitest';

import { getBookAuthors } from '@/lib/authors';
import { getAuthorDescription, getAuthorPageMeta, getAuthorTitle } from '@/other/metadata/getAuthorPageMeta';
import { getCapitalizedFirstLine } from '@/other/metadata/helpers/getSongPageTitle';
import { getBookLocale } from '@/other/helpers';
import { translate } from '@/other/i18n';
import { getAuthorIds, getBookIds, getBooksMap, getLocales, getPrimaryBookId } from '@/tests/helpers/books';

import type { TContentItem } from '@/types/common';

// As in `next build`: lib/ caches the contents of the books.
vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

const MAX_LENGTH = 155;
const MAX_TITLE_LENGTH = 60;
const SITE_NAME = 'Kirtan Site';
const bookIds = getBookIds().filter((bookId) => getAuthorIds(bookId).length > 0);
const getMeta = (bookId: string, authorId: string) =>
  getAuthorPageMeta({ params: Promise.resolve({ authorId, bookId }) });

/** A first line as the description names it. */
const asName = (item: TContentItem) => getCapitalizedFirstLine(item.aliasName);

/**
 * The list of a description (`lead (3): a, b…` → `a, b`) and which of `names`
 * are in it. First lines have commas of their own, so the names are found in
 * the list, not split out of it.
 */
function readNames(description: string, names: string[]) {
  const named = description.slice(description.indexOf('): ') + 3).replace(/…$/, '');

  return { listed: names.filter((name) => `, ${named}, `.includes(`, ${name}, `)), named };
}

describe.each(bookIds)('author page meta of %s', (bookId) => {
  const book = getBooksMap()[bookId];
  const authors = getBookAuthors(bookId);
  const isPrimary = getPrimaryBookId(getBookLocale(bookId)) === bookId;

  it('has the translated title in a primary book, and the name of the book in another edition', async () => {
    for (const author of authors) {
      const { openGraph, title, twitter } = await getMeta(bookId, author.id);
      const own = isPrimary
        ? translate(bookId, 'AUTHOR_PAGE.HEAD.TITLE').replace('{author}', author.name)
        : `${author.name} – ${book.title_full_short || book.title}`;
      const withSite = `${own} | ${SITE_NAME}`;

      expect(own, author.id).toContain(author.name);
      expect(own, author.id).not.toMatch(/[{}]/);
      // The site name is left out of a title that is too long with it.
      expect(title, author.id).toBe(withSite.length > MAX_TITLE_LENGTH ? own : withSite);
      expect(title, author.id).toBe(getAuthorTitle(bookId, author));
      expect(openGraph.title, author.id).toBe(title);
      expect(twitter.title, author.id).toBe(title);
    }
  });

  it('names the page itself as canonical', async () => {
    for (const author of authors) {
      const meta = await getMeta(bookId, author.id);

      expect(meta.alternates.canonical, author.id).toBe(`/${bookId}/authors/${author.id}/`);
      expect(meta.openGraph.url, author.id).toContain(`/${bookId}/authors/${author.id}/`);
    }
  });

  it('gives every author of the book a title of its own', async () => {
    const titles = await Promise.all(authors.map(async (author) => (await getMeta(bookId, author.id)).title));

    expect(new Set(titles).size).toBe(authors.length);
  });

  it('starts the description with the name of the author and the number of songs', async () => {
    for (const author of authors) {
      const { description, openGraph, twitter } = await getMeta(bookId, author.id);
      const lead = translate(bookId, 'AUTHOR_PAGE.HEAD.DESCRIPTION')
        .replace('{author}', author.name)
        .replace('{count}', String(author.items.length));

      expect(lead, author.id).not.toMatch(/[{}]/);
      expect(description.startsWith(`${lead}: `), author.id).toBe(true);
      expect(description, author.id).toBe(getAuthorDescription(bookId, author));
      expect(description.length, author.id).toBeLessThanOrEqual(MAX_LENGTH);
      expect(openGraph.description, author.id).toBe(description);
      expect(twitter.description, author.id).toBe(description);
    }
  });

  it('names songs by their first line: those with a recording first, then the rest, in the order of the page', async () => {
    for (const author of authors) {
      const { description } = await getMeta(bookId, author.id);
      const ordered = [
        ...author.items.filter((item) => !!item.audio),
        ...author.items.filter((item) => !!!item.audio)
      ].map(asName);
      const { listed, named } = readNames(description, ordered);

      expect(listed.join(', '), author.id).toBe(named);
      expect(listed.length, author.id).toBeGreaterThan(0);
      expect(description.endsWith('…'), author.id).toBe(listed.length < ordered.length);
    }
  });

  it('leaves out only the first lines that do not fit', async () => {
    for (const author of authors) {
      const { description } = await getMeta(bookId, author.id);
      const names = author.items.map(asName);
      const { listed } = readNames(description, names);
      const leftOut = names.filter((name) => !listed.includes(name));

      for (const name of leftOut) {
        expect(`${description.replace(/…$/, '')}, ${name}…`.length, `${author.id}: ${name}`).toBeGreaterThan(MAX_LENGTH);
      }
    }
  });

  it('links the language versions of an author through the shared slug, only between primary books', async () => {
    for (const author of authors) {
      const { languages } = (await getMeta(bookId, author.id)).alternates;

      if (!isPrimary) {
        expect(languages, author.id).toBeUndefined();
        continue;
      }

      const expected = Object.fromEntries(
        getLocales()
          .map((locale) => [locale, getPrimaryBookId(locale)])
          .filter(([, primary]) => primary && getAuthorIds(primary).includes(author.id))
          .map(([locale, primary]) => [locale, `/${primary}/authors/${author.id}/`])
      );

      expect(languages, author.id).toEqual({ ...expected, ...(expected.en && { 'x-default': expected.en }) });
      expect((languages as Record<string, string>)[getBookLocale(bookId)], author.id).toBe(
        `/${bookId}/authors/${author.id}/`
      );
    }
  });
});

describe('getAuthorPageMeta', () => {
  it('falls back to the book title and the text of the all-authors page for an unknown author', async () => {
    const [bookId] = bookIds;
    const book = getBooksMap()[bookId];
    const meta = await getMeta(bookId, 'no-such-author');

    expect(meta.title).toBe(`${book.title_full_short || book.title} | ${SITE_NAME}`);
    expect(meta.description).toBeTruthy();
  });

  it('hides the page of the songs without an author: noindex, no language versions, a title with the book', async () => {
    const [bookId] = bookIds;
    const book = getBooksMap()[bookId];
    const meta = await getMeta(bookId, 'unknown');
    const name = translate(bookId, 'AUTHORS_PAGE.UNKNOWN_AUTHOR');

    expect(meta.title).toBe(`${name} – ${book.title_full_short || book.title} | ${SITE_NAME}`);
    expect(meta.robots).toMatchObject({ index: false });
    expect(meta.alternates).toEqual({ canonical: `/${bookId}/authors/unknown/` });
    expect(meta.description).toBe((await getMeta(bookId, 'no-such-author')).description);
  });
});
