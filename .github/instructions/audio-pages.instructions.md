---
description: "Use when modifying the /[bookId]/audio pages: the singers index and per-singer playlist at /[bookId]/audio/[singerId], the lib/audio.ts data builders (getSingers, getSingerTracks, param lists), TSinger/TAudioTrack, components/audio (AudioPage, SingerList, Playlist, PlaylistLink), audio page metadata/JSON-LD/sitemap, the links to the audio page from contents and a-z, or the play buttons in the rows of contents, a-z and the author pages."
applyTo: ["app/[[]bookId]/audio/**", "components/audio/**", "components/contents/**", "lib/audio.ts", "types/audio.ts", "other/metadata/getAudioPageMeta.ts", "other/metadata/LdJsonAudio.tsx"]
---

# /audio Pages

Two statically generated routes share one view (`components/app/views/AudioView.tsx` → `AudioPage`):

| Route | File | Data | Content |
|---|---|---|---|
| `/[bookId]/audio/` | `app/[bookId]/audio/page.tsx` | `/data/<bookId>/audio/index.json` (kind `audio`) | `SingerList` + playlist of all recordings ("All recordings" selected) |
| `/[bookId]/audio/[singerId]/` | `app/[bookId]/audio/[singerId]/page.tsx` | `/data/<bookId>/audio/<singerId>.json` (kind `audio-singer`) | `SingerList` + playlist of that singer's recordings |

Both page files are `definePage` stubs with `dynamicParams = false`. Their route objects are `lib/pageData/routes/audio.tsx` and `audioSinger.tsx`: `list` gives the audio page only to books with audio and one page per singer, `load` builds the page data (an unknown singer -> `null` -> `notFound()`), `jsonLd` renders `LdJsonAudio`. The JSON is emitted by `app/data/[bookId]/audio/[file]/route.ts` (`defineDataHandler('audio')`); see `app-routes.instructions.md`.

## Data (`lib/audio.ts`)

- Source of truth is each song JSON's `resources.audio` (`TAudio`: `title` = singer name, `personSlug`, `embed_url`), discovered from contents items with `audio` (their first recording), type `song`, and no `(hidden)` in the title.
- `getSongAudioMap(bookId)` reads song files; memoized **only in production** (dev re-reads so source edits show without restart).
- `forEachRecording` visits each song once, in contents order, and is the single iteration primitive. Build new aggregates on it.
- `getSingers`: first-appearance order, then `sortSingers` (Dev-Goswami Maharajs first). `count` = recordings in the book.
- `getSingerTracks`: flat `TAudioTrack[]` (`item`, `label` = `aliasName || title`, `order` = position in contents, `url`) sorted with `compareFirstLines`.
- `hasBookAudio` drives every "audio exists" check: page metadata (`hasPage`), sitemap, the `audio` loader, and `hasAudio` in the contents / a-z page data, which `Contents.tsx` / `AZ.tsx` receive as a prop for the audio link. Reuse it in loaders; components get the boolean, they don't call it.

## Components (`components/audio`)

- `AudioPage`: page title (`AUDIO_PAGE.LINK_FULL_TITLE`), `SingerList`, and a `<section id="audio-playlist">` with a heading and the `Playlist`. A page has one `<h1>`: on the index it is the page title, and the heading of the playlist ("All recordings") is an `<h2>`; on a singer page it is the name of the singer above the playlist, shown as a title (`AudioPage__singer--name`: bold, not upper case, without the line of a group name), and the page title is a `<p>` that keeps its look (`AudioPage__title` sets its own weight). So no two audio pages of a book share an `<h1>`. Rendered inside the client app from page data (`TAudioData` / `TAudioSingerData`): no `lib/*` calls.
- `SingerList`: `<nav>` of plain `<a>` links to `getAudioSingerPath` (intercepted by the app router, so switching singers loads only JSON and doesn't stop playback); selected one has `aria-current="page"`. With more than 6 singers only a window of 6 around the selected one is shown (rest get `SingerList__item--extra`); the client `SingerListCollapse` renders a "Show all <count>" button (`AUDIO_PAGE.SHOW_ALL`) that reveals them.
- `Playlist` (client, renders every track): `<PlayerWidget>` (title = track label, `subtitle` = singer name, default `autoAdvance` = **true**, so tracks play on; `loop`, so after the last track the first one starts) + `PlaylistLink` to the song via `getSongPathWithPage(bookId, item)`, showing the paper page number when present. It does not mount a dock; the single `PlayerDock` lives in `AppRoot`.
- `PlaylistSort` (segmented control inside `Playlist`, native radios): `TAudioSort` `firstLine` (default: first lines, server order), `title` (`item.title`, re-sorted by `order`) or `shuffle` (random order, reshuffled on each load/switch to it; titles shown as first lines). Choice lives in `sessionStorage` via `getAudioSort`/`setAudioSort` and is read with `useSyncExternalStore` (static HTML is always first-line). Rows are keyed by `order` so players survive the reorder, and have `content-visibility: auto`, so on long lists (400+ rows) the rows off screen skip style and layout after a switch. Two rules go with it in `Playlist.scss`: `contain-intrinsic-block-size: auto 40px` is the content height of a skipped row (40px + 16px padding = the 56px of a row; a wrong value changes the page height and moves the scroll position on Back), and the row has 4px side padding with a `-4px` margin, because `content-visibility` clips what a row paints outside its box (focus outlines, the loading ring of the play button); after a switch `Playlist` reports `{ sort, order }` with `playerManager.setPageView` and calls `playerManager.refresh()`. On the page the playing playlist was started on, this reorders the playlist (dock prev/next follow the new sort); on any other `/audio` page it only updates the dock and never touches the playing playlist. When that page is shown again (dock title, Back, a link) it starts from that view (`getPlaylistView`) instead of `sessionStorage`, so the sort and the exact shuffle match the queue. A restored sort is not written to `sessionStorage` and does not animate; only a click on the control does.
- No auto-scroll to the playlist on load.

## Play buttons in the song lists

The rows of contents, a-z, an author page and the page of the songs without an author (`ContentItem`) have a play button where the song has audio. It starts the **first** recording of the song (`resources.audio[0]`); the page is the playlist.

- Rows in page data: contents and a-z carry a `TListItem` per row (`toListGroups` in `lib/contents.ts`, keys `LIST_ITEM_KEYS` in `types/common.ts`: `audio`, `has`, `id`, `page`, `pages`, `title`). `title` is the name the list shows (the first line in a-z). The other name, the author and the type are left out: the rows do not read them, and a row has no tooltip. An author page keeps whole items, because its switch needs the first line and the title.
- Data: the item itself. `mapItem` in `scripts/transformContents.js` (post-fetch) writes the first recording of a song as `audio: { singer, url }` (`TItemAudio`, `types/common.ts`) into the items of `contents.json`, `index.json` and `authors.json`; an item without audio has no such key. It took the place of `has.audio`: check `item.audio`. There is no separate map in the page data, and the loaders do not read the song files for it. After a change of the recordings of a songbook run `pnpm run install:post-fetch`.
- `getRowTracks(lists)` (`components/contents/getRowTracks.ts`) gives every row its `TRowTrack` (`item.audio`; none for a `(hidden)` item) in render order and marks a later row of the same URL as `isAlias`. `Contents` (after its `(hidden)` filter) and `AZ` pass the result to `ContentGroup` (`rowTracks`); `AuthorView` builds a map by song for `AuthorSongs`, marked in the order of the page data, so the owner row does not change with the sort.
- `ContentItem` renders `<PlayerButton>` (see `player-widget.instructions.md`): dock title = the name the row shows, subtitle = the singer, `pageType: 'playlist'`, disabled offline (`useIsOnline`), `alias` for an alias row. The playlist advances and loops, as on the audio pages.
- Row markup: the `<a>` (`ContentItem__link`) holds only the title and its `::after` covers the whole row; the button, the page number and the chevron are its siblings, and the button lies above the cover (`z-index`). Never put the button inside the link. `AuthorList` uses the same classes and markup. The page number is under the cover, so its tooltip does not show.
- Author page: after a change of the sort `AuthorView` reports `{ byTitle }` with `playerManager.setPageView` and calls `refresh()`, and it starts from `getPlaylistView(path)`, so the page of the playing playlist comes back in the order the playlist has. The page of the songs without an author (`/authors/unknown/`) is the same view, so it has the same rules.

Player internals (widget, dock, manager) are covered by `player-widget.instructions.md`; don't duplicate them here.

## URLs and metadata

- Never hardcode paths: use `SONGBOOK_PAGE.AUDIO`, `getAudioSingerPath(bookId, singerId)`, `getAudioSingerPage(singerId)` from `other/paths.ts` (trailing-slash convention applies; see `paths.instructions.md`).
- Metadata: `other/metadata/getAudioPageMeta.ts` (`getAudioPageMeta`, `getAudioSingerPageMeta`). Index title is `LINK_FULL_TITLE – book`, description lists singers. Descriptions are also set on OG/Twitter.
- Singer page head:
  - Title (`getSingerTitle`): `AUDIO_PAGE.HEAD.SINGER_TITLE`, `{singer} – kirtan audio recordings`. A primary book adds ` – {book}` only when the whole title with the site name fits 60 characters. Any other edition (legacy, hidden) always adds its book, so its title differs from the one of the primary book. The site name is left out when the title is longer than 60 characters with it, as on a song page. The same title is in OG/Twitter.
  - Description (`getSingerDescription`): `AUDIO_PAGE.HEAD.SINGER_DESCRIPTION` with the name and the number of recordings, then the first lines of the songs in the order of the page (`listDescription`, 155 characters, a first line that does not fit is left out, each song once). The number stands in brackets, so no language needs number agreement.
- JSON-LD: `other/metadata/LdJsonAudio.tsx` – `CollectionPage` + `BreadcrumbList` + `ItemList`. Passed as `extras` from the route `page.tsx` (static HTML only).
  - Audio index (prop `singers`): the list names the singer pages (`CollectionPage` with the `@id`, URL and title of the page), in the order of the page. It has no recordings: every recording is in the list of its singer page and on its song page, and repeating all of them made the index about a quarter bigger (`ru`: 245 KB of 1.2 MB). Do not add them back.
  - Singer page (props `selected` + `tracks`): one `MusicRecording` per rendered track, `recordingOf` -> the song's `#composition` from `LdJsonSong`. A recording has the two names of its row: `name` is the song title, `alternateName` the first line when it differs. The `CollectionPage` has the name and the description of the head. Pass the same `tracks` the page data has.
- New user-visible strings go through `translate(bookId, 'AUDIO_PAGE.*' | 'SONG_PAGE.*')`; edit `source/translations.json` and the schema together (see `translations-schema.instructions.md`).
- New singer pages get into the sitemap through `list` of the `audio-singer` route object (driven by `getSingers`) and its `sitemap: true` flag.

## Styling

`AudioPage.scss`, `SingerList.scss`, `Playlist.scss` sit next to their components. The page wrapper reuses `Main__container` / `IndexPage__title` / `Main__content` like other index pages. Pages with a dock get bottom padding from `Layout.scss` (`has-player-dock`).
