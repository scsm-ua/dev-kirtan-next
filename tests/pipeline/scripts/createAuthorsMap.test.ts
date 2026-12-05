import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createAuthorsMap,
  LOOK,
  readBookAuthors,
  slugify,
  stringifyAuthorsMap,
  updateAuthorsMap
} from '@/scripts/createAuthorsMap';
import { BOOKS_DIR, getBookIds, getBooksMap, readBookFile, readJson, ROOT } from '@/tests/helpers/books';
import { useTempDirs } from '@/tests/helpers/tempDirs';

type TAuthorsMap = Record<string, Array<Record<string, string>>>;
type TGroup = { name: string | null; items: Array<{ id: string }> };

/**/
function book(bookId: string, authors: Record<string, string[]>) {
  return { bookId, authors: Object.entries(authors).map(([name, songs]) => ({ name, songs })) };
}

describe('slugify', () => {
  it.each([
    ['Śrīla Bhakti Vinod Ṭhākur', 'srila-bhakti-vinod-thakur'],
    ['Śrīpād B.A. Paramahaṁsa Mahārāj', 'sripad-b-a-paramahamsa-maharaj'],
    ['Aśok Prabhu, B. Nandan Sādhu', 'asok-prabhu-b-nandan-sadhu'],
    ['Šrīla Ločans Dāsa Thākurs', 'srila-locans-dasa-thakurs'],
    ['Ш́рӣла Рӯпа Госва̄мӣ', 'shrila-rupa-gosvami'],
    ['Шрīла Шрīніва̄с А̄ча̄рʼя', 'shrila-shrinivas-acharya'],
    ['Ш́рӣла Найана̄нанда Да̄с', 'shrila-nayanananda-das'],
    ['(…)', '']
  ])('%s → %s', (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });
});

describe('updateAuthorsMap', () => {
  it('makes a slug from the name for the authors of the first book', () => {
    const { map, added, removed, skipped } = updateAuthorsMap({}, [
      book('en', { 'Śrīla Rūpa Goswāmī': ['a'], Kālidās: ['b'] })
    ]);

    expect(map).toEqual({ 'srila-rupa-goswami': [{ en: 'Śrīla Rūpa Goswāmī' }], kalidas: [{ en: 'Kālidās' }] });
    expect(added).toEqual([
      { slug: 'srila-rupa-goswami', bookId: 'en', name: 'Śrīla Rūpa Goswāmī' },
      { slug: 'kalidas', bookId: 'en', name: 'Kālidās' }
    ]);
    expect(removed).toEqual([]);
    expect(skipped).toEqual([]);
  });

  it('puts the same plain spelling of a later book under the same slug, whatever the songs say', () => {
    const { map, added } = updateAuthorsMap({}, [
      book('en', { 'Śrīla Rūpa Goswāmī': ['a'], Kālidās: ['b'] }),
      book('es', { 'Srila Rupa Goswami': ['b'] })
    ]);

    expect(map['srila-rupa-goswami']).toEqual([{ en: 'Śrīla Rūpa Goswāmī' }, { es: 'Srila Rupa Goswami' }]);
    expect(added[2]).toEqual({ slug: 'srila-rupa-goswami', bookId: 'es', name: 'Srila Rupa Goswami' });
  });

  it('puts another spelling under the author that the other books give to its songs', () => {
    const { map, added } = updateAuthorsMap({}, [
      book('en', { 'Śrīla Rūpa Goswāmī': ['a', 'b'] }),
      book('ru', { 'Ш́рӣла Рӯпа Госва̄мӣ': ['a', 'b', 'only-ru'] })
    ]);

    expect(map).toEqual({ 'srila-rupa-goswami': [{ en: 'Śrīla Rūpa Goswāmī' }, { ru: 'Ш́рӣла Рӯпа Госва̄мӣ' }] });
    expect(added[1].look).toBeUndefined();
  });

  it('follows most of the votes and asks for a look when they disagree', () => {
    const { map, added } = updateAuthorsMap({}, [
      book('en', { Jayadev: ['a', 'b'], Vyasadeva: ['c'] }),
      book('ru', { Джаядев: ['a', 'b', 'c'] })
    ]);

    expect(map.jayadev).toEqual([{ en: 'Jayadev' }, { ru: 'Джаядев' }]);
    expect(added[2].look).toBe(`${LOOK.VOTES}: jayadev 2, vyasadeva 1`);
  });

  it('makes a slug of its own when no author has most of the votes', () => {
    const { map, added } = updateAuthorsMap({}, [
      book('en', { Rupa: ['a'], Kaviraj: ['b'] }),
      book('ru', { Госвами: ['a', 'b'] })
    ]);

    expect(map).toEqual({ rupa: [{ en: 'Rupa' }], kaviraj: [{ en: 'Kaviraj' }], gosvami: [{ ru: 'Госвами' }] });
    expect(added[2].look).toBe(`${LOOK.VOTES}: rupa 1, kaviraj 1`);
  });

  it('counts a vote per song and book, and none from the book itself', () => {
    const { map } = updateAuthorsMap({}, [
      book('en', { One: ['a'], Two: ['b'] }),
      book('es', { One: ['a'], Two: ['b'] }),
      // `b` is listed under both names of the book: its own pairs do not count.
      book('ru', { Первый: ['a', 'b'], Второй: ['b'] })
    ]);

    expect(map.two).toEqual([{ en: 'Two' }, { es: 'Two' }, { ru: 'Второй' }]);
    expect(map.pervyy).toEqual([{ ru: 'Первый' }]);
  });

  it('asks for a look at a new slug that is made from a Cyrillic name', () => {
    const { added } = updateAuthorsMap({}, [book('ru', { Видьяпати: ['a'] }), book('en', { Kālidās: ['b'] })]);

    expect(added).toEqual([
      { slug: 'vidyapati', bookId: 'ru', name: 'Видьяпати', look: LOOK.CYRILLIC },
      { slug: 'kalidas', bookId: 'en', name: 'Kālidās' }
    ]);
  });

  it('leaves out a name that gives no slug', () => {
    const { map, added, skipped } = updateAuthorsMap({}, [book('en', { '(…)': ['a'] })]);

    expect(map).toEqual({});
    expect(added).toEqual([]);
    expect(skipped).toEqual([{ slug: '', bookId: 'en', name: '(…)', look: LOOK.NO_SLUG }]);
  });

  describe('with a file', () => {
    const BOOKS = [
      book('en', { 'Śrīla Rūpa Goswāmī': ['a'], Kālidās: ['b'] }),
      book('ru', { 'Ш́рӣла Рӯпа Госва̄мӣ': ['a'], Калидас: ['b'] })
    ];

    it('changes nothing when every name has a pair', () => {
      const first = updateAuthorsMap({}, BOOKS);
      const second = updateAuthorsMap(first.map, BOOKS);

      expect(second).toEqual({ map: first.map, added: [], removed: [], skipped: [] });
      expect(Object.keys(second.map)).toEqual(Object.keys(first.map));
    });

    it('keeps a pair where a developer put it, and the slug a developer chose', () => {
      const edited = {
        'rupa-goswami': [{ ru: 'Ш́рӣла Рӯпа Госва̄мӣ' }, { en: 'Śrīla Rūpa Goswāmī' }, { en: 'Kālidās' }],
        kalidasa: [{ ru: 'Калидас' }]
      };

      expect(updateAuthorsMap(edited, BOOKS)).toEqual({ map: edited, added: [], removed: [], skipped: [] });
    });

    it('does not change the object it was given', () => {
      const current = { 'srila-rupa-goswami': [{ en: 'Śrīla Rūpa Goswāmī' }], gone: [{ en: 'Gone' }] };
      const copy = structuredClone(current);

      updateAuthorsMap(current, BOOKS);

      expect(current).toEqual(copy);
    });

    it('adds a new name to the entries of the file', () => {
      const current = { 'rupa-goswami': [{ en: 'Śrīla Rūpa Goswāmī' }], kalidas: [{ en: 'Kālidās' }] };
      const { map, added } = updateAuthorsMap(current, BOOKS);

      expect(map).toEqual({
        'rupa-goswami': [{ en: 'Śrīla Rūpa Goswāmī' }, { ru: 'Ш́рӣла Рӯпа Госва̄мӣ' }],
        kalidas: [{ en: 'Kālidās' }, { ru: 'Калидас' }]
      });
      expect(added.map((pair) => pair.slug)).toEqual(['rupa-goswami', 'kalidas']);
    });

    it('lets a name of an earlier book follow the pairs of a later one', () => {
      const current = { 'rupa-goswami': [{ ru: 'Ш́рӣла Рӯпа Госва̄мӣ' }], kalidas: [{ en: 'Kālidās' }, { ru: 'Калидас' }] };

      expect(updateAuthorsMap(current, BOOKS).map['rupa-goswami']).toEqual([
        { ru: 'Ш́рӣла Рӯпа Госва̄мӣ' },
        { en: 'Śrīla Rūpa Goswāmī' }
      ]);
    });

    it('removes a pair whose book no longer has the name, and a slug left without pairs', () => {
      const current = {
        'srila-rupa-goswami': [{ en: 'Śrīla Rūpa Goswāmī' }, { en: 'Old Spelling' }, { ru: 'Ш́рӣла Рӯпа Госва̄мӣ' }],
        gone: [{ en: 'Gone' }, { 'no-such-book': 'Kālidās' }],
        kalidas: [{ en: 'Kālidās' }, { ru: 'Калидас' }]
      };
      const { map, added, removed } = updateAuthorsMap(current, BOOKS);

      expect(map).toEqual({
        'srila-rupa-goswami': [{ en: 'Śrīla Rūpa Goswāmī' }, { ru: 'Ш́рӣла Рӯпа Госва̄мӣ' }],
        kalidas: [{ en: 'Kālidās' }, { ru: 'Калидас' }]
      });
      expect(added).toEqual([]);
      expect(removed).toEqual([
        { slug: 'srila-rupa-goswami', bookId: 'en', name: 'Old Spelling' },
        { slug: 'gone', bookId: 'en', name: 'Gone' },
        { slug: 'gone', bookId: 'no-such-book', name: 'Kālidās' }
      ]);
    });

    it('never renames a slug: a name whose slug is taken by other spellings goes there, with a look', () => {
      const current = { kalidas: [{ ru: 'Ш́рӣла Рӯпа Госва̄мӣ' }] };
      const { map, added } = updateAuthorsMap(current, [
        book('en', { Kālidās: ['b'] }),
        book('ru', { 'Ш́рӣла Рӯпа Госва̄мӣ': ['a'] })
      ]);

      expect(map).toEqual({ kalidas: [{ ru: 'Ш́рӣла Рӯпа Госва̄мӣ' }, { en: 'Kālidās' }] });
      expect(added).toEqual([{ slug: 'kalidas', bookId: 'en', name: 'Kālidās', look: LOOK.SLUG_TAKEN }]);
    });
  });
});

describe('stringifyAuthorsMap', () => {
  const MAP = {
    'srila-rupa-goswami': [{ en: 'Śrīla Rūpa Goswāmī' }, { ru: 'Ш́рӣла Рӯпа Госва̄мӣ' }],
    kalidas: [{ en: 'Kālidās "the poet"' }]
  };

  it('writes a pair per line', () => {
    expect(stringifyAuthorsMap(MAP)).toMatchInlineSnapshot(`
      "{
        "srila-rupa-goswami": [
          { "en": "Śrīla Rūpa Goswāmī" },
          { "ru": "Ш́рӣла Рӯпа Госва̄мӣ" }
        ],
        "kalidas": [
          { "en": "Kālidās \\"the poet\\"" }
        ]
      }
      "
    `);
  });

  it('writes JSON that reads back as the same mapping', () => {
    expect(JSON.parse(stringifyAuthorsMap(MAP))).toEqual(MAP);
    expect(JSON.parse(stringifyAuthorsMap({}))).toEqual({});
  });
});

describe('readBookAuthors', () => {
  const books = readBookAuthors(BOOKS_DIR);

  it('lists the books that have author pages, in site order', () => {
    const expected = getBookIds().filter((bookId) => !getBooksMap()[bookId].no_authors_page);

    expect(books.map((entry) => entry.bookId)).toEqual(expected);
    expect(expected.length).toBeGreaterThan(0);
  });

  it('gives the named authors of a book with the slugs of their songs', () => {
    for (const { bookId, authors } of books) {
      const groups = readBookFile<TGroup[]>(bookId, 'authors.json').filter((group) => group.name);

      expect(authors, bookId).toEqual(
        groups.map((group) => ({ name: group.name, songs: group.items.map((item) => item.id) }))
      );
    }
  });
});

describe('createAuthorsMap', () => {
  const makeTempDir = useTempDirs();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** A `source` folder with two books; the second one has no author pages. */
  function makeSource(): string {
    const dir = makeTempDir();
    const groups = [
      { name: 'Kālidās', items: [{ id: 'a' }] },
      { name: null, items: [{ id: 'b' }] }
    ];

    for (const bookId of ['en', 'ru-short']) {
      mkdirSync(path.join(dir, 'books', bookId), { recursive: true });
      writeFileSync(path.join(dir, 'books', bookId, 'authors.json'), JSON.stringify(groups));
    }

    writeFileSync(
      path.join(dir, 'books', 'songbooks.json'),
      JSON.stringify({ en: {}, 'ru-short': { no_authors_page: true } })
    );

    return dir;
  }

  it('writes authors.json next to the books and tells what it did', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const dir = makeSource();

    createAuthorsMap(dir);

    expect(readFileSync(path.join(dir, 'authors.json'), 'utf8')).toBe(
      stringifyAuthorsMap({ kalidas: [{ en: 'Kālidās' }] })
    );

    const told = log.mock.calls.flat().join('\n');
    expect(told).toContain('Added 1');
    expect(told).toContain('kalidas  ←  en: Kālidās');
    expect(told).toContain('1 authors, 1 names from 1 books');
  });

  it('keeps the hand edits of the file, tells what it removed and what needs a look', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const dir = makeSource();
    const edited = { 'kalidas-the-poet': [{ en: 'Kālidās' }], gone: [{ en: 'Gone' }] };
    writeFileSync(path.join(dir, 'authors.json'), stringifyAuthorsMap(edited));
    writeFileSync(
      path.join(dir, 'books', 'en', 'authors.json'),
      JSON.stringify([
        { name: 'Kālidās', items: [{ id: 'a' }] },
        { name: 'Видьяпати', items: [{ id: 'c' }] }
      ])
    );

    createAuthorsMap(dir);

    expect(JSON.parse(readFileSync(path.join(dir, 'authors.json'), 'utf8'))).toEqual({
      'kalidas-the-poet': [{ en: 'Kālidās' }],
      vidyapati: [{ en: 'Видьяпати' }]
    });

    const told = log.mock.calls.flat().join('\n');
    expect(told).toContain('Removed 1');
    expect(told).toContain('gone  ←  en: Gone');
    expect(told).toContain('Needs a look: 1');
    expect(told).toContain(LOOK.CYRILLIC);
  });
});

describe('source/authors.json', () => {
  it('is what a run on the current books leaves: run `pnpm run generate-authors-json`', () => {
    const current = readJson<TAuthorsMap>(ROOT, 'source/authors.json');
    const { map, added, removed, skipped } = updateAuthorsMap(current, readBookAuthors(BOOKS_DIR));

    expect({ added, removed, skipped }).toEqual({ added: [], removed: [], skipped: [] });
    expect(stringifyAuthorsMap(map)).toBe(readFileSync(path.join(ROOT, 'source/authors.json'), 'utf8'));
  });
});
