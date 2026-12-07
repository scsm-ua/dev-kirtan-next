import { act, fireEvent, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import Contents from '@/components/contents/Contents';
import { useIsOnline } from '@/other/hooks/useIsOnline';
import { translate } from '@/other/i18n';
import { getSongbookPagePath, getSongPath, getSongPathWithPage, SONGBOOK_PAGE } from '@/other/paths';
import { playerManager } from '@/other/player/PlayerManager';
import { getBookIds } from '@/tests/helpers/books';
import { loadPage } from '@/tests/helpers/pageData';
import { fakeAllSources } from '@/tests/helpers/player';
import { closePlayerPage } from '@/tests/helpers/playerPage';

import type { TPageDataOf } from '@/types/pageData';
import type { TListItem } from '@/types/common';

// The connectivity probe has no server to answer it in a test.
vi.mock('@/other/hooks/useIsOnline', () => ({ useIsOnline: vi.fn(() => true) }));

vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

// The real recordings are SoundCloud and audio files: nothing may load in a test.
fakeAllSources();
afterEach(closePlayerPage);

const pages = new Map<string, TPageDataOf<'contents'>>();

beforeAll(async () => {
  for (const bookId of getBookIds()) pages.set(bookId, await loadPage({ kind: 'contents', bookId }, 'contents'));
});

function renderContents(bookId: string) {
  const { data } = pages.get(bookId);
  return render(
    <Contents bookId={bookId} contents={data.groups} hasAudio={data.hasAudio}
      hasAuthors={!data.book.no_authors_page}
      shortcuts={data.book.shortcuts ?? []} />
  );
}

const isHidden = (item: TListItem) => item.title.includes('(hidden)');
const allItems = () => [...pages.values()].flatMap(({ data }) => data.groups.flatMap((group) => group.items));

describe('Contents: the real data covers every case', () => {
  it.each([
    ['a "(hidden)" item', isHidden],
    ['an item without translation', (item: TListItem) => item.has?.translation === false],
    ['an item with audio', (item: TListItem) => !!item.audio],
    ['an item with several pages', (item: TListItem) => item.pages?.length > 1]
  ])('%s', (_, matches) => {
    expect(allItems().some(matches)).toBe(true);
  });

  it('a group without a name', () => {
    expect([...pages.values()].some(({ data }) => data.groups.some((group) => !group.name))).toBe(true);
  });
});

describe.each(getBookIds())('Contents of %s', (bookId) => {
  it('lists every item except "(hidden)" ones, in order, with its link and title, and no tooltip', () => {
    const { container } = renderContents(bookId);
    const expected = pages
      .get(bookId)
      .data.groups.flatMap((group) => group.items)
      .filter((item) => !isHidden(item))
      .map((item) => ({ href: getSongPathWithPage(bookId, item), title: item.title, tooltip: null }));

    const shown = [...container.querySelectorAll('.ContentItem')].map((li) => ({
      href: li.querySelector('a').getAttribute('href'),
      title: li.querySelector('.ContentItem__title').textContent,
      tooltip: li.querySelector('.ContentItem__title').getAttribute('title')
    }));

    expect(shown).toEqual(expected);
  });

  it('marks audio, untranslated items and pages as the data says', () => {
    const { container } = renderContents(bookId);
    const items = pages
      .get(bookId)
      .data.groups.flatMap((group) => group.items)
      .filter((item) => !isHidden(item));
    const problems: string[] = [];

    container.querySelectorAll('.ContentItem').forEach((li, index) => {
      const { audio, has, id, page } = items[index];
      const pageText = li.querySelector('.ContentItem__page')?.textContent ?? '';
      const expectedPage = Array.isArray(page) ? page.join(', ') : String(page ?? '');

      // A song with audio has a play button instead of a mark; the button is not inside the link.
      if (!!li.querySelector(':scope > .ContentItem__info > .ContentItem__embed button.PlayToggle--outline') !== !!audio) problems.push(`${id}: play button`);
      if (li.querySelector('a button') || li.textContent.includes('♪')) problems.push(`${id}: button in the link, or the old mark`);
      if (li.querySelector('.ContentItem__title--normal') === null !== (has?.translation !== false)) problems.push(`${id}: translation`);
      if (pageText !== expectedPage) problems.push(`${id}: page "${pageText}" instead of "${expectedPage}"`);
    });

    expect(problems).toEqual([]);
  });

  it('has one section per group, with its name as heading and anchor id', () => {
    const { container } = renderContents(bookId);
    const sections = [...container.querySelectorAll('.ContentGroup')].map((li) => ({
      heading: li.querySelector('.ContentGroup__title')?.textContent ?? null,
      id: li.getAttribute('id')
    }));

    expect(sections).toEqual(
      pages.get(bookId).data.groups.map(({ name }) =>
        name ? { heading: name, id: `section-${name}` } : { heading: null, id: null }
      )
    );
  });

  it('starts with the A–Z link, then audio and shortcuts, and ends with the authors link in a book with author pages', () => {
    const { container, getByRole } = renderContents(bookId);
    const { book, hasAudio } = pages.get(bookId).data;
    const links = [...container.querySelectorAll('.IndexLink a')].map((a) => a.getAttribute('href'));

    expect(links).toEqual([
      getSongbookPagePath(bookId, SONGBOOK_PAGE.A_Z),
      ...(hasAudio ? [getSongbookPagePath(bookId, SONGBOOK_PAGE.AUDIO)] : []),
      ...(book.shortcuts ?? []).map(({ slug }) => getSongPath(bookId, slug)),
      ...(book.no_authors_page ? [] : [getSongbookPagePath(bookId, SONGBOOK_PAGE.AUTHORS)])
    ]);
    expect(getByRole('heading', { level: 1 }).textContent).toBe(translate(bookId, 'CONTENTS_PAGE.LINK_FULL_TITLE'));
  });
});

describe('Contents: play buttons', () => {
  /** A book whose contents list some recording twice: its second row has no player of its own. */
  const findBook = () =>
    getBookIds().find((bookId) => {
      const urls = shownItems(bookId).flatMap((item) => item.audio?.url ?? []);
      return new Set(urls).size < urls.length;
    });
  const shownItems = (bookId: string) =>
    pages.get(bookId).data.groups.flatMap((group) => group.items).filter((item) => !isHidden(item));
  const buttons = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>('.ContentItem__embed button')];

  it('has no button for the items without a recording', () => {
    const [bookId] = getBookIds();
    const groups = pages.get(bookId).data.groups.map((group) => ({
      ...group,
      items: group.items.map((item) => ({ ...item, audio: undefined }))
    }));
    const { container } = render(
      <Contents bookId={bookId} contents={groups} hasAudio={false} hasAuthors={false} shortcuts={[]} />
    );

    expect(buttons(container)).toHaveLength(0);
    expect(container.textContent).not.toContain('♪');
  });

  it('disables the buttons offline', () => {
    vi.mocked(useIsOnline).mockReturnValue(false);
    const { container } = renderContents(findBook());
    vi.mocked(useIsOnline).mockReturnValue(true);

    expect(buttons(container).every((button) => button.disabled)).toBe(true);
    fireEvent.click(buttons(container)[0]);
    expect(playerManager.getSnapshot().active).toBeNull();
  });

  it('plays the first recording of the song of the row; the dock gets the song and the singer', () => {
    const bookId = findBook();
    const { container } = renderContents(bookId);
    const rows = shownItems(bookId).filter((item) => !!item.audio);

    fireEvent.click(buttons(container)[1]);
    const { active } = playerManager.getSnapshot();

    expect(active.source.url).toBe(rows[1].audio.url);
    expect([active.title, active.subtitle]).toEqual([rows[1].title, rows[1].audio.singer]);
    expect(active.trackInfo).toEqual({ bookId, pageType: 'playlist', singer: rows[1].audio.singer, title: rows[1].title });
    // The click did not follow the link of the row.
    expect(container.querySelectorAll('.PlayerButton--active')).not.toHaveLength(0);
  });

  it('makes the page the playlist: every recording once, in the order of the page, in a circle', () => {
    const bookId = findBook();
    const { container } = renderContents(bookId);
    const urls = [...new Set(shownItems(bookId).flatMap((item) => item.audio?.url ?? []))];

    fireEvent.click(buttons(container)[0]);
    const played = urls.map(() => {
      const { url } = playerManager.getSnapshot().active.source;
      act(() => playerManager.playNext());
      return url;
    });

    expect(played).toEqual(urls);
    expect(playerManager.getSnapshot().active.source.url).toBe(urls[0]);
  });

  it('marks every row of the playing recording, and each of them pauses it', () => {
    const bookId = findBook();
    const { container } = renderContents(bookId);
    const rows = shownItems(bookId).filter((item) => !!item.audio);
    const urls = rows.map((item) => item.audio.url);
    const second = urls.findIndex((url, index) => urls.indexOf(url) < index);

    // The second row of the recording starts the player of its first row.
    fireEvent.click(buttons(container)[second]);
    const { active } = playerManager.getSnapshot();
    const marked = [...container.querySelectorAll('.ContentItem__embed')].map((el) => el.classList.contains('PlayerButton--active'));

    expect(active.source.url).toBe(urls[second]);
    expect(active.element).toBe(container.querySelectorAll('.ContentItem__embed')[urls.indexOf(urls[second])]);
    expect(marked).toEqual(urls.map((url) => url === urls[second]));
  });
});
