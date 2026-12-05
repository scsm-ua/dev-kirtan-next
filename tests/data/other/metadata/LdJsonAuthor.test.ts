import { afterAll, describe, expect, it, vi } from 'vitest';

import { getBookAuthors } from '@/lib/authors';
import { getAuthorDescription } from '@/other/metadata/getAuthorPageMeta';
import LdJsonAuthor, { getAuthorPersonId } from '@/other/metadata/LdJsonAuthor';
import { getPlainSpelling } from '@/other/metadata/helpers/getPlainSpelling';
import { getBookLocale } from '@/other/helpers';
import { translate } from '@/other/i18n';
import { getAuthorIds, getBookIds, getBooksMap, getCanonicalBookId } from '@/tests/helpers/books';
import { findBrokenReferences, getNode, readLdJson } from '@/tests/helpers/ldJson';

// As in `next build`: lib/ caches the contents of the books.
vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

const ORIGIN = process.env.NEXT_PUBLIC_ORIGIN;
const bookIds = getBookIds().filter((bookId) => getAuthorIds(bookId).length > 0);

describe.each(bookIds)('LdJsonAuthor of %s', (bookId) => {
  const [author] = getBookAuthors(bookId);
  const { '@graph': graph } = readLdJson(LdJsonAuthor({ author, bookId }));
  const url = `${ORIGIN}${bookId}/authors/${author.id}/`;

  it('describes the page as a collection named after the author, in the language of the book', () => {
    expect(getNode(graph, 'CollectionPage')).toMatchObject({
      '@id': url,
      url,
      name: author.name,
      description: getAuthorDescription(bookId, author),
      inLanguage: getBookLocale(bookId)
    });
  });

  it('has a breadcrumb: the book, the all-authors page, the author', () => {
    const { itemListElement } = getNode(graph, 'BreadcrumbList');

    expect(itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: getBooksMap()[bookId].title, item: `${ORIGIN}${bookId}/` },
      {
        '@type': 'ListItem',
        position: 2,
        name: translate(bookId, 'AUTHORS_PAGE.LINK_FULL_TITLE'),
        item: `${ORIGIN}${bookId}/authors/`
      },
      { '@type': 'ListItem', position: 3, name: author.name }
    ]);
  });

  it('is about the author: a person with the name of the book and the spelling without diacritics', () => {
    const person = getNode(graph, 'Person');
    const plain = getPlainSpelling(author.name);

    expect(getNode(graph, 'CollectionPage').about).toEqual({ '@id': `${url}#person` });
    expect(getAuthorPersonId(bookId, author.id)).toBe(`${url}#person`);
    expect(person).toEqual({
      '@type': 'Person',
      '@id': `${url}#person`,
      name: author.name,
      ...(plain !== author.name && { alternateName: plain }),
      url
    });
  });

  it('lists the songs in the order of the page, each as the composition of its canonical song page', () => {
    const list = getNode(graph, 'ItemList');

    expect(getNode(graph, 'CollectionPage').mainEntity).toEqual({ '@id': list['@id'] });
    expect(list.numberOfItems).toBe(author.items.length);
    expect(list.itemListElement).toEqual(
      author.items.map((item, index) => {
        const songUrl = `${ORIGIN}${getCanonicalBookId(bookId, item.id)}/${item.id}/`;

        return {
          '@type': 'ListItem',
          position: index + 1,
          item: { '@type': 'MusicComposition', '@id': `${songUrl}#composition`, name: item.title, url: songUrl }
        };
      })
    );
  });

  it('has no reference to a node that is missing', () => {
    expect(findBrokenReferences(graph)).toEqual([]);
  });
});

describe('LdJsonAuthor', () => {
  it('gives every author of every book a person, and another name only where the spelling has diacritics', () => {
    let withAnotherName = 0;

    for (const bookId of bookIds) {
      for (const author of getBookAuthors(bookId)) {
        const person = getNode(readLdJson(LdJsonAuthor({ author, bookId }))['@graph'], 'Person');

        expect(person.name, `${bookId}/${author.id}`).toBe(author.name);
        expect(person.alternateName, `${bookId}/${author.id}`).not.toBe(author.name);
        if (person.alternateName) withAnotherName++;
      }
    }

    expect(withAnotherName).toBeGreaterThan(0);
  });
});
