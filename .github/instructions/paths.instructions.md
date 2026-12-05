---
description: "Use when adding or changing any internal link, URL, href, or navigation path: songbook root, root pages (contents, a-z, authors, search, export, analyze), song/page item links, the ?p= page query, canonical/OG/hreflang/JSON-LD URLs, or the sitemap. Covers the other/paths.ts module (SONGBOOK_PAGE, getSongbookPath, getSongbookPagePath, getSongPath, getSongPathWithPage, getAbsoluteUrl) and the trailing-slash convention."
applyTo: ["other/paths.ts"]
---

# URL Paths

All internal URLs are built by `other/paths.ts`. **Never hardcode** `` `/${bookId}/...` `` strings anywhere else — a grep for such templates must only hit `other/paths.ts`.

## The trailing-slash invariant

`next.config.ts` has `output: 'export'` + `trailingSlash: true`. Every path returned by this module **starts and ends with `/`** (e.g. `/bn/a-z/`). A query string goes *after* the trailing slash (`/bn/search/?p=12`), a hash too (`/bn/authors/#section-x`). Links without the trailing slash cause a redirect on static hosting and break canonical-URL matching.

## API

| Function | Returns | Use for |
|---|---|---|
| `getSongbookPath(bookId)` | `/bn/` | Songbook root (book list page): Header logo, Footer "Books", hotkeys `b`/`l` |
| `getSongbookPagePath(bookId, page)` | `/bn/a-z/` | Root pages; `page` is a `SONGBOOK_PAGE` constant, never a raw string |
| `getSongPath(bookId, slug)` | `/bn/sri-guru/` | Song or markdown-page item links, canonicals, hreflang alternates |
| `getSongPathWithPage(bookId, item, page?)` | `/bn/sri-guru/?p=12` | Song links from a `TContentItem` that may have page variations (contents list, search page-list, prev/next nav). Appends `?p=` **only** when the item has >1 pages and the target isn't the first (default) page |
| `getAuthorPath(bookId, authorId)` | `/bn/authors/srila-narottam-das-thakur/` | Page of one author. Only for an id the book has: `getAuthorId(bookId, name)` / `getBookAuthors(bookId)` in `lib/authors.ts`. A component takes the id from page data (`authorId` of a song or of an authors group), never from `lib/` |
| `getAbsoluteUrl(path)` | `https://origin/bn/a-z/` | Absolute URLs: sitemap, OpenGraph, JSON-LD. Joins `SITE.ORIGIN` without producing `//` |

`SONGBOOK_PAGE` is the single list of root-page URL segments (`analyze`, `audio`, `authors`, `a-z`, `contents`, `export`, `other`, `search`). `other` lists legacy books, uses the current book context, and is `noindex, follow` (no sitemap entry, no hreflang). Per-singer audio pages live at `audio/<singerId>` (`TAudioSingerPage`), built with `getAudioSingerPage(singerId)` (sub-path for `getPageMeta`/`LdJson`) or `getAudioSingerPath(bookId, singerId)` (`/bn/audio/<singerId>/`); Author pages live at `authors/<authorId>` (`TAuthorPage`), built with `getAuthorPage(authorId)` or `getAuthorPath(bookId, authorId)` (`/bn/authors/<authorId>/`); `authorId` is a slug of `source/authors.json`, the same in every book. `TSongbookPage` is the union of all three, so `getSongbookPagePath`, `getPageMeta`, `getAlt` and `LdJson` accept any of them.

`ABOUT_PAGE_SLUG` (`'about'`) is the reserved item slug of a songbook's About page. Its path is `getSongPath(bookId, ABOUT_PAGE_SLUG)`; there is no separate builder. Which book's page the header button opens is decided in `lib/about.ts` (see "About page" in `pages.instructions.md`).

## Two different `?p=` params

Do not confuse them:

- **Search page** `/bn/search/?p=12` — prefills the page-number search box. Built manually at call sites: `getSongbookPagePath(bookId, SONGBOOK_PAGE.SEARCH) + \`?p=${page}\`` (Footer, PageNumber).
- **Song page** `/bn/{slug}/?p=12` — selects a page *variation of that song*. Built only by `getSongPathWithPage`. Never reuse it for search links (wrong route, takes a `TContentItem`).

## Consumers map

- **Components**: Header (logo; the About link gets a ready path from page data), Footer, AZ, Contents, ContentItem, BookCard, NotFound, SongHeader (the page of the author; no link without one), AuthorList / AuthorHeader / AuthorSort (author pages and the way back), PageNumber, SongbookList, AnalyzeTable.
- **Hotkeys**: `other/hooks/useGlobalHotkeys.ts` — all `navigate()` targets; song-page detection is `parsePath(pathname)?.kind === ROUTE_KIND.ITEM`, so it follows the URL table in `other/router/routes.ts`.
- **Router**: `other/router/routes.ts` maps these paths to routes and `/data/` JSON URLs (`parsePath`, `getRoutePath`, `getRouteDataUrl`). It's the only other place that knows the URL structure; keep it in sync (see `app-routes.instructions.md`).
- **Libs**: `lib/search.ts`, `lib/song.ts` (prev/next), `lib/about.ts` (About link), `lib/content/page/songRefs.ts` (export HTML).
- **SEO**: `app/sitemap.ts`, `other/metadata/helpers/getAlt.ts` (takes `page?: TSongbookPage`, builds canonical + language alternates; rules in "Canonical, hreflang and the sitemap" below), `getOG.ts` (takes a full relative path), `getPageMeta.ts` (`page?: TSongbookPage` option), `LdJson.tsx` (`page?: TSongbookPage` prop; omitted = book root), `LdJsonSong.tsx`, `LdJsonPage.tsx`, `lib/content/song/meta.ts`, `lib/content/page/meta.ts`.

## Adding a new root page

1. Add the segment to `SONGBOOK_PAGE` (this also updates hotkey song-page detection).
2. Build links/`navigate()` targets with `getSongbookPagePath`.
3. If indexed: set `sitemap: true` on its route object and pass `page: SONGBOOK_PAGE.X` to `getPageMeta` / `LdJson`; admin-only pages (export, analyze) stay out of both and get `noindex` robots. A navigation page like `other` passes `noindex: true` to `getPageMeta` and has no `sitemap` flag.
4. Declare the route for the app (page data, router, view) or mark it full-load (`NON_APP_PAGES`): full recipes in `app-routes.instructions.md`.

## Canonical, hreflang and the sitemap

One URL per song per language. The rules live in `lib/books.ts`; metadata, JSON-LD and the sitemap only call it.

Terms (settings of `source/songbooks.json`):

- **Primary book** of a locale: its first book in site order that is neither `is_legacy` nor `hidden` (`getPrimaryBookId(locale)`, `isPrimaryBook`).
- **Legacy edition**: `is_legacy` (`isLegacyBook`). **Hidden book**: `hidden` (`isHiddenBook`).
- **`canonical_to: '<bookId>'`**: this book is an older print of the named one. The named book must exist, be visible and have no `canonical_to` itself.

| What | Rule | Code |
|---|---|---|
| Canonical of a song | The page with the same slug in the `canonical_to` book when that book has the song; otherwise the page itself. `og:url` and the JSON-LD URLs (page, composition, breadcrumb) follow it. The client head (`page.head.canonical`) too | `getCanonicalBookId(bookId, slug)` → `lib/content/song/meta.ts`, `LdJsonSong.tsx` |
| Canonical of every other page | The page itself | `getAlt`, `lib/content/page/meta.ts` |
| hreflang of a song | One entry per locale: the primary book when it has the song, else the first other visible book of the locale whose page is its own canonical. Only a page that is the entry of its own locale carries the links, so each link is returned. JSON-LD `workTranslation` lists the same books | `getSongBooksByLocale(slug)` → `getLanguages` in `lib/content/song/meta.ts` |
| hreflang of index pages | Only on pages of primary books, only to primary books that have the page (`hasPage`; for an author page: the primary books that have that author). Legacy editions, hidden books, markdown pages and `/other/` have none | `getAlt` |
| `x-default` | The `en` entry of the same list (`withXDefault`); left out when there is none. Never the page itself by default | `getAlt.ts` |
| Robots | `noindex, follow` for every page of a hidden book, for `/other/` (`noindex` option of `getPageMeta`). A page with a canonical elsewhere stays `index` | `getBookRobots(bookId, noindex?)` |
| `robots.txt` | Disallows only `/*/search/`, `/data/`, `/shell/`. A hidden book is **not** disallowed: a crawler has to read its `noindex` | `app/robots.ts` |
| Sitemap | Only indexable pages that are their own canonical: no hidden book, no `/other/`, no search, no song with a canonical elsewhere, no `(hidden)` contents item. Entries have only a URL | `app/sitemap.ts` + the `sitemap` flag of each route object |

A new kind of page that is not its own canonical, or is `noindex`, must also stay out of the sitemap: give its route object a `sitemap` function instead of `true` (as `item.tsx` does). `tests/build/pages.test.ts` and `tests/build/sitemap.test.ts` check all of this on the built HTML.

## Gotchas

- `FooterItem` active-state matching strips the query string from `href` before comparing with the pathname from `useAppLocation()` — keep that if touching it.
- `SITE.ORIGIN` ends with `/`; never concatenate it with a path directly — use `getAbsoluteUrl`.
- `getSongPathWithPage` falls back to `item.page` when no explicit page is passed; first page in `item.pages` produces a clean URL with no query.
