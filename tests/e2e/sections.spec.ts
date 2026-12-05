import { expect, findPage, markDocument, pathOf, test, waitForApp } from '@/tests/helpers/e2e';

import type { Page } from '@playwright/test';
import type { TContentGroup } from '@/types/common';

/**
 * Sections of the index pages: letters scroll to their section; an author
 * badge, the name above the songs of an author and the author line of a song
 * open the page of the author. An author without a page keeps a badge that
 * scrolls to the section.
 */

/** Distance in px from the top of the scroller to the top of the section, minus its scroll margin. */
function offsetFromTop(page: Page, id: string): Promise<number> {
  return page.evaluate((sectionId) => {
    const section = document.getElementById(sectionId);
    const scroller = document.querySelector('.Layout__content');
    const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
    return Math.round(section.getBoundingClientRect().top - scroller.getBoundingClientRect().top - margin);
  }, id);
}

/** A group in the middle: the page can scroll it to the top. */
function middleGroup(groups: TContentGroup[]): TContentGroup {
  return groups[Math.floor(groups.length / 3)];
}

const scrollTop = (page: Page) => page.locator('.Layout__content').evaluate((el) => el.scrollTop);

test('a row of the all-authors page opens the page of the author, without a new document', async ({ page }) => {
  const authors = findPage('authors', 'an author with a page', (candidate) =>
    candidate.data.groups.some((group) => group.authorId)
  );
  const { bookId } = authors.route;
  const group = authors.data.groups.find((candidate) => candidate.authorId);

  await page.goto(pathOf(authors));
  await waitForApp(page);
  const isSameDocument = await markDocument(page);

  await page.locator(`.AuthorList a[href="/${bookId}/authors/${group.authorId}/"]`).click();

  await expect(page).toHaveURL((url) => url.pathname === `/${bookId}/authors/${group.authorId}/`);
  await expect(page.locator('h1')).toHaveText(group.name);
  await expect(page.locator('.AuthorSongs .ContentItem')).toHaveCount(group.items.length);
  expect(await isSameDocument()).toBe(true);
});

test('a letter of the A–Z page scrolls to the letter', async ({ page }) => {
  const az = findPage('a-z', 'many letters', (candidate) => candidate.data.groups.length > 9);
  const group = middleGroup(az.data.groups);

  await page.goto(pathOf(az));
  await waitForApp(page);

  await page.locator('.Pills__button').getByText(group.name, { exact: true }).click();

  await expect.poll(() => offsetFromTop(page, `section-${group.name}`)).toBe(0);
  expect(await scrollTop(page)).toBeGreaterThan(0);
});

test('the author of a song opens the page of that author, and its link back opens all authors', async ({ page }) => {
  const song = findPage(
    'song',
    'a song with author lines whose author has a page',
    (candidate) => !!candidate.data.authorId && candidate.data.song.author?.length > 0
  );
  const { bookId } = song.route;

  await page.goto(pathOf(song));
  await waitForApp(page);
  const isSameDocument = await markDocument(page);

  await page.locator('.SongHeader__author a').first().click();

  await expect(page).toHaveURL((url) => url.pathname === `/${bookId}/authors/${song.data.authorId}/`);
  await expect(page.locator('.AuthorSongs a[href^="' + pathOf(song) + '"]')).toHaveCount(1);

  await page.locator('.AuthorHeader__all').click();

  await expect(page).toHaveURL((url) => url.pathname === `/${bookId}/authors/`);
  expect(await isSameDocument()).toBe(true);
});
