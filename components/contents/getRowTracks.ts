import type { TItemAudio, TListItem } from '@/types/common';

/**
 * The recording of a row. `isAlias`: an earlier row of the page has the same
 * recording, so this row only shows and toggles that player (`PlayerButton`).
 */
export type TRowTrack = TItemAudio & { isAlias: boolean };

/**
 * The recording of every row of a page (`item.audio`, the first one of the
 * song): `lists` are its lists of rows in the order they are rendered, the
 * result has the same shape. A page has one player per URL: the first row of a
 * recording owns it, later ones are aliases. By URL, not by song, because two
 * songs can share a recording. A `(hidden)` item has no play button, as it has
 * no place in the audio lists.
 */
export function getRowTracks(lists: Array<Array<TListItem>>): Array<Array<TRowTrack | undefined>> {
  const seen = new Set<string>();

  return lists.map((items) =>
    items.map((item) => {
      const track = item.audio;
      if (!track || item.title.includes('(hidden)')) return undefined;

      const isAlias = seen.has(track.url);
      seen.add(track.url);
      return { ...track, isAlias };
    })
  );
}
