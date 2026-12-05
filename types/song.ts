import type { TResource } from '@/types/resources';

/**/
export type TWbwEntry = { key: string[]; trans: string };

/**/
export type TInlineWbwError = 'multi' | 'mismatch';

/**/
export type TInlineWbwEntry = {
  text: string;
  trans: string;
  sep: string;
  error?: TInlineWbwError;
};

/**/
export type TSong = {
  author: Array<string>;
  // Derived server-side in `getSongBySlug`, not present in source JSON:
  hasWbw: boolean;
  hasVersesText: boolean;
  hasVersesTranslations: boolean;
  fullInlineWbw: boolean;
  // True when a verse line is long enough to wrap on desktop; triggers the
  // "long verse" layout (no gutter, smaller font) above the mobile breakpoint.
  hasLongVerses: boolean;
  meta: {
    author?: string;
    // `1`: the song has no author; its author lines are a note, not a name.
    'no-author'?: 1;
    first_line: string;
    alt_first_lines?: string | string[];
    page?: string | string[];
    translation?: 'no';
    styles?: {
      verses?: {
        wide?: boolean;
        align?: 'left';
        inline?: {
          bold?: boolean;
        };
      };
    };
  };
  resources?: TResource;
  subtitle: Array<string>;
  title: [string, ...Array<string>];
  verses: Array<TVerse>;
  word_by_word: Array<string>;
};

/**/
export type TVerse = {
  // Pre-built per-word inline rows, populated server-side when the verse
  // qualifies for inline word-by-word mode. Absent otherwise.
  inline_word_by_word?: TInlineWbwEntry[][];
  // Derived server-side: true when every `word_by_word` entry maps to a
  // single source word found in the verse text (i.e. inline Learn mode is
  // meaningful for this verse). Absent on verses without `word_by_word`.
  isWbwInlineModeAvailable?: boolean;
  // Derived server-side: true when a verse line is long enough to wrap on
  // desktop; aligns this verse left without the gutter margin.
  isLong?: boolean;
  number?: string;
  subtitle?: Array<string>;
  text: Array<string>;
  translation: Array<string>;
  word_by_word: Array<string>;
};

/**/
export type TNavItem = {
  path: string;
  title: string;
};

/**/
export type TNavItems = {
  prev: TNavItem | void;
  next: TNavItem | void;
};

/**/
export type TNavItemsMap = { [page: string]: TNavItems };
