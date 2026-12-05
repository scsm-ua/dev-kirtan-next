import { getBookDescriptionById } from '@/lib/books';
import { renderMarkdownBody } from '@/other/markdown';
import { getCommonMeta } from '@/other/metadata/helpers/getCommonMeta';
import { getOG } from '@/other/metadata/helpers/getOG';
import { MAX_DESCRIPTION_LENGTH } from '@/other/metadata/helpers/constants';
import { fitPageTitle, getBookPageTitle } from '@/other/metadata/helpers/getPageTitle';
import { capitalize } from '@/other/metadata/helpers/getSongPageTitle';
import { getSongPath } from '@/other/paths';
import { getTwitter } from '@/other/metadata/helpers/getTwitter';
import { getBookRobots } from '@/other/metadata/helpers/getBookRobots';

import type { Metadata } from 'next';
import type { TMetaCtx } from '@/lib/content/handler';
import type { TPage } from '@/types/page';

/**
 * Named character references the rendered HTML can have, as text. The renderer
 * turns the numbered ones of the source into characters itself and writes
 * only decimal ones (`&#39;`).
 */
const ENTITIES: Record<string, string> = { amp: '&', gt: '>', lt: '<', nbsp: ' ', quot: '"' };

/** Stands where a block of the text (paragraph, list item) ends. */
const BLOCK_END = '\u0001';

/** A block that ends like this needs nothing but a space before the next one. */
const ENDS_WITH_PUNCTUATION = /[.,;:!?…—–-]$/;

/**
 * The words of a markdown body as one line of plain text: what a reader sees,
 * without headings (the title is in the `<title>` already), tables, styles and
 * tags. Blocks are joined with a space; after a block without punctuation at
 * its end (a list item, a line of a title page) a dash keeps the two apart.
 */
function getPlainText(body: string): string {
  return renderMarkdownBody(body)
    .replace(/<(style|script|table|h[1-6])\b[\s\S]*?<\/\1>/gi, BLOCK_END)
    .replace(/<\/(p|li|div|blockquote|pre)>/gi, BLOCK_END)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_match, code) => String.fromCodePoint(Number(code)))
    .replace(/&(\w+);/g, (match, name) => ENTITIES[name] ?? match)
    // Soft hyphens: places where a word may break, not text.
    .replace(/\u00AD/g, '')
    .split(BLOCK_END)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .reduce((text, block) => (!text ? block : text + (ENDS_WITH_PUNCTUATION.test(text) ? ' ' : ' — ') + block), '');
}

/**
 * Description of a markdown page: the beginning of its text, with a capital
 * first letter, cut at a whole word, with `…` when text is left out. The text starts after the first
 * heading: what stands above it is an invocation, not what the page is about.
 * A page without text is described by its title.
 */
export function getPageDescription(page: TPage): string {
  const [beforeHeading, ...afterHeading] = page.body.split(/^#{1,6} .*$/m);
  const text = capitalize(getPlainText(afterHeading.join('\n')) || getPlainText(beforeHeading));

  if (!text) return page.meta.title;
  if (text.length <= MAX_DESCRIPTION_LENGTH) return text;

  const cut = text.slice(0, MAX_DESCRIPTION_LENGTH);

  // No punctuation or dash is left before the mark of the cut.
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s.,;:!?—–-]+$/, '') + '…';
}

/**
 * Metadata for a markdown `page` item (the About page too). The `<title>` is
 * `{Title} – {Book} | {Site}`, without the site name when it is too long with
 * it, as on a song page; the shared title (`og:title`) is `{Title} – {Book}`.
 */
export function getPageMeta(
  page: TPage,
  { bookId, slug }: TMetaCtx
): Partial<Metadata> {
  const title = getBookPageTitle(getBookDescriptionById(bookId), page.meta.title);
  const description = getPageDescription(page);
  const path = getSongPath(bookId, slug);

  return {
    ...getCommonMeta(),
    alternates: {
      canonical: path
    },
    description,
    openGraph: getOG(bookId, description, title, path, 'article'),
    robots: getBookRobots(bookId),
    title: fitPageTitle(title),
    twitter: getTwitter(bookId, description, title)
  } as Metadata;
}
