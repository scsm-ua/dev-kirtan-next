import songTypes from '@/source/song-types.json';

/**
 * What a song item is. Most are songs; `source/song-types.json` lists the
 * slugs of the others by type, as `slug → { title }`. The title is only a note
 * for the person who reads the file (from the first book that has the song);
 * the code does not use it. A slug is the same in every book, so the file
 * covers all of them. A new type needs the sentence parts
 * `SONG_PAGE.META_DESCRIPTION.<TYPE>` and `<TYPE>_BY` in every language.
 */
export type TSongType = 'song' | keyof typeof songTypes;

/**/
export const DEFAULT_SONG_TYPE = 'song';

const typeBySlug = new Map<string, TSongType>(
  Object.entries(songTypes).flatMap(([type, songs]) =>
    Object.keys(songs).map((slug): [string, TSongType] => [
      slug,
      type as TSongType
    ])
  )
);

/** The type of the song with this slug: `song` unless the file lists it. */
export function getSongType(slug: string): TSongType {
  return typeBySlug.get(slug) ?? DEFAULT_SONG_TYPE;
}
