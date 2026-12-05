import { expect, findPage, getBookPages, getNeighbours, pathOf, test, waitForApp } from '@/tests/helpers/e2e';

import type { Page } from '@playwright/test';
import type { TSong } from '@/types/song';

/** What the reader chose stays chosen: after a reload and on the next song. */

const openCount = (page: Page, selector: string) =>
  page.locator(`.Collapse[data-state="open"] ${selector}`).count();

const hasPlainText = (song: TSong) => song.hasVersesText && song.hasVersesTranslations && !song.hasWbw;

test('the view mode picked with a key stays after a reload and on the next song', async ({ page }) => {
  const song = findPage('song', 'verses and translations, and the next song too', (candidate) => {
    const { next } = getNeighbours(candidate);
    const nextPage = next && getBookPages(candidate.route.bookId).find((other) => pathOf(other) === next.path);
    return hasPlainText(candidate.data.song) && nextPage?.kind === 'song' && hasPlainText(nextPage.data.song);
  });
  const nextPath = getNeighbours(song).next.path;

  await page.goto(pathOf(song));
  await waitForApp(page);
  await expect.poll(() => openCount(page, '.VerseText')).toBeGreaterThan(0);

  await page.keyboard.press('3');
  await expect.poll(() => openCount(page, '.VerseText')).toBe(0);
  expect(await openCount(page, '.VerseTranslation__paragraph')).toBeGreaterThan(0);

  await page.reload();
  await waitForApp(page);
  await expect.poll(() => openCount(page, '.VerseTranslation__paragraph')).toBeGreaterThan(0);
  expect(await openCount(page, '.VerseText')).toBe(0);

  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(nextPath);
  await expect.poll(() => openCount(page, '.VerseTranslation__paragraph')).toBeGreaterThan(0);
  expect(await openCount(page, '.VerseText')).toBe(0);

  await page.keyboard.press('1');
  await expect.poll(() => openCount(page, '.VerseText')).toBeGreaterThan(0);
});

/**
 * A song page opened by its URL has the prerendered view in its HTML: verses
 * and translations. The app switches to the reader's saved modes when it starts.
 */
test.describe('before the app starts', () => {
  const songText = (page: Page) => page.locator('.SongText__list');

  /** Opens a song with verses and translations; the app scripts never run, so the page stays as the HTML has it. */
  async function openStaticSong(page: Page, savedViewMode?: string) {
    const song = findPage('song', 'verses and translations', (candidate) => hasPlainText(candidate.data.song));

    await page.route(/\.js(\?.*)?$/, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
    if (savedViewMode) {
      await page.addInitScript((mode) => localStorage.setItem('SONG_VIEW_MODE', mode), savedViewMode);
    }
    await page.goto(pathOf(song));
  }

  for (const savedViewMode of [undefined, 'verse']) {
    test(`the verses and the translations are visible, with ${savedViewMode ? `"${savedViewMode}"` : 'no mode'} saved`, async ({ page }) => {
      await openStaticSong(page, savedViewMode);

      await expect(songText(page).locator('.VerseText').first()).toBeVisible();
      await expect(songText(page).locator('.VerseTranslation__paragraph').first()).toBeVisible();
    });
  }

  test('the verses have their full height from the first frame, with no opening animation from zero', async ({ page }) => {
    // Height of the first verse block in every frame of the first second.
    await page.addInitScript(() => {
      const heights: string[] = [];
      (window as unknown as { __heights: string[] }).__heights = heights;
      const start = performance.now();
      const tick = () => {
        const block = document.querySelector('.SongText__list .Collapse__content');
        if (block) heights.push(getComputedStyle(block).height);
        if (performance.now() - start < 1000) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await openStaticSong(page);
    await page.waitForFunction(() => performance.now() > 1100);

    const heights = await page.evaluate(() => (window as unknown as { __heights: string[] }).__heights);

    expect(heights.length).toBeGreaterThan(0);
    expect(new Set(heights).size, `heights seen: ${[...new Set(heights)].join(', ')}`).toBe(1);
    expect(heights[0]).not.toBe('0px');
  });
});

test('a saved view mode is applied when the app starts on a full page load', async ({ page }) => {
  const song = findPage('song', 'verses and translations', (candidate) => hasPlainText(candidate.data.song));
  await page.addInitScript(() => localStorage.setItem('SONG_VIEW_MODE', 'verse'));

  await page.goto(pathOf(song));
  await waitForApp(page);

  await expect.poll(() => openCount(page, '.VerseTranslation__paragraph')).toBe(0);
  expect(await openCount(page, '.VerseText')).toBeGreaterThan(0);
});

for (const wbwMode of ['inline', 'classical']) {
  test(`a saved "${wbwMode}" word-by-word mode is applied when the app starts on a full page load`, async ({ page }) => {
    const song = findPage('song', 'word-by-word for every word', ({ data }) =>
      data.song.hasVersesText && data.song.hasVersesTranslations && data.song.hasWbw && data.song.fullInlineWbw);
    await page.addInitScript((mode) => localStorage.setItem('SONG_WBW_MODE', mode), wbwMode);

    await page.goto(pathOf(song));
    await waitForApp(page);

    await expect.poll(() => openCount(page, wbwMode === 'inline' ? '.LearnVerse' : '.VerseWbw')).toBeGreaterThan(0);
    expect(await openCount(page, wbwMode === 'inline' ? '.VerseWbw' : '.LearnVerse')).toBe(0);
  });
}
