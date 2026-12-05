import { render } from '@testing-library/react';
import { afterAll, describe, expect, it, vi } from 'vitest';

import SongHeader from '@/components/song/SongHeader';
import { getAuthorIdByName, getBookIds, getSongItems, readSong } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';

import type { TPageDataOf } from '@/types/pageData';

vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

// The header starts the player toggle of a song with audio; the link of the author needs no player.
vi.mock('@/components/player/PlayerSyncToggle', () => ({ default: () => null }));

type TCase = { hasPage: boolean; metaAuthor: boolean };

/** Page data of the first real song with author lines that matches. Throws when none does. */
async function findSong(matches: (found: TCase) => boolean): Promise<TPageDataOf<'song'>> {
  for (const bookId of getBookIds()) {
    for (const item of getSongItems(bookId)) {
      const song = readSong(bookId, item.id);
      if (!song.author?.length) continue;

      const hasPage = !!item.author && !!getAuthorIdByName(bookId, item.author);
      if (matches({ hasPage, metaAuthor: !!song.meta.author })) {
        return loadPage({ kind: 'item', bookId, slug: item.id }, 'song');
      }
    }
  }

  throw new Error('No real song with author lines matches. Use an inline input for it or drop the case.');
}

/** `href` of every link of the author lines, as the song page renders the header. */
function renderAuthorLinks({ data, route }: TPageDataOf<'song'>): string[] {
  const { container } = render(<SongHeader authorId={data.authorId} bookId={route.bookId} song={data.song} />);

  return [...container.querySelectorAll('.SongHeader__author a')].map((link) => link.getAttribute('href'));
}

describe('SongHeader, the author line', () => {
  it('links every author line to the page of the author, when the author has one', async () => {
    const page = await findSong(({ hasPage }) => hasPage);
    const links = renderAuthorLinks(page);

    expect(page.data.authorId).toBeTruthy();
    expect(links.length).toBeGreaterThan(0);
    expect(new Set(links)).toEqual(new Set([`/${page.route.bookId}/authors/${page.data.authorId}/`]));
  });

  it('marks the link as the author of the page', async () => {
    const { data, route } = await findSong(({ hasPage }) => hasPage);
    const { container } = render(<SongHeader authorId={data.authorId} bookId={route.bookId} song={data.song} />);

    expect(container.querySelector('.SongHeader__author a').getAttribute('rel')).toBe('author');
  });

  // No real song with a page of the author lacks the id, so a real song is rendered without it.
  it('shows the author lines as plain text for an author without a page', async () => {
    const { data, route } = await findSong(({ hasPage }) => hasPage);
    const { container } = render(<SongHeader bookId={route.bookId} song={data.song} />);

    expect(container.querySelectorAll('.SongHeader__author a')).toHaveLength(0);
    expect(container.querySelector('.SongHeader__author').textContent.trim()).toBeTruthy();
  });

  it('has no link for a real song whose author has no page', async () => {
    const page = await findSong(({ hasPage }) => !hasPage);

    expect(page.data.authorId).toBeUndefined();
    expect(renderAuthorLinks(page)).toEqual([]);
  });
});
