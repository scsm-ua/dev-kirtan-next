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
