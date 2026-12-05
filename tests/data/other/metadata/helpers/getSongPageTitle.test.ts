import { describe, expect, it } from 'vitest';

import {
  capitalize,
  getSongAuthor,
  getCapitalizedFirstLine,
  getSongCapitalizedFirstLine,
  getSongPageTitle,
  getSongTitleTag
} from '@/other/metadata/helpers/getSongPageTitle';

import type { TSong } from '@/types/song';

const song = (fields: object = {}) =>
  ({ meta: { first_line: 'first line of the song' }, title: ['Song', 'Title'], ...fields }) as unknown as TSong;

describe('capitalize', () => {
  it.each([
    ['akrodha paramānanda', 'Akrodha paramānanda'],
    ['(jaya) rādhā-mādhava', '(Jaya) rādhā-mādhava'],
    ['‘гаура̄н̇га’ болите', '‘Гаура̄н̇га’ болите'],
    ['Already', 'Already'],
    ['', '']
  ])('puts the first letter of "%s" in upper case', (text, expected) => {
    expect(capitalize(text)).toBe(expected);
  });
});

describe('getSongCapitalizedFirstLine', () => {
  it('starts the first line with a capital letter', () => {
    expect(getSongCapitalizedFirstLine(song())).toBe('First line of the song');
  });

  it('drops the comma or hyphen a verse line ends with, but not an exclamation mark', () => {
    expect(getSongCapitalizedFirstLine(song({ meta: { first_line: 'nārada muni, bājāya vīṇā,' } }))).toBe('Nārada muni, bājāya vīṇā');
    expect(getSongCapitalizedFirstLine(song({ meta: { first_line: 'līḍha-loka-' } }))).toBe('Līḍha-loka');
    expect(getSongCapitalizedFirstLine(song({ meta: { first_line: 'guroḥ!' } }))).toBe('Guroḥ!');
  });

  it('is the title for a song without a first line', () => {
    expect(getSongCapitalizedFirstLine(song({ meta: {} }))).toBe('Song Title');
  });
});

describe('getCapitalizedFirstLine', () => {
  it('makes a name of a verse line: a capital letter, no comma or hyphen at the end', () => {
    expect(getCapitalizedFirstLine('jaya rādhā-mādhava,')).toBe('Jaya rādhā-mādhava');
    expect(getCapitalizedFirstLine('līḍha-loka-')).toBe('Līḍha-loka');
    expect(getCapitalizedFirstLine('Guroḥ!')).toBe('Guroḥ!');
  });
});

describe('getSongAuthor', () => {
  it('prefers meta.author to the author line, which is a display text', () => {
    const withBoth = song({ author: ['by Author'], meta: { author: 'Author' } });

    expect(getSongAuthor(withBoth)).toBe('Author');
  });

  it('falls back to the first author line', () => {
    expect(getSongAuthor(song({ author: ['Author', 'edited by Editor'] }))).toBe('Author');
  });

  it('names nobody for a song marked as having no author, or without author data', () => {
    expect(getSongAuthor(song({ author: ['unknown composer'], meta: { 'no-author': 1 } }))).toBe('');
    expect(getSongAuthor(song({ author: [] }))).toBe('');
    expect(getSongAuthor(song())).toBe('');
  });
});

describe('getSongTitleTag', () => {
  it('is the first line and the site name: no title, author or subtitle', () => {
    const full = song({ author: ['by Author'], subtitle: ['Subtitle'] });

    expect(getSongTitleTag(full, 'Site')).toBe('First line of the song | Site');
  });

  it('leaves the site name out when the result is longer than 60 characters', () => {
    const line = (length: number) => song({ meta: { first_line: 'A'.repeat(length) } });

    // 53 + ' | Site' = 60.
    expect(getSongTitleTag(line(53), 'Site')).toBe(`${'A'.repeat(53)} | Site`);
    expect(getSongTitleTag(line(54), 'Site')).toBe('A'.repeat(54));
  });

  it('is the title for a song without a first line', () => {
    expect(getSongTitleTag(song({ meta: {} }), 'Site')).toBe('Song Title | Site');
  });
});

describe('getSongPageTitle', () => {
  it('joins the title lines', () => {
    expect(getSongPageTitle(song())).toBe('Song Title');
  });

  it('adds the name of the author, then the subtitle', () => {
    const full = song({ author: ['by Author'], meta: { author: 'Author' }, subtitle: ['Sub', '', 'title'] });

    expect(getSongPageTitle(full)).toBe('Song Title. Author. Sub title');
  });

  it('skips empty author and subtitle lists', () => {
    expect(getSongPageTitle(song({ author: [], subtitle: [] }))).toBe('Song Title');
  });
});
