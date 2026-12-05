import { describe, expect, it } from 'vitest';

import LdJsonSong from '@/other/metadata/LdJsonSong';
import { getBookLocale } from '@/other/helpers';
import { getAbsoluteUrl, getSongPath } from '@/other/paths';
import {
  getAuthorIdByName,
  getAuthorIds,
  getBookIds,
  getBooksMap,
  getCanonicalBookId,
  getSongBooksByLocale,
  getSongItems,
  readSong
} from '@/tests/helpers/books';
import { findBrokenReferences, getNode, readLdJson } from '@/tests/helpers/ldJson';
import { findSongPage, loadPage, loadSongPage } from '@/tests/helpers/pageData';

import type { TSongCase } from '@/tests/helpers/cases';

/** JSON-LD of the first real song that covers the case, as the song route renders it. */
async function load(name: TSongCase) {
  const { data, route } = await loadSongPage(name);
  const { bookId, slug } = route;
  const element = LdJsonSong({
    bookId,
    bookTitle: data.book.title,
    slug,
    song: data.song
  });

  return { ...data, bookId, slug, graph: readLdJson(element)['@graph'], url: getAbsoluteUrl(getSongPath(bookId, slug)) };
}

/** A song with `meta.author`, and the id of the author's page in its book, if there is one. */
type TAuthorCase = { authorId: string | undefined; bookId: string; slug: string };

/**
 * The composer of the first real song with `meta.author` that matches, as
 * the song route renders it. Throws when no real song matches.
 */
async function loadComposer(matches: (candidate: TAuthorCase) => boolean) {
  for (const bookId of getBookIds()) {
    for (const { id: slug } of getSongItems(bookId)) {
      const name = readSong(bookId, slug).meta.author;
      if (!name || !matches({ authorId: getAuthorIdByName(bookId, name), bookId, slug })) continue;

      const { data } = await loadPage({ kind: 'item', bookId, slug }, 'song');
      const element = LdJsonSong({ bookId, bookTitle: data.book.title, slug, song: data.song });
      const { composer, lyricist } = getNode(readLdJson(element)['@graph'], 'MusicComposition');

      return { bookId, composer, lyricist, name, slug };
    }
  }

  throw new Error('No real song with meta.author matches. Use an inline input for it or drop the case.');
}

describe('LdJsonSong', () => {
  it.each(['meta-author', 'no-author', 'several-singers', 'in-several-books'] as const)(
    'is a graph whose references all resolve: %s',
    async (name) => {
      const { graph, url } = await load(name);

      expect(findBrokenReferences(graph)).toEqual([]);
      expect(getNode(graph, 'WebPage')).toMatchObject({ '@id': url, url });
      expect(getNode(graph, 'MusicComposition')['@id']).toBe(`${url}#composition`);
    }
  );

  it('names the book, the contents and the song in the breadcrumb', async () => {
    const { book, graph, song } = await load('meta-author');
    const { itemListElement } = getNode(graph, 'BreadcrumbList') as { itemListElement: Array<{ name: string }> };

    expect(itemListElement.map((item) => item.name)).toEqual([
      book.title,
      expect.any(String),
      song.title.join(' ')
    ]);
  });

  it('names the author as the composer when the song has meta.author', async () => {
    const { graph, song } = await load('meta-author');

    expect(getNode(graph, 'MusicComposition').composer).toMatchObject({ name: song.meta.author });
  });

  it('gives the composer the page of the author, when the author has one', async () => {
    const { bookId, composer, lyricist, name } = await loadComposer((candidate) => !!candidate.authorId);
    const authorUrl = getAbsoluteUrl(`/${bookId}/authors/${getAuthorIdByName(bookId, name)}/`);

    expect(composer).toEqual({ '@type': 'Person', '@id': `${authorUrl}#person`, name, url: authorUrl });
    expect(lyricist).toEqual(composer);
  });

  it('names the page of the author in the canonical book of the song, when that book has the author', async () => {
    const { bookId, composer, name, slug } = await loadComposer(
      (candidate) =>
        getCanonicalBookId(candidate.bookId, candidate.slug) !== candidate.bookId &&
        getAuthorIds(getCanonicalBookId(candidate.bookId, candidate.slug)).includes(candidate.authorId)
    );
    const target = getCanonicalBookId(bookId, slug);

    expect(composer).toMatchObject({
      name,
      url: getAbsoluteUrl(`/${target}/authors/${getAuthorIdByName(bookId, name)}/`)
    });
  });

  it('names the composer alone when the author has no page', async () => {
    const { composer, lyricist, name } = await loadComposer((candidate) => !candidate.authorId);

    expect(composer).toEqual({ '@type': 'Person', name });
    expect(lyricist).toEqual(composer);
  });

  it('names no composer for a song without meta.author', async () => {
    const { graph } = await load('author-line-only');

    expect(getNode(graph, 'MusicComposition')).not.toHaveProperty('composer');
  });

  it('lists a recording per singer', async () => {
    const { graph, song } = await load('several-singers');
    const { audio, name } = getNode(graph, 'MusicComposition') as {
      audio: Array<{ name: string; url: string }>;
      name: string;
    };

    expect(audio.map((recording) => recording.url)).toEqual(song.resources.audio.map((a) => a.embed_url));
    // A recording is named by the song and its singer.
    expect(audio.map((recording) => recording.name)).toEqual(song.resources.audio.map((a) => `${name} – ${a.title}`));
  });

  it('lists no recordings for a song without audio', async () => {
    const { graph } = await load('no-audio');

    expect(getNode(graph, 'MusicComposition')).not.toHaveProperty('audio');
  });

  it('links the song in the other languages as translations: the same books as hreflang', async () => {
    const { bookId, graph, slug } = await load('primary-in-several-languages');
    const { workTranslation } = getNode(graph, 'MusicComposition') as {
      workTranslation: Array<{ '@id': string; inLanguage: string }>;
    };
    const others = Object.entries(getSongBooksByLocale(slug)).filter(([locale]) => locale !== getBookLocale(bookId));

    expect(workTranslation.map((work) => [work.inLanguage, work['@id']])).toEqual(
      others.map(([locale, id]) => [locale, `${getAbsoluteUrl(getSongPath(id, slug))}#composition`])
    );
  });

  it('describes a song of a `canonical_to` book as the page of the named book', async () => {
    const { data, route } = await loadSongPage('canonical-in-another-book');
    const { bookId, slug } = route;
    const target = getBooksMap()[bookId].canonical_to;
    const url = getAbsoluteUrl(getSongPath(target, slug));
    const graph = readLdJson(LdJsonSong({ bookId, bookTitle: data.book.title, slug, song: data.song }))['@graph'];
    const { itemListElement } = getNode(graph, 'BreadcrumbList') as {
      itemListElement: Array<{ item?: string; name: string }>;
    };

    expect(findBrokenReferences(graph)).toEqual([]);
    expect(getNode(graph, 'WebPage')).toMatchObject({ '@id': url, url });
    expect(getNode(graph, 'MusicComposition')['@id']).toBe(`${url}#composition`);
    expect(itemListElement[0]).toMatchObject({
      item: getAbsoluteUrl(`/${target}/`),
      name: getBooksMap()[target].title
    });
    expect(itemListElement[1].item).toBe(getAbsoluteUrl(`/${target}/contents/`));
  });

  it('adds the first line as another name of the song', async () => {
    const { graph, song } = await load('alt-first-lines');
    const { alternateName } = getNode(graph, 'MusicComposition') as { alternateName: string[] };

    expect(alternateName[0]).toBe(song.meta.first_line);
    expect(alternateName.length).toBeGreaterThan(1);
  });

  it('names the song and the page by the plain title: no author, no subtitle', async () => {
    const { graph, song } = await load('meta-author');
    const title = song.title.join(' ');

    expect(getNode(graph, 'MusicComposition').name).toBe(title);
    expect(getNode(graph, 'WebPage').name).toBe(title);
  });

  it('adds the spellings without diacritics as other names, each name once', async () => {
    const hasMarks = (text: string) => /\p{M}/u.test(text.normalize('NFD').replace(/[йёї]/giu, ''));
    const { data, route } = await findSongPage('a first line with diacritics', (song) => hasMarks(song.meta.first_line));
    const graph = readLdJson(
      LdJsonSong({ bookId: route.bookId, bookTitle: data.book.title, slug: route.slug, song: data.song })
    )['@graph'];
    const { alternateName, name } = getNode(graph, 'MusicComposition') as { alternateName: string[]; name: string };
    const plain = alternateName.filter((other) => !hasMarks(other));

    expect(alternateName).toContain(data.song.meta.first_line);
    expect(plain.map((other) => other.toLowerCase())).toContain(
      alternateName.find((other) => other === data.song.meta.first_line).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    );
    expect(new Set(alternateName).size).toBe(alternateName.length);
    expect(alternateName).not.toContain(name);
  });
});
