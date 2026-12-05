import { describe, expect, it } from 'vitest';

import { SITE } from '@/other/constants';
import { getPageMeta } from '@/other/metadata/helpers/getPageMeta';
import { translate } from '@/other/i18n';
import { getAbsoluteUrl } from '@/other/paths';
import { getBookIds, getBooksMap } from '@/tests/helpers/books';

const DESCRIPTION_KEY = 'CONTENTS_PAGE.HEAD.DESCRIPTION';

describe.each(getBookIds())('getPageMeta for %s', (bookId) => {
  const book = getBooksMap()[bookId];

  it('titles a page with the book name and the site name', () => {
    const meta = getPageMeta({ bookId, descriptionKey: DESCRIPTION_KEY });

    expect(meta.title).toBe(`${book.title_full_short || book.title} | ${SITE.NAME}`);
  });

  it('prefers the given title', () => {
    const meta = getPageMeta({ bookId, descriptionKey: DESCRIPTION_KEY, title: 'Own Title' });

    expect(meta.title).toBe(`Own Title | ${SITE.NAME}`);
  });

  it('names the page before the book when the page has a name', () => {
    const meta = getPageMeta({ bookId, descriptionKey: DESCRIPTION_KEY, pageName: 'Page Name' });

    expect(meta.title).toBe(`Page Name – ${book.title_full_short || book.title} | ${SITE.NAME}`);
    expect(meta.openGraph.title).toBe(meta.title);
    expect(meta.twitter.title).toBe(meta.title);
  });

  it('takes the description from the translations of the book language, with the book and its song count', () => {
    const meta = getPageMeta({ bookId, descriptionKey: DESCRIPTION_KEY });

    expect(meta.description).toBe(
      translate(bookId, DESCRIPTION_KEY)
        .replace('{book}', book.title_full_short || book.title)
        .replace('{count}', String(book.songsCount))
    );
    expect(meta.description).not.toMatch(/[{}]/);
    expect(meta.openGraph.description).toBe(meta.description);
  });

  it('has no list of authors: only a song page names an author', () => {
    expect(getPageMeta({ bookId, descriptionKey: DESCRIPTION_KEY }).authors).toBeUndefined();
  });

  it('uses the book root, or the given root page, as the canonical and the shared URL', () => {
    const root = getPageMeta({ bookId, descriptionKey: DESCRIPTION_KEY });
    const contents = getPageMeta({ bookId, descriptionKey: DESCRIPTION_KEY, page: 'contents' });

    expect(root.alternates.canonical).toBe(`/${bookId}/`);
    expect(root.openGraph.url).toBe(getAbsoluteUrl(`/${bookId}/`));
    expect(contents.alternates.canonical).toBe(`/${bookId}/contents/`);
    expect(contents.openGraph.url).toBe(getAbsoluteUrl(`/${bookId}/contents/`));
  });

  it('keeps a navigation page out of the index, without language alternates', () => {
    const meta = getPageMeta({ bookId, descriptionKey: DESCRIPTION_KEY, noindex: true, page: 'other' });

    expect(meta.alternates).toEqual({ canonical: `/${bookId}/other/` });
    expect(meta.robots).toMatchObject({ index: false, googleBot: { index: false } });
  });
});
