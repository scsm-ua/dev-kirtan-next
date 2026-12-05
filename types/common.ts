/**/
export type TPill = {
  // page: string;
  // path: string;
  title: string;
  // type?: string;
};

/**/
export type TContentGroup = {
  authorId?: string;  // Only on the authors page: the author of the group has a page of their own.
  items: Array<TContentItem>;
  name?: string;
};

/**
 * An author of a book: one person with their songs. A book spells an author
 * in one way. See `lib/authors.ts`.
 */
export type TAuthor = {
  id: string;   // Slug of `source/authors.json`: the same in every book.
  items: Array<TContentItem>;
  name: string; // As the book writes it.
};

/**
 * Kind of a content item. `song` renders verses; `page` renders markdown.
 */
export type TItemType = 'song' | 'page';

/**
 * Named ids for `TItemType`. Prefer these over raw string literals.
 */
export const ITEM_TYPE = {
  SONG: 'song',
  PAGE: 'page'
} as const satisfies Record<string, TItemType>;

/**/
export type TContentItem = {
  aliasName: string;    // The first line of the first verse.
  altAliasNames?: string[]; // Additional first lines used for the index page.
  // author?: string;      // not used at the moment
  id: string;           // Slug of the song.
  page: string;
  pages: Array<string>; // Contains more than one item if page has duplicates.
  title: string;        // Human-readable title.
  type: TItemType;      // Item kind, derived from its source folder.
  has: {
    audio: boolean;
    translation: boolean;
  }
};
/**
 * What the user wants to see in the song body:
 *   'all'         – verses + translation
 *   'verse'       – original verses only
 *   'translation' – translation only
 */
export type TViewMode = 'all' | 'verse' | 'translation';

/**
 * Named ids for `TViewMode`. Prefer these constants over raw string
 * literals so the meaning is self-evident at call sites.
 */
export const VIEW_MODE = {
  ALL: 'all',
  VERSE: 'verse',
  TRANSLATION: 'translation'
} as const satisfies Record<string, TViewMode>;

/** View mode of a reader who chose none. */
export const DEFAULT_VIEW_MODE: TViewMode = VIEW_MODE.ALL;

/**
 * View mode the static HTML of a song is rendered with. It decides which text
 * search engines get: keep it at a mode that shows both the verses and the
 * translation. It need not be the reader's default: a reader whose mode
 * (saved, or `DEFAULT_VIEW_MODE`) differs gets that mode when the app starts,
 * see `useSongModes`.
 */
export const PRERENDER_VIEW_MODE: TViewMode = VIEW_MODE.ALL;

/**
 * Word-by-word presentation:
 *   'hide'      – no per-word translation
 *   'inline'    – inline column pairs ("learn" view)
 *   'classical' – separate block under the translation
 */
export type TWbwMode = 'hide' | 'inline' | 'classical';

/**
 * Named ids for `TWbwMode`.
 */
export const WBW_MODE = {
  HIDE: 'hide',
  INLINE: 'inline',
  CLASSICAL: 'classical'
} as const satisfies Record<string, TWbwMode>;

/** Word-by-word mode of a reader who chose none. */
export const DEFAULT_WBW_MODE: TWbwMode = WBW_MODE.HIDE;

/** Word-by-word mode the static HTML of a song is rendered with; see `PRERENDER_VIEW_MODE`. */
export const PRERENDER_WBW_MODE: TWbwMode = WBW_MODE.HIDE;

/**/
declare global {
  interface Window {
    SC: {
      Widget: any;
    };
  }
}
