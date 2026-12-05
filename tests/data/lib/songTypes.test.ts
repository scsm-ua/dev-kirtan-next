import { describe, expect, it } from 'vitest';

import { getSongType } from '@/lib/songTypes';
import { translate } from '@/other/i18n';
import songTypes from '@/source/song-types.json';
import { getBookIds, getSongItems } from '@/tests/helpers/books';

const TYPES = Object.keys(songTypes) as Array<keyof typeof songTypes>;
const slugsOf = (type: keyof typeof songTypes) => Object.keys(songTypes[type]);
const listed = TYPES.flatMap(slugsOf);
const songSlugs = new Set(getBookIds().flatMap((bookId) => getSongItems(bookId).map((item) => item.id)));

describe('source/song-types.json', () => {
  it('lists only songs that a book has', () => {
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.filter((slug) => !songSlugs.has(slug))).toEqual([]);
  });

  it('lists a song once', () => {
    expect(listed.filter((slug, i) => listed.indexOf(slug) !== i)).toEqual([]);
  });

  it('has a title for every song', () => {
    const songs = TYPES.flatMap((type) => Object.entries<{ title: string }>(songTypes[type]));

    expect(songs.filter(([, song]) => !song.title.trim()).map(([slug]) => slug)).toEqual([]);
  });

  it.each(TYPES)('has the words of the description for "%s" in every language', (type) => {
    const key = `SONG_PAGE.META_DESCRIPTION.${type.toUpperCase().replace(/-/g, '_')}`;

    for (const bookId of getBookIds()) {
      expect(translate(bookId, key), bookId).toBeTruthy();
      expect(translate(bookId, `${key}_BY`), bookId).toContain('{author}');
    }
  });
});

describe('getSongType', () => {
  it.each(TYPES)('gives "%s" to the songs listed under it', (type) => {
    expect(slugsOf(type).map(getSongType)).toEqual(slugsOf(type).map(() => type));
  });

  it('gives "song" to every other song', () => {
    const others = [...songSlugs].filter((slug) => !listed.includes(slug));

    expect(others.length).toBeGreaterThan(0);
    expect(others.filter((slug) => getSongType(slug) !== 'song')).toEqual([]);
  });
});
