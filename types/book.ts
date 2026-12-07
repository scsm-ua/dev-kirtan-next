/** Merged at build time from the package's songbook.json, source/songbooks.json and the song count. */
export type TBookDescription = {
  audio?: { filter?: { by_title?: Array<string> } };
  /** Id of the book whose song pages are the canonical ones for the same songs of this book. */
  canonical_to?: string;
  hidden?: boolean;
  is_legacy?: boolean | { show_micro_thumbnail_on_main?: boolean };
  language?: string;
  /** Language and territory of the book: `en-GB`. A setting of `source/songbooks.json`; gives `og:locale`. */
  locale?: string;
  /** The book has no author pages and is left out of `source/authors.json`. */
  no_authors_page?: boolean;
  render?: Record<string, boolean | number>;
  shortcuts?: Array<TShortcut>;
  slug: string;
  songsCount: number;
  sort_order?: number;
  subtitle: string;
  title: string;
  title_full_short?: string;
};

/**
 * Settings only the build reads (`lib/`, `scripts/`): the audio filter, the
 * canonical book, the locale of `og:locale`, the render settings of other
 * outputs of a songbook package. They are not in page data.
 */
export const BUILD_ONLY_BOOK_KEYS = ['audio', 'canonical_to', 'locale', 'render'] as const;

/** A book as page data has it: without the settings only the build reads. */
export type TPageBook = Omit<TBookDescription, (typeof BUILD_ONLY_BOOK_KEYS)[number]>;

/**/
export type TPageBooksMap = Record<string, TPageBook>;

/**
 * What a page reads of a book. Page data is downloaded by every reader, so a
 * route puts in only these settings (`pickBook` in `lib/books.ts`); the
 * songbook lists (`booksMap`) keep a whole `TPageBook`.
 */
export const BOOK_KEYS = {
  /** Audio pages: the header and the name of the book in the JSON-LD. */
  AUDIO: ['slug', 'subtitle', 'title', 'title_full_short'],
  /** The header of a page (`BookDescription`). */
  HEAD: ['slug', 'subtitle', 'title'],
  /** Contents and a-z: the header, the shortcuts and the link to the authors. */
  INDEX: ['no_authors_page', 'shortcuts', 'slug', 'subtitle', 'title'],
  /** A song or a markdown page: the name of the book. */
  ITEM: ['title'],
  /** A book in the list of the books that have a song ("other translations"). */
  VARIANT: ['hidden', 'is_legacy', 'slug', 'subtitle', 'title']
} as const satisfies Record<string, ReadonlyArray<keyof TBookDescription>>;

/**/
export type TBookOf<K extends keyof typeof BOOK_KEYS> = Pick<TBookDescription, (typeof BOOK_KEYS)[K][number]>;

/** Extra index-page link to a content item. */
export type TShortcut = {
  icon: 'clock';
  slug: string;
  title: string;
};

/**/
export type TBooksMap = Record<string, TBookDescription>;

/**/
export type TBookContext = {
  bookId: string;
  booksMap: TBooksMap;
};

/**/
export type BookListPageProps = {
  params: Promise<{ bookId: string }>;
};

/**/
export type SingerPageProps = {
  params: Promise<{
    bookId: string;
    singerId: string;
  }>;
};

/**/
export type AuthorPageProps = {
  params: Promise<{
    authorId: string;
    bookId: string;
  }>;
};

/**/
export type ContentPageProps = {
  params: Promise<{
    bookId: string;
    slug: string;
  }>;
};
