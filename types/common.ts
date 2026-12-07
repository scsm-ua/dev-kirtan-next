/**/
export type TPill = {
  // page: string;
  // path: string;
  title: string;
  // type?: string;
};

/**/
export type TContentGroup = {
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

/** The first recording of a song: what the play button of a list row starts. */
export type TItemAudio = {
  singer: string;  // Singer name in the language of the book.
  url: string;
};

/** What a row of a song list reads of an item (`LIST_ITEM_KEYS`). */
export const LIST_ITEM_KEYS = ['audio', 'has', 'id', 'page', 'pages', 'title'] as const;

/**
 * A row of the contents or of the a-z list in page data: only what the row
 * shows and links to. `title` is the name the list shows (the first line in
 * a-z). No first line / title pair, author or type: the lists do not read them.
 */
export type TListItem = Pick<TContentItem, (typeof LIST_ITEM_KEYS)[number]>;

/**/
export type TListGroup = {
  items: Array<TListItem>;
  name?: string;
};

/**/
export type TContentItem = {
  aliasName: string;    // The first line of the first verse.
  altAliasNames?: string[]; // Additional first lines used for the index page.
  // author?: string;      // not used at the moment
  id: string;           // Slug of the song.
  page: string;
  pages?: Array<string>; // Only for an item on several pages; else `page` is the only one (`getItemPages`).
  title: string;        // Human-readable title.
  type: TItemType;      // Item kind, derived from its source folder.
  audio?: TItemAudio;   // No key for an item without audio.
  has?: { translation: false };  // Only on an item without a translation; check `has?.translation === false`.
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
