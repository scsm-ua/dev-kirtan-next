import { describe, expect, it } from 'vitest';

import { getAlt, withXDefault } from '@/other/metadata/helpers/getAlt';
import { getBookLocale } from '@/other/helpers';
import { getBookIds, getBooksMap, getLocales, getPrimaryBookId } from '@/tests/helpers/books';

const BOOK_IDS = getBookIds();
const PRIMARY_BY_LOCALE = Object.fromEntries(
  getLocales().flatMap((locale) => {
    const primary = getPrimaryBookId(locale);
    return primary ? [[locale, primary]] : [];
  })
);
const PRIMARY_IDS = Object.values(PRIMARY_BY_LOCALE);
const OTHER_IDS = BOOK_IDS.filter((bookId) => !PRIMARY_IDS.includes(bookId));

describe.each(BOOK_IDS)('getAlt for %s', (bookId) => {
  it('makes the page its own canonical', () => {
    expect(getAlt(bookId).canonical).toBe(`/${bookId}/`);
    expect(getAlt(bookId, 'a-z').canonical).toBe(`/${bookId}/a-z/`);
  });
});

describe.each(PRIMARY_IDS)('getAlt for the primary book %s', (bookId) => {
  it('lists the primary book of every locale, itself for its own', () => {
    const { 'x-default': fallback, ...byLocale } = getAlt(bookId).languages as Record<string, string>;

    expect(byLocale).toEqual(
      Object.fromEntries(Object.entries(PRIMARY_BY_LOCALE).map(([locale, id]) => [locale, `/${id}/`]))
    );
    expect(byLocale[getBookLocale(bookId)]).toBe(`/${bookId}/`);
    expect(fallback).toBe(`/${PRIMARY_BY_LOCALE.en}/`);
  });

  it('never points to a legacy edition or a hidden book', () => {
    const targets = Object.values(getAlt(bookId, 'contents').languages as Record<string, string>);
    const unwanted = BOOK_IDS.filter((id) => getBooksMap()[id].is_legacy || getBooksMap()[id].hidden);

    expect(targets.filter((path) => unwanted.some((id) => path.startsWith(`/${id}/`)))).toEqual([]);
  });

  it('points to the same root page in every book', () => {
    const { languages } = getAlt(bookId, 'a-z');

    expect(Object.values(languages).every((path) => String(path).endsWith('/a-z/'))).toBe(true);
  });

  it('skips the books that do not have the page, and x-default with the default-language one', () => {
    const { languages } = getAlt(bookId, 'audio', (id) => id === bookId);

    expect(languages).toEqual({
      [getBookLocale(bookId)]: `/${bookId}/audio/`,
      ...(bookId === PRIMARY_BY_LOCALE.en && { 'x-default': `/${bookId}/audio/` })
    });
  });
});

describe('getAlt for legacy editions and hidden books', () => {
  it('covers real books', () => {
    expect(OTHER_IDS.length).toBeGreaterThan(0);
  });

  it.each(OTHER_IDS)('gives %s no language alternates', (bookId) => {
    expect(getAlt(bookId)).toEqual({ canonical: `/${bookId}/` });
    expect(getAlt(bookId, 'contents')).toEqual({ canonical: `/${bookId}/contents/` });
  });
});

describe('withXDefault', () => {
  it('adds the default-language version, or nothing without one', () => {
    expect(withXDefault({ en: '/en/x/', ru: '/ru/x/' })).toEqual({
      en: '/en/x/',
      ru: '/ru/x/',
      'x-default': '/en/x/'
    });
    expect(withXDefault({ ru: '/ru/x/' })).toEqual({ ru: '/ru/x/' });
  });
});
