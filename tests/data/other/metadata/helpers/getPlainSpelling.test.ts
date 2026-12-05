import { describe, expect, it } from 'vitest';

import { getPlainSpelling } from '@/other/metadata/helpers/getPlainSpelling';

describe('getPlainSpelling', () => {
  it.each([
    ['paramānanda nityānanda rāya', 'paramananda nityananda raya'],
    ['Śrī Śikṣāṣṭakam', 'Sri Siksastakam'],
    ['gorāchā̐der', 'gorachader'],
    ['корун̣а', 'коруна'],
    ['ш́рӣла', 'шрила'],
    ['Šrīla Thākurs', 'Srila Thakurs']
  ])('removes the diacritics of "%s"', (text, expected) => {
    expect(getPlainSpelling(text)).toBe(expected);
  });

  it('keeps the Cyrillic letters that are not a letter with a mark, composed or not', () => {
    expect(getPlainSpelling('джайа ёлка її')).toBe('джайа ёлка її');
    expect(getPlainSpelling('джайа'.normalize('NFD'))).toBe('джайа');
  });

  it('leaves a plain text as it is', () => {
    expect(getPlainSpelling('Hare Krishna (1) — ’')).toBe('Hare Krishna (1) — ’');
  });
});
