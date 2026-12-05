import { afterAll, describe, expect, it, vi } from 'vitest';

import { getSingers, getSingerTracks } from '@/lib/audio';
import { SITE } from '@/other/constants';
import { getBookLocale } from '@/other/helpers';
import { getAudioPageMeta, getAudioSingerPageMeta } from '@/other/metadata/getAudioPageMeta';
import { translate } from '@/other/i18n';
import { getBookIds, getBooksMap, getPrimaryBookId } from '@/tests/helpers/books';

// As in `next build`: lib/ caches the audio of a book instead of re-reading every song.
vi.stubEnv('NODE_ENV', 'production');
afterAll(() => vi.unstubAllEnvs());

const MAX_LENGTH = 160;
const MAX_SINGER_LENGTH = 155;
const MAX_TITLE_LENGTH = 60;
const audioBookIds = getBookIds().filter((bookId) => getSingers(bookId).length > 0);

describe.each(audioBookIds)('audio page meta of %s', (bookId) => {
  const book = getBooksMap()[bookId];
  const singers = getSingers(bookId);
  const intro = translate(bookId, 'AUDIO_PAGE.SCHEMA.DESCRIPTION').replace(/\.$/, '');

  it('names the book in the title of the audio page', async () => {
    const meta = await getAudioPageMeta({ params: Promise.resolve({ bookId }) });

    expect(meta.title).toContain(book.title_full_short || book.title);
    expect(meta.alternates.canonical).toBe(`/${bookId}/audio/`);
  });

  it('lists singers in the description, as many whole names as fit', async () => {
    const { description, openGraph, twitter } = await getAudioPageMeta({ params: Promise.resolve({ bookId }) });
    const names = description.slice(intro.length).replace(/^: /, '').replace(/…$/, '').split(', ');

    expect(description.startsWith(`${intro}: `)).toBe(true);
    expect(description.length).toBeLessThanOrEqual(MAX_LENGTH);
    expect(names).toEqual(singers.slice(0, names.length).map((singer) => singer.name));
    expect(description.endsWith('…')).toBe(names.length < singers.length);
    expect(openGraph.description).toBe(description);
    expect(twitter.description).toBe(description);
  });

  it('names the singer and the audio in the title of a singer page', async () => {
    const isPrimary = getPrimaryBookId(getBookLocale(bookId)) === bookId;
    const bookName = book.title_full_short || book.title;

    for (const singer of singers) {
      const meta = await getAudioSingerPageMeta({ params: Promise.resolve({ bookId, singerId: singer.id }) });
      const title = meta.title as string;
      const start = translate(bookId, 'AUDIO_PAGE.HEAD.SINGER_TITLE').replace('{singer}', singer.name);

      expect(title.startsWith(start), `${singer.id}: ${title}`).toBe(true);
      expect(start, singer.id).toContain(singer.name);
      expect(title, singer.id).not.toMatch(/[{}]/);
      // An edition names its book, so the title is not the one of the primary book.
      if (!isPrimary) expect(title, singer.id).toContain(` – ${bookName}`);
      // The book of a primary book and the site name are there only when they fit.
      if (title !== start && isPrimary) expect(title.length, title).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
      if (!title.endsWith(` | ${SITE.NAME}`)) {
        expect(`${title} | ${SITE.NAME}`.length, title).toBeGreaterThan(MAX_TITLE_LENGTH);
      }
      expect(meta.openGraph.title, singer.id).toBe(title);
      expect(meta.twitter.title, singer.id).toBe(title);
      expect(meta.alternates.canonical, singer.id).toBe(`/${bookId}/audio/${singer.id}/`);
    }
  });

  it('gives every singer page a title of its own, also against the audio page', async () => {
    const titles = [
      (await getAudioPageMeta({ params: Promise.resolve({ bookId }) })).title,
      ...(await Promise.all(
        singers.map(async (singer) => (await getAudioSingerPageMeta({ params: Promise.resolve({ bookId, singerId: singer.id }) })).title)
      ))
    ];

    expect(new Set(titles).size).toBe(titles.length);
  });

  it('describes a singer page with the number of recordings and the first lines of its songs', async () => {
    for (const singer of singers) {
      const params = Promise.resolve({ bookId, singerId: singer.id });
      const { description, openGraph, twitter } = await getAudioSingerPageMeta({ params });
      const lead = translate(bookId, 'AUDIO_PAGE.HEAD.SINGER_DESCRIPTION')
        .replace('{singer}', singer.name)
        .replace('{count}', String(singer.count));
      const firstLines = getSingerTracks(bookId, singer.id).map((track) => track.label.toLowerCase());
      const [first] = firstLines;

      expect(description.startsWith(`${lead}: `), `${singer.id}: ${description}`).toBe(true);
      expect(description, singer.id).not.toMatch(/[{}]/);
      expect(description.length, description).toBeGreaterThanOrEqual(70);
      expect(description.length, description).toBeLessThanOrEqual(MAX_SINGER_LENGTH);
      // The songs come in the order of the page; one that does not fit is left out.
      if ((lead + ': ' + first).length < MAX_SINGER_LENGTH) expect(description.toLowerCase(), singer.id).toContain(first);
      // `…` says that not every song is named.
      expect(description.endsWith('…'), description).toBe(
        new Set(firstLines).size > description.slice(lead.length + 2).replace(/…$/, '').split(', ').length
      );
      expect(openGraph.description, singer.id).toBe(description);
      expect(twitter.description, singer.id).toBe(description);
    }
  });

  it('falls back to the book title for an unknown singer', async () => {
    const params = Promise.resolve({ bookId, singerId: 'no-such-singer' });
    const meta = await getAudioSingerPageMeta({ params });

    expect(meta.title).toContain(book.title_full_short || book.title);
  });
});
