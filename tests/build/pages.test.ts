import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';

import { getBookLocale } from '@/other/helpers';
import { getBookOgLocale } from '@/lib/books';
import { getBookBundleUrl, getRoutePath } from '@/other/router/routes';
import {
  getBookIds,
  getBooksMap,
  getCanonicalBookId,
  getPrimaryBookId,
  getSongBooksByLocale
} from '@/tests/helpers/books';
import { findBrokenReferences } from '@/tests/helpers/ldJson';
import {
  getHtmlFile,
  getSitePath,
  listSiteFiles,
  ORIGIN,
  readJsonFile,
  readSiteFile,
  resolveSitePath
} from '@/tests/helpers/site';

import type { TPageData } from '@/types/pageData';

/**
 * Pages that are not for search engines: `noindex, follow`, no language versions and no JSON-LD.
 * `other` only leads to other pages; the author page with the id `unknown` is the hidden page
 * of the songs without an author.
 */
const isNavigationPage = (page: TPageData) =>
  page.kind === 'other' || (page.kind === 'author' && page.route.authorId === 'unknown');

/**
 * The static HTML of every app page, as crawlers and first visits get it:
 * head tags, headings and JSON-LD agree with the page data of the build.
 */

type TReport = {
  page: TPageData;
  path: string;
  lang: string;
  title: string;
  description: string;
  canonical: string;
  ogUrl: string;
  ogLocale: string;
  robots: string;
  /** Address by `hreflang` value, `x-default` included. */
  hreflang: Record<string, string>;
  h1: string[];
  /** How many headings (`h1`–`h6`) have no text. */
  emptyHeadings: number;
  /** How many `viewport` meta tags the head has. */
  viewports: number;
  ldJson: unknown[];
  /** Letters and digits of the song text (verses, translations), in page order; `''` when the page has none. */
  songLetters: string;
  /** Addresses of the previous / next links. */
  neighbours: string[];
};

const IS_PRODUCTION = process.env.NEXT_PUBLIC_ENV === 'production';

const attr = (doc: Document, selector: string, name: string) =>
  doc.querySelector(selector)?.getAttribute(name) ?? '';

/**
 * Letters and digits of a text, without tags, entities, markdown marks, spaces and
 * punctuation: the same for a line of a songbook file and for its HTML.
 */
const letters = (text: string) =>
  text
    .replace(/<[^>]*>|&\w+;/g, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '');

/** A line whose letters are the same in the songbook file and on the page: no link or image address in it. */
const isPlainLine = (line: string) => !!letters(line) && !/\]\(|<|&/.test(line);

/** Every page read so far, by path: the last block compares pages of different books. */
const allReports = new Map<string, TReport>();

/** Facts of one page; the DOM is dropped right away, so all pages fit in memory. */
function readPage(page: TPageData): TReport {
  const path = getRoutePath(page.route);
  const { document: doc } = new JSDOM(readSiteFile(getHtmlFile(path))).window;

  const report: TReport = {
    page,
    path,
    lang: doc.documentElement.lang,
    // Not `doc.title`: it collapses white space, `applyHead` sets the raw text.
    title: doc.querySelector('title')?.textContent ?? '',
    description: attr(doc, 'meta[name="description"]', 'content'),
    canonical: attr(doc, 'link[rel="canonical"]', 'href'),
    ogUrl: attr(doc, 'meta[property="og:url"]', 'content'),
    ogLocale: attr(doc, 'meta[property="og:locale"]', 'content'),
    robots: attr(doc, 'meta[name="robots"]', 'content'),
    hreflang: Object.fromEntries(
      [...doc.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => [
        link.getAttribute('hreflang'),
        link.getAttribute('href')
      ])
    ),
    h1: [...doc.querySelectorAll('h1')].map((h1) => h1.textContent.trim()),
    emptyHeadings: [...doc.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((heading) => !heading.textContent.trim()).length,
    viewports: doc.querySelectorAll('meta[name="viewport"]').length,
    songLetters: letters(doc.querySelector('.SongText__list')?.textContent ?? ''),
    neighbours: [...doc.querySelectorAll('.PrevNextNav a')].map((link) => link.getAttribute('href')),
    ldJson: [...doc.querySelectorAll('script[type="application/ld+json"]')].map((script) => {
      try {
        return JSON.parse(script.textContent);
      } catch {
        return null;
      }
    })
  };

  allReports.set(path, report);
  return report;
}

/** A JSON-LD node id defined by the JSON-LD of another built page. */
const isBuiltPageNode = (id: string) => {
  const sitePath = getSitePath(id, '/');
  return !!sitePath && !!resolveSitePath(sitePath);
};

describe.each(getBookIds())('HTML pages of %s', (bookId) => {
  let reports: TReport[];

  beforeAll(() => {
    reports = listSiteFiles(`data/${bookId}`)
      .filter((file) => `/${file}` !== getBookBundleUrl(bookId))
      .map((file) => readPage(readJsonFile<TPageData>(file)));
  });

  /** Runs `check` for every page; a returned text is a problem. */
  const checkPages = (check: (report: TReport) => string | false) => {
    const problems = reports.flatMap((report) => {
      const problem = check(report);
      return problem ? [`${report.path}: ${problem}`] : [];
    });

    expect(reports.length).toBeGreaterThan(0);
    expect(problems).toEqual([]);
  };

  it('are in the language of the book', () => {
    const locale = getBookLocale(bookId);
    const expectedOgLocale = getBookOgLocale(bookId);

    checkPages(({ lang, ogLocale }) => (lang !== locale || ogLocale !== expectedOgLocale) && `lang "${lang}", og:locale "${ogLocale}"`);
  });

  it('have the title and the description of their page data', () => {
    checkPages(({ page, title, description }) => {
      if (title !== page.head.title) return `title "${title}"`;
      return description !== page.head.description && `description "${description}"`;
    });
  });

  it('have one viewport tag', () => {
    checkPages(({ viewports }) => viewports !== 1 && `${viewports} viewport tags`);
  });

  it('have a <title> of their own in the book', () => {
    const paths = new Map<string, string[]>();
    reports.forEach(({ path, title }) => paths.set(title, [...(paths.get(title) ?? []), path]));

    expect([...paths].filter(([, shared]) => shared.length > 1)).toEqual([]);
  });

  it('describe an index page in 120 to 155 characters, with the name of the book where the text has one', () => {
    const book = getBooksMap()[bookId];
    const name = book.title_full_short || book.title;

    checkPages(({ page, description }) => {
      if (!['book-list', 'contents', 'a-z', 'authors'].includes(page.kind)) return false;
      if (/[{}]/.test(description)) return `unfilled mark in "${description}"`;
      if (page.kind !== 'book-list' && !description.includes(name)) return `no "${name}" in "${description}"`;

      return (description.length < 120 || description.length > 155) && `${description.length} characters: "${description}"`;
    });
  });

  it('describe an author page in at most 155 characters, with the name of the author and the number of songs', () => {
    checkPages(({ page, description }) => {
      // The hidden page of the songs without an author has the text of the all-authors page.
      if (page.kind !== 'author' || isNavigationPage(page)) return false;

      const { items, name } = page.data.author;
      if (/[{}]/.test(description)) return `unfilled mark in "${description}"`;
      if (!description.includes(name)) return `no "${name}" in "${description}"`;
      if (!description.includes(`(${items.length}): `)) return `no "(${items.length})" in "${description}"`;
      // With one song the text is the lead-in and one first line: a full sentence, never the name alone.
      if (description.length < 75) return `${description.length} characters: "${description}"`;
      // Songs are left out only when the text is full.
      if (description.endsWith('…') && description.length < 110) return `cut at ${description.length} characters: "${description}"`;

      return description.length > 155 && `${description.length} characters: "${description}"`;
    });
  });

  it('name the author in the <title> and the <h1> of an author page', () => {
    checkPages(({ page, title, h1 }) => {
      if (page.kind !== 'author') return false;

      const { name } = page.data.author;
      if (!title.includes(name)) return `title "${title}"`;

      return h1.join(' | ') !== name && `<h1> "${h1.join(' | ')}"`;
    });
  });

  it('name the singer in the <title>, the <h1> and the description of a singer page', () => {
    checkPages(({ page, title, description, h1 }) => {
      if (page.kind !== 'audio-singer') return false;

      const { count, name } = page.data.selected;
      if (!title.startsWith(`${name} – `)) return `title "${title}"`;
      if (h1.join(' | ') !== name) return `<h1> "${h1.join(' | ')}"`;
      if (/[{}]/.test(description)) return `unfilled mark in "${description}"`;
      if (!description.startsWith(name)) return `no "${name}" in "${description}"`;
      if (!description.includes(`(${count}): `)) return `no "(${count})" in "${description}"`;

      return (description.length < 70 || description.length > 155) && `${description.length} characters: "${description}"`;
    });
  });

  it('have an <h1> of their own among the singer pages, not the one of the audio page', () => {
    const paths = new Map<string, string[]>();
    reports
      .filter(({ page }) => page.kind === 'audio' || page.kind === 'audio-singer')
      .forEach(({ path, h1 }) => paths.set(h1.join(' | '), [...(paths.get(h1.join(' | ')) ?? []), path]));

    expect([...paths].filter(([, shared]) => shared.length > 1)).toEqual([]);
  });

  it('name a markdown page and the book in its <title>, and describe it by its text, also in the JSON-LD', () => {
    const book = getBooksMap()[bookId];
    const name = book.title_full_short || book.title;

    checkPages(({ page, title, description, ldJson }) => {
      if (page.kind !== 'page') return false;

      const pageTitle = page.data.page.meta.title;
      if (!title.startsWith(`${pageTitle} – ${name}`)) return `title "${title}"`;
      if (description === pageTitle || /[<>]|&\w+;/.test(description)) return `description "${description}"`;
      if (description.length < 70 || description.length > 155) return `${description.length} characters: "${description}"`;

      const nodes = ldJson.flatMap((json) => (json as { '@graph': Array<{ '@type': string; description?: string }> })['@graph']);
      const described = nodes.filter((node) => ['WebPage', 'Article'].includes(node['@type']));

      return (
        (described.length !== 2 || described.some((node) => node.description !== description)) &&
        `JSON-LD descriptions ${JSON.stringify(described.map((node) => node.description))}`
      );
    });
  });

  it('start the <title> of a song page with its first line', () => {
    const plain = (text: string) => letters(text.normalize('NFD').replace(/\p{M}/gu, '')).toLowerCase();

    checkPages(({ page, title }) => {
      if (page.kind !== 'song') return false;

      return !plain(title).startsWith(plain(page.data.song.meta.first_line)) && `title "${title}"`;
    });
  });

  it('name the canonical of their page data as canonical and og:url', () => {
    checkPages(({ page, canonical, ogUrl }) => {
      const expected = ORIGIN + page.head.canonical;
      return (canonical !== expected || ogUrl !== expected) && `canonical "${canonical}", og:url "${ogUrl}"`;
    });
  });

  it('are their own canonical, except a song that the `canonical_to` book also has', () => {
    checkPages(({ page, canonical }) => {
      const canonicalBookId = page.kind === 'song' ? getCanonicalBookId(bookId, page.route.slug) : bookId;
      const expectedPath = getRoutePath({ ...page.route, bookId: canonicalBookId });

      if (canonical !== ORIGIN + expectedPath) return `canonical "${canonical}"`;
      return !resolveSitePath(expectedPath) && 'the canonical page is not built';
    });
  });

  it('have the indexing policy of the book, page and environment', () => {
    const policy = (noindex: boolean) =>
      IS_PRODUCTION ? `${noindex ? 'noindex' : 'index'}, follow` : 'noindex, nofollow';

    checkPages(({ page, robots }) => {
      const expected = policy(!!getBooksMap()[bookId].hidden || isNavigationPage(page));
      return robots !== expected && `robots "${robots}"`;
    });
  });

  it('have language versions only in a primary book, or for a song the primary book lacks', () => {
    const locale = getBookLocale(bookId);
    const isPrimary = getPrimaryBookId(locale) === bookId;

    checkPages(({ page, hreflang }) => {
      const expected =
        page.kind === 'song'
          ? getSongBooksByLocale(page.route.slug)[locale] === bookId
          : isPrimary && page.kind !== 'page' && !isNavigationPage(page);
      const has = Object.keys(hreflang).length > 0;

      return has !== expected && `hreflang ${JSON.stringify(hreflang)}`;
    });
  });

  // A markdown page whose text has no h1 gets its title as one, not shown on the screen.
  it('have exactly one h1 (none on search) and no empty heading; a song page has the song title in it', () => {
    const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

    checkPages(({ page, h1, emptyHeadings }) => {
      if (emptyHeadings > 0) return `${emptyHeadings} empty headings`;
      const isAllowed = page.kind === 'search' ? h1.length === 0 : h1.length === 1;
      if (!isAllowed) return `h1: ${JSON.stringify(h1)}`;
      if (page.kind !== 'song') return false;

      const title = squash(page.data.song.title[0]);
      return !squash(h1[0] ?? '').includes(title) && `h1 "${h1[0]}" does not have the title "${title}"`;
    });
  });

  it('have the song text in the HTML: first and last verse, and the translation of every verse', () => {
    let checkedLines = 0;

    checkPages(({ page, songLetters }) => {
      if (page.kind !== 'song') return false;

      const { verses } = page.data.song;
      const withText = verses.filter((verse) => verse.text?.some(isPlainLine));
      const original = withText.length ? [withText[0].text.find(isPlainLine), withText.at(-1).text.findLast(isPlainLine)] : [];
      // Also for a verse, or a whole song, that has a translation and no original text.
      const translation = verses.flatMap((verse) => verse.translation ?? []).filter(isPlainLine);

      const lines = [...original, ...translation];
      checkedLines += lines.length;
      const missing = lines.filter((line) => !songLetters.includes(letters(line)));

      return missing.length > 0 && `not in the HTML: ${JSON.stringify(missing)}`;
    });

    // Guard: the check found lines to look for.
    if (reports.some(({ page }) => page.kind === 'song')) expect(checkedLines).toBeGreaterThan(0);
  });

  it('link to the previous and the next item of their first listing, in the HTML', () => {
    checkPages(({ page, neighbours }) => {
      if (page.kind !== 'song' && page.kind !== 'page') return false;

      const [nav] = Object.values(page.data.nav);
      const expected = [nav?.prev, nav?.next].flatMap((item) => (item ? [item.path] : []));

      return JSON.stringify(neighbours) !== JSON.stringify(expected) && `links ${JSON.stringify(neighbours)}`;
    });
  });

  it('have valid JSON-LD whose references point into the same graph or to a built page', () => {
    checkPages(({ page, ldJson }) => {
      if (page.kind === 'search' || isNavigationPage(page)) return ldJson.length > 0 && 'unexpected JSON-LD';
      if (!ldJson.length) return 'no JSON-LD';

      for (const json of ldJson as Array<{ '@context'?: string; '@graph'?: [] } | null>) {
        if (!json) return 'JSON-LD is not valid JSON';
        if (json['@context'] !== 'https://schema.org') return `@context "${json['@context']}"`;

        const broken = findBrokenReferences(json['@graph'] ?? [json], isBuiltPageNode);
        if (broken.length) return `broken references ${broken.join(', ')}`;
      }

      return false;
    });
  });
});

/**
 * Language versions of all books together. Runs after the blocks above have
 * read every page.
 */
describe('hreflang links between the books', () => {
  const pathOf = (url: string) => (url.startsWith(`${ORIGIN}/`) ? url.slice(ORIGIN.length) : null);

  /** Runs `check` for every page that has hreflang links; a returned text is a problem. */
  const checkLinkedPages = (check: (report: TReport, url: string) => string | false) => {
    const linked = [...allReports.values()].filter(({ hreflang }) => Object.keys(hreflang).length > 0);
    const problems = linked.flatMap((report) => {
      const problem = check(report, ORIGIN + report.path);
      return problem ? [`${report.path}: ${problem}`] : [];
    });

    expect(linked.length).toBeGreaterThan(0);
    expect(problems).toEqual([]);
  };

  it('list the page itself under the language of its book', () => {
    checkLinkedPages(({ hreflang, lang }, url) => hreflang[lang] !== url && `hreflang "${lang}" is "${hreflang[lang]}"`);
  });

  it('lead to built pages that are indexable, their own canonical and link back', () => {
    checkLinkedPages(({ hreflang, lang }, url) => {
      for (const [locale, target] of Object.entries(hreflang)) {
        const report = allReports.get(pathOf(target) ?? '');

        if (!report) return `${locale} → ${target}: no page`;
        if (report.canonical !== target) return `${locale} → ${target}: canonical "${report.canonical}"`;
        if (getBooksMap()[report.page.route.bookId].hidden || isNavigationPage(report.page)) return `${locale} → ${target}: noindex`;
        if (IS_PRODUCTION && !report.robots.startsWith('index')) return `${locale} → ${target}: robots "${report.robots}"`;
        if (report.hreflang[lang] !== url) return `${locale} → ${target}: no link back`;
        if (locale !== 'x-default' && report.lang !== locale) return `${locale} → ${target}: page in "${report.lang}"`;
      }

      return false;
    });
  });

  it('name the same x-default in every version: the English one, or none without it', () => {
    checkLinkedPages(({ hreflang }) => hreflang['x-default'] !== hreflang.en && `x-default "${hreflang['x-default']}", en "${hreflang.en}"`);
  });
});
