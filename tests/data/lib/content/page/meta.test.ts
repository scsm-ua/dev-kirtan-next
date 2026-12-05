import { describe, expect, it } from 'vitest';

import { pageHandler } from '@/lib/content/page';
import { getPageDescription, getPageMeta } from '@/lib/content/page/meta';
import { SITE } from '@/other/constants';
import { getAbsoluteUrl } from '@/other/paths';
import { getBookIds, getBooksMap, getPageItems } from '@/tests/helpers/books';

import type { TPage } from '@/types/page';

const book = getBooksMap().en;
const bookName = book.title_full_short || book.title;

const makePage = (body: string, title = 'About'): TPage => ({ meta: { title }, body });

describe('getPageMeta', () => {
  const meta = getPageMeta(makePage('Some text of the page.'), { bookId: 'en', slug: 'about' });

  it('names the page, the book and the site in the title', () => {
    expect(meta.title).toBe(`About – ${bookName} | ${SITE.NAME}`);
  });

  it('leaves the site name out of a title that is too long with it', () => {
    const title = 'T'.repeat(60 - ` – ${bookName}`.length);
    const fits = getPageMeta(makePage('text', title.slice(SITE.NAME.length + 3)), { bookId: 'en', slug: 'about' });
    const long = getPageMeta(makePage('text', title), { bookId: 'en', slug: 'about' });

    expect((fits.title as string).endsWith(` – ${bookName} | ${SITE.NAME}`)).toBe(true);
    expect(fits.title).toHaveLength(60);
    expect(long.title).toBe(`${title} – ${bookName}`);
  });

  it('describes the page by its text, also for sharing', () => {
    expect(meta.description).toBe('Some text of the page.');
    expect(meta.openGraph.description).toBe(meta.description);
    expect(meta.twitter.description).toBe(meta.description);
  });

  it('has the page path as the canonical', () => {
    expect(meta.alternates.canonical).toBe('/en/about/');
  });

  it('describes the page as an article at its absolute URL', () => {
    expect(meta.openGraph).toMatchObject({
      title: `About – ${bookName}`,
      type: 'article',
      url: getAbsoluteUrl('/en/about/')
    });
  });
});

describe('getPageDescription', () => {
  const describePage = (body: string) => getPageDescription(makePage(body));

  it('is the text without markdown marks, tags, styles, tables and character references', () => {
    const body = [
      '<style>\np { margin: 0; }\n</style>',
      'Plain **bold** *italic* [a link](https://example.com), a&nbsp;space &amp; a soft\u00ADhyphen.',
      '| Letter | Sound |\n| --- | --- |\n| a | o |',
      '![A photo](https://example.com/photo.jpg)',
      'The end.'
    ].join('\n\n');

    expect(describePage(body)).toBe('Plain bold italic a link, a space & a softhyphen. The end.');
  });

  it('writes numbered character references as their characters', () => {
    // An apostrophe and a quote mark of the text leave the markdown renderer as references.
    expect(describePage(`The Maṭh's "guide" &#8212; and &#x2014; dashes.`)).toBe(
      `The Maṭh's "guide" — and — dashes.`
    );
  });

  it('starts after the first heading and leaves the other headings out', () => {
    const body = '*All glories*\n\n# The Title\n\nFirst paragraph.\n\n## A section\n\nSecond paragraph.';

    expect(describePage(body)).toBe('First paragraph. Second paragraph.');
  });

  it('takes the text above the heading when there is none below it', () => {
    expect(describePage('Only an opening line.\n\n# The Title')).toBe('Only an opening line.');
  });

  it('starts with a capital letter and keeps blocks without punctuation apart', () => {
    expect(describePage('# Advice\n\n*by the author*\n\n1. Read books\n2. Chant\n\nThe end.')).toBe(
      'By the author — Read books — Chant — The end.'
    );
  });

  it('joins the lines of a paragraph with a space', () => {
    expect(describePage('First line,\\\nsecond line.')).toBe('First line, second line.');
  });

  it('cuts a long text at a whole word, without punctuation before the mark', () => {
    const description = describePage(`${'word '.repeat(29)}last, ${'tail '.repeat(20)}`);

    expect(description).toBe(`${'Word ' + 'word '.repeat(28)}last…`);
    expect(description.length).toBeLessThanOrEqual(155);
  });

  it('is the title for a page without text', () => {
    expect(describePage('# Only a heading')).toBe('About');
    expect(describePage('')).toBe('About');
  });
});

describe.each(getBookIds().filter((bookId) => getPageItems(bookId).length > 0))('page metadata of %s', (bookId) => {
  it('gives every page a title of its own with the book, and a description of its text', async () => {
    const name = getBooksMap()[bookId].title_full_short || getBooksMap()[bookId].title;
    const titles: string[] = [];

    for (const { id: slug } of getPageItems(bookId)) {
      const page = await pageHandler.load(slug, bookId);
      const { description, title } = getPageMeta(page, { bookId, slug });

      titles.push(title as string);
      expect(title, slug).toContain(`${page.meta.title} – ${name}`);
      expect(description, slug).not.toBe(page.meta.title);
      expect(description, slug).not.toMatch(/[<>]|&\w+;|\s{2}/);
      expect(description.length, `${slug}: ${description}`).toBeGreaterThanOrEqual(70);
      expect(description.length, `${slug}: ${description}`).toBeLessThanOrEqual(155);
    }

    expect(new Set(titles).size).toBe(titles.length);
  });
});
