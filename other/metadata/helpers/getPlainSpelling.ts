// Cyrillic letters of their own, not a letter with a mark: `й` is not `и`.
const OWN_LETTER = /[йЙёЁїЇўЎ]/;

/**
 * The spelling people type: without diacritics (`paramānanda` → `paramananda`,
 * `корун̣а` → `коруна`). Cyrillic letters that only look like a letter with a
 * mark (`й`, `ё`, `ї`) stay.
 */
export function getPlainSpelling(text: string): string {
  return Array.from(text.normalize('NFC'), (char) =>
    OWN_LETTER.test(char) ? char : char.normalize('NFD').replace(/\p{M}/gu, '')
  ).join('');
}
