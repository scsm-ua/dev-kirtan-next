import { act, fireEvent, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import AZ from '@/components/a-z/AZ';
import { getSongbookPagePath, getSongPath, getSongPathWithPage, SONGBOOK_PAGE } from '@/other/paths';
import { playerManager } from '@/other/player/PlayerManager';
import { getBookIds } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';
import { fakeAllSources } from '@/tests/helpers/player';
import { closePlayerPage } from '@/tests/helpers/playerPage';

import type { TPageDataOf } from '@/types/pageData';

// The connectivity probe has no server to answer it in a test.
vi.mock('@/other/hooks/useIsOnline', () => ({ useIsOnline: vi.fn(() => true) }));

vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

// The real recordings are SoundCloud and audio files: nothing may load in a test.
fakeAllSources();
afterEach(closePlayerPage);

const pages = new Map<string, TPageDataOf<'a-z'>>();

beforeAll(async () => {
  for (const bookId of getBookIds()) pages.set(bookId, await loadPage({ kind: 'a-z', bookId }, 'a-z'));
});

function renderAZ(bookId: string) {
  const { data } = pages.get(bookId);
  return render(<AZ bookId={bookId} contents={data.groups} hasAudio={data.hasAudio} hasAuthors={!data.book.no_authors_page} shortcuts={data.book.shortcuts ?? []} />);
}

describe.each(getBookIds())('AZ of %s', (bookId) => {
  it('has one section per letter, each listing its lines in order with their links', () => {
    const { container } = renderAZ(bookId);
    const shown = [...container.querySelectorAll('.ContentGroup')].map((section) => ({
      letter: section.querySelector('.ContentGroup__title').textContent,
      items: [...section.querySelectorAll('.ContentItem a')].map((a) => ({
        href: a.getAttribute('href'),
        title: a.querySelector('.ContentItem__title').textContent
      }))
    }));

    expect(shown).toEqual(
      pages.get(bookId).data.groups.map((group) => ({
        letter: group.name,
        items: group.items.map((item) => ({ href: getSongPathWithPage(bookId, item), title: item.title }))
      }))
    );
  });

  it('gives every line of a song with audio a play button, outside its link', () => {
    const { container } = renderAZ(bookId);
    const items = pages.get(bookId).data.groups.flatMap((group) => group.items);
    const rows = [...container.querySelectorAll('.ContentItem')];

    expect(rows.map((row) => !!row.querySelector('.ContentItem__embed button'))).toEqual(items.map((item) => !!item.audio));
    expect(container.querySelector('.ContentItem a button')).toBeNull();
    expect(container.textContent).not.toContain('♪');
  });

  it('plays a song once in the playlist of the page, also when it has several first lines', ({ skip }) => {
    const { groups, hasAudio } = pages.get(bookId).data;
    if (!hasAudio) skip();
    const { container } = renderAZ(bookId);
    const urls = [...new Set(groups.flatMap((group) => group.items).flatMap((item) => item.audio?.url ?? []))];

    fireEvent.click(container.querySelector('.ContentItem__embed button'));
    const played = urls.map(() => {
      const { url } = playerManager.getSnapshot().active.source;
      act(() => playerManager.playNext());
      return url;
    });

    expect(played).toEqual(urls);
  });

  it('starts with the contents link, then audio and shortcuts, and ends with the authors link in a book with author pages', () => {
    const { container } = renderAZ(bookId);
    const { book, hasAudio } = pages.get(bookId).data;

    expect([...container.querySelectorAll('.IndexLink a')].map((a) => a.getAttribute('href'))).toEqual([
      getSongbookPagePath(bookId, SONGBOOK_PAGE.CONTENTS),
      ...(hasAudio ? [getSongbookPagePath(bookId, SONGBOOK_PAGE.AUDIO)] : []),
      ...(book.shortcuts ?? []).map(({ slug }) => getSongPath(bookId, slug)),
      ...(book.no_authors_page ? [] : [getSongbookPagePath(bookId, SONGBOOK_PAGE.AUTHORS)])
    ]);
  });
});
