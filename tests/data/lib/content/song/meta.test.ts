import { beforeAll, describe, expect, it } from 'vitest';

import { getDescription, getSongMeta } from '@/lib/content/song/meta';
import { songHandler } from '@/lib/content/song';
import { SITE } from '@/other/constants';
import { getBookLocale } from '@/other/helpers';
import { translate } from '@/other/i18n';
import { getAbsoluteUrl, getSongPath } from '@/other/paths';
import songTypes from '@/source/song-types.json';
import {
  getBookIds,
  getBooksMap,
  getPrimaryBookId,
  getSongBooksByLocale,
  getSongItems,
  hasSong,
  readSong
} from '@/tests/helpers/books';
import { findSong } from '@/tests/helpers/cases';

import type { Metadata } from 'next';
import type { TSongCase } from '@/tests/helpers/cases';
import type { TSongFile } from '@/tests/helpers/books';
import type { TSong } from '@/types/song';

const LANGUAGES = [...new Set(getBookIds().map((bookId) => bookId.slice(0, 2)))];
const FEATURES = ['LYRICS', 'TRANSLATION', 'WORD_BY_WORD', 'AUDIO'] as const;

const text = (language: string, key: string) => translate(language, `SONG_PAGE.META_DESCRIPTION.${key}`);

/** Letters and digits without diacritics and case: the same for two spellings of a line. */
const letters = (line: string) => line.normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();

/** The description names the feature: its words are there, whatever the case of the first letter. */
const names = (description: string, language: string, feature: string) =>
  description.toLowerCase().includes(text(language, feature).toLowerCase());

/**/
function makeSong(changes: object = {}): TSong {
  return {
    author: ['by Author Line'],
    meta: { author: 'Meta Author', first_line: 'first line' },
    title: ['Song', 'Title'],
    verses: [{ text: ['line'], translation: ['translated line'], word_by_word: ['word — meaning'] }],
    resources: { audio: [{ title: 'Singer', embed_url: 'https://example.com/track' }] },
    ...changes
  } as unknown as TSong;
}

describe.each(LANGUAGES)('getDescription in "%s"', (language) => {
  it('starts with the first line, then names the title, the author and the book', () => {
    const description = getDescription(makeSong({ verses: [{ text: ['line'] }], resources: {} }), language, 'Book');

    expect(description.startsWith('First line — Song Title. ')).toBe(true);
    expect(description).toContain('Meta Author');
    expect(description).not.toContain('by Author Line');
    expect(description).toContain('Book');
    expect(description).not.toMatch(/[{}]/);
    expect(description.endsWith('.')).toBe(true);
  });

  it('does not repeat a title that is the first line or its beginning', () => {
    const same = makeSong({ meta: { first_line: 'sóng title, and more' } });

    expect(getDescription(same, language, 'Book').startsWith('Sóng title, and more. ')).toBe(true);
  });

  it('has a sentence without an author for a song without one', () => {
    const song = makeSong({ author: ['unknown composer'], meta: { first_line: 'first line', 'no-author': 1 }, resources: {} });
    const description = getDescription(song, language, 'Book');

    expect(description).toContain(`${text(language, 'SONG')}.`);
    expect(description).not.toContain('unknown composer');
    expect(description).not.toMatch(/[{}]/);
  });

  it('calls a praṇām mantra by its own word, with and without an author', () => {
    const lyricsOnly = { verses: [{ text: ['line'] }], resources: {} };
    const withAuthor = getDescription(makeSong(lyricsOnly), language, 'Book', 'pranam-mantra');
    const noAuthor = getDescription(
      makeSong({ ...lyricsOnly, author: [], meta: { first_line: 'first line' } }),
      language,
      'Book',
      'pranam-mantra'
    );

    expect(withAuthor).toContain(text(language, 'PRANAM_MANTRA_BY').replace('{author}', 'Meta Author'));
    expect(noAuthor).toContain(`${text(language, 'PRANAM_MANTRA')}.`);
    expect(withAuthor + noAuthor).not.toContain(text(language, 'SONG'));
    expect(withAuthor + noAuthor).not.toMatch(/[{}]/);
  });

  it.each([
    ['all four', {}, FEATURES],
    ['no audio', { resources: {} }, ['LYRICS', 'TRANSLATION', 'WORD_BY_WORD']],
    ['lyrics only', { verses: [{ text: ['line'] }], resources: {} }, ['LYRICS']],
    ['a translation without the original', { verses: [{ translation: ['translated line'] }], resources: {} }, ['TRANSLATION']],
    [
      'no translation when the song says so, whatever notes its verses carry',
      { meta: { first_line: 'first line', translation: 'no' }, verses: [{ text: ['line'], translation: ['a note'] }] },
      ['LYRICS', 'AUDIO']
    ]
  ])('lists only what the song has: %s', (_name, changes, expected) => {
    const description = getDescription(makeSong(changes), language, '');

    expect(FEATURES.filter((feature) => names(description, language, feature))).toEqual(expected);
  });

  it('names the singers after the audio, each once, and as many as fit', () => {
    const audio = (...singers: string[]) => ({
      verses: [{ text: ['line'] }],
      resources: { audio: singers.map((title) => ({ title, embed_url: 'https://example.com/track' })) }
    });
    const afterAudio = (singers: string) => `${text(language, 'AUDIO')}: ${singers}`;
    const long = 'Long'.repeat(30);

    expect(getDescription(makeSong(audio('Ann', 'Bob', 'Ann')), language, '')).toContain(afterAudio('Ann, Bob.'));
    // `…` says that not every singer is named.
    expect(getDescription(makeSong(audio('Ann', long)), language, '')).toContain(afterAudio('Ann…'));

    const noRoom = getDescription(makeSong(audio(long)), language, 'Book');
    expect(noRoom).not.toContain(long);
    expect(names(noRoom, language, 'AUDIO')).toBe(true);
    expect(noRoom).toContain('Book');

    // The singers come before the book: a book that does not fit after them is left out.
    const room = 155 - getDescription(makeSong(audio('A')), language, '').length;
    const noBook = getDescription(makeSong(audio('A')), language, 'B'.repeat(room));
    expect(noBook).toContain(afterAudio('A.'));
    expect(noBook).not.toContain('BBB');
  });

  it('leaves out a part that does not fit into 155 characters, and keeps the others', () => {
    const lyricsOnly = { verses: [{ text: ['line'] }], resources: {} };
    const long = 'Long'.repeat(30);
    const describeSong = (changes: object, book = 'Book') => {
      const description = getDescription(makeSong({ ...lyricsOnly, ...changes }), language, book);

      expect(description.length).toBeLessThanOrEqual(155);
      expect(description.startsWith('First line')).toBe(true);
      expect(names(description, language, 'LYRICS')).toBe(true);

      return description;
    };

    const longBook = describeSong({}, long);
    expect(longBook).toContain('Song Title');
    expect(longBook).toContain('Meta Author');
    expect(longBook).not.toContain(long);

    // What the item is stays, without the author.
    const longAuthor = describeSong({ meta: { author: long, first_line: 'first line' } });
    expect(longAuthor).toContain('Song Title');
    expect(longAuthor).not.toContain(long);
    expect(longAuthor).toContain(`${text(language, 'SONG')}.`);
    expect(longAuthor).toContain('Book');

    // Too long even next to the first line alone.
    const longTitle = describeSong({ title: [long + long] });
    expect(longTitle).not.toContain(long);
    expect(longTitle).toContain('Meta Author');
  });
});

describe.each(getBookIds())('song metadata of %s', (bookId) => {
  let songs: Array<{ slug: string; file: TSongFile; meta: Partial<Metadata> }>;

  beforeAll(async () => {
    songs = await Promise.all(
      getSongItems(bookId).map(async ({ id: slug }) => ({
        slug,
        file: readSong(bookId, slug),
        meta: await getSongMeta(await songHandler.load(slug, bookId), { bookId, slug })
      }))
    );
  });

  /** Runs `check` for every song; a returned text is a problem. */
  const checkSongs = (check: (song: (typeof songs)[number]) => string | false) => {
    const problems = songs.flatMap((song) => {
      const problem = check(song);
      return problem ? [`${song.slug}: ${problem}`] : [];
    });

    expect(songs.length).toBeGreaterThan(0);
    expect(problems).toEqual([]);
  };

  it('has a <title> that starts with the first line and is not longer than the line with the site name', () => {
    checkSongs(({ file, meta }) => {
      const title = meta.title as string;
      const firstLine = file.meta.first_line;

      if (!letters(title).startsWith(letters(firstLine))) return `title "${title}"`;
      return title.length > Math.max(60, firstLine.length) && `title of ${title.length} characters`;
    });
  });

  it('has no two songs with the same <title>', () => {
    const counts = new Map<string, number>();
    songs.forEach(({ meta }) => counts.set(meta.title as string, (counts.get(meta.title as string) ?? 0) + 1));

    expect([...counts].filter(([, count]) => count > 1)).toEqual([]);
  });

  it('names the author without the words of the author line', () => {
    checkSongs(({ file, meta }) => {
      const expected = file.meta['no-author'] === 1 ? undefined : file.meta.author || file.author?.[0];
      const [author] = (meta.authors as Array<{ name: string }> | undefined) ?? [];

      return author?.name !== expected && `author "${author?.name}"`;
    });
  });

  it('has a description of 70 to 160 characters that starts with the first line', () => {
    checkSongs(({ file, meta }) => {
      const { description } = meta;

      if (!letters(description).startsWith(letters(file.meta.first_line))) return `description "${description}"`;
      return (description.length < 70 || description.length > 160) && `description of ${description.length} characters`;
    });
  });

  it('names only singers of the song after its audio, from the first one on', () => {
    const audioWords = `${text(bookId, 'AUDIO').toLowerCase()}: `;
    let named = 0;

    const wrong = songs.filter(({ file, meta }) => {
      const [, list] = meta.description.toLowerCase().split(audioWords);
      if (!list) return false;

      named++;
      const singers = [...new Set(file.resources.audio.map((audio) => audio.title.toLowerCase()))];
      // `a, b.` with every singer, `a…` with the first ones: in the order of the song.
      const lists = singers.map(
        (_, i) => singers.slice(0, i + 1).join(', ') + (i + 1 < singers.length ? '…' : '.')
      );

      return !lists.some((names) => list.startsWith(names));
    });

    expect(wrong.map(({ slug, meta }) => `${slug}: ${meta.description}`)).toEqual([]);
    // A book with recordings has descriptions with room for a singer.
    if (songs.some(({ file }) => file.resources?.audio?.length > 0)) expect(named).toBeGreaterThan(0);
  });

  it('promises a translation, word-by-word and audio only for a song that has them', () => {
    const count = { TRANSLATION: 0, WORD_BY_WORD: 0, AUDIO: 0 };

    checkSongs(({ file, meta }) => {
      const has = {
        TRANSLATION: file.meta.translation !== 'no' && file.verses.some((verse) => verse.translation?.length > 0),
        WORD_BY_WORD: file.verses.some((verse) => verse.word_by_word?.length > 0),
        AUDIO: file.resources?.audio?.length > 0
      };
      const wrong = Object.keys(has).filter((feature) => {
        if (has[feature]) count[feature]++;
        return names(meta.description, bookId, feature) !== has[feature];
      });

      return wrong.length > 0 && `wrong about ${wrong.join(', ')}: "${meta.description}"`;
    });

    // Guard: the book has songs with a translation, so the check saw both answers or all of one kind.
    expect(count.TRANSLATION + count.AUDIO).toBeGreaterThan(0);
  });
});

describe('getSongMeta', () => {
  it.each(['in-several-books', 'in-one-book', 'no-author'] as const)(
    'describes a real song: %s',
    async (name) => {
      const { bookId, slug } = findSong(name);
      const song = await songHandler.load(slug, bookId);
      const meta = await getSongMeta(song, { bookId, slug });
      const path = getSongPath(bookId, slug);

      expect(meta.alternates.canonical).toBe(path);
      expect(meta.description).toBeTruthy();
      expect(meta.openGraph).toMatchObject({ type: 'music.song', url: getAbsoluteUrl(path) });
      expect((meta.openGraph as { title: string }).title).toContain(song.title.join(' '));
      expect(meta.keywords).toContain(song.title[0]);
    }
  );

  it('describes a song by the type `source/song-types.json` gives its slug', async () => {
    const [slug] = Object.keys(songTypes['pranam-mantra']);
    const bookId = getBookIds().find((id) => hasSong(id, slug));
    const meta = await getSongMeta(await songHandler.load(slug, bookId), { bookId, slug });

    expect(meta.description).toContain(text(bookId, 'PRANAM_MANTRA'));
    expect(meta.description).not.toContain(text(bookId, 'SONG'));
  });

  it('ends the <title> with the site name, or with the name of a legacy edition that keeps its own pages', async () => {
    const books = getBooksMap();
    const seen = new Set<string>();

    for (const bookId of getBookIds()) {
      // The song with the shortest first line: its title has room for the name.
      const [{ id: slug }] = getSongItems(bookId).sort(
        (a, b) => readSong(bookId, a.id).meta.first_line.length - readSong(bookId, b.id).meta.first_line.length
      );
      const meta = await getSongMeta(await songHandler.load(slug, bookId), { bookId, slug });
      const ownEdition = !!books[bookId].is_legacy && !books[bookId].canonical_to;
      const name = ownEdition ? books[bookId].title : SITE.NAME;

      expect(meta.title, bookId).toMatch(new RegExp(` \\| ${name}$`));
      seen.add(ownEdition ? 'edition' : 'site');
    }

    expect(seen).toContain('site');
  });

  /** Canonical, shared URL and hreflang of the first real song that covers the case. */
  async function loadLinks(name: TSongCase) {
    const { bookId, slug } = findSong(name);
    const song = await songHandler.load(slug, bookId);
    const meta = await getSongMeta(song, { bookId, slug });

    return {
      bookId,
      canonical: meta.alternates.canonical,
      languages: meta.alternates.languages as Record<string, string> | undefined,
      ogUrl: (meta.openGraph as { url: string }).url,
      path: getSongPath(bookId, slug),
      slug
    };
  }

  it('lists one book per language for a song of a primary book, itself for its own language', async () => {
    const { bookId, canonical, languages, path, slug } = await loadLinks('primary-in-several-languages');
    const { 'x-default': fallback, ...byLocale } = languages;
    const expected = getSongBooksByLocale(slug);

    expect(canonical).toBe(path);
    expect(byLocale).toEqual(
      Object.fromEntries(Object.entries(expected).map(([locale, id]) => [locale, getSongPath(id, slug)]))
    );
    expect(byLocale[getBookLocale(bookId)]).toBe(path);
    expect(fallback).toBe(expected.en ? getSongPath(expected.en, slug) : undefined);
  });

  it('never lists a hidden book, and a legacy edition only when the primary book lacks the song', async () => {
    const books = getBooksMap();

    for (const name of ['primary-in-several-languages', 'legacy-only'] as const) {
      const { languages, slug } = await loadLinks(name);

      for (const [locale, path] of Object.entries(languages)) {
        if (locale === 'x-default') continue;

        const bookId = getBookIds().find((id) => getSongPath(id, slug) === path);
        const primary = getPrimaryBookId(locale);

        expect(books[bookId].hidden, path).toBeFalsy();
        if (bookId !== primary) expect(primary && hasSong(primary, slug), path).toBeFalsy();
      }
    }
  });

  it('leaves x-default out when the default language does not have the song', async () => {
    const { languages } = await loadLinks('not-in-default-language');

    expect(Object.keys(languages).length).toBeGreaterThan(0);
    expect(languages).not.toHaveProperty('x-default');
  });

  it('points a song of a `canonical_to` book to the named book, without language alternates', async () => {
    const { bookId, canonical, languages, ogUrl, slug } = await loadLinks('canonical-in-another-book');
    const target = getSongPath(getBooksMap()[bookId].canonical_to, slug);

    expect(canonical).toBe(target);
    expect(ogUrl).toBe(getAbsoluteUrl(target));
    expect(languages).toBeUndefined();
  });

  it('keeps a legacy song that the primary book also has self-canonical, without language alternates', async () => {
    const { canonical, languages, ogUrl, path } = await loadLinks('legacy-also-in-primary');

    expect(canonical).toBe(path);
    expect(ogUrl).toBe(getAbsoluteUrl(path));
    expect(languages).toBeUndefined();
  });

  it('makes a legacy song that the primary book lacks the version of its language', async () => {
    const { bookId, canonical, languages, path } = await loadLinks('legacy-only');

    expect(canonical).toBe(path);
    expect(languages[getBookLocale(bookId)]).toBe(path);
  });

  it('gives a song of a hidden book no language alternates', async () => {
    const { canonical, languages, path } = await loadLinks('in-hidden-book');

    expect(canonical).toBe(path);
    expect(languages).toBeUndefined();
  });
});
