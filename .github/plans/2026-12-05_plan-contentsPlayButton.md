## Plan: Play Button in Contents, A-Z and Author Rows

**Task (original description)**

- On the contents and a-z pages, replace the note sign (♪) near a song with a smaller "play" button, like the one in the `/audio` lists.
- The button has less contrast: only a gray contour. Its size fits the row height.
- It starts the first audio of the selected song.
- The dock player plays the playlist of the selected page (contents or a-z) and keeps it in memory, as in the other cases.
- Added later: the author page gets the button too; the playing button is filled.

**What is there today**

- `components/contents/ContentItem.tsx` renders the row as one `<a>`: title, then `♪` (`ContentItem__embed`) when `item.has.audio`, the paper page number, the chevron. Contents, a-z, the author page (`AuthorSongs`) and the "unknown author" group of the all-authors page (`AuthorsView`) use it.
- The page data of these pages (`TIndexData`, `TAuthorData`, `TAuthorsData`) has no audio URL, only the `has.audio` flag of each item. The URLs are in the song files (`resources.audio`), read by `getSongAudioMap` in `lib/audio.ts`.
- `PlayerManager` already keeps the playlist of the page where play was pressed (DOM order of its players, kept alive after navigation) and mirrors the playing track on other pages. A player on a new page type gets this for free. Nothing changes in the dock.
- Two things in the lists do not fit the player as it is:

| # | Fact | Why it matters |
|---|---|---|
| 1 | A song can stand in a list more than once: `en` contents has 135 audio rows for 127 songs, `en` a-z has 167 (the extra first lines). One URL is also shared by two songs in `en`. | The key of a player is `` `${originPath}|${url}` ``. Two widgets with one key on one page both get the same kept-alive controller from `acquire` when the page comes back. |
| 2 | The row is one `<a>`. | A `<button>` inside `<a>` is not valid HTML, and a click on it would also follow the link. |

**Approach**

- **Data.** The loaders of contents, a-z, author and authors add the first recording of each song of the page to the page data. No change to the generated `source/books/` files and none to `TContentItem`.
- **View.** A new small player view, `PlayerButton`: `usePlayer` + `PlayToggle` in a new outline variant, no title, no seek line. `ContentItem` renders it where the note sign was, on every page that uses the row. The note sign is removed.
- **One player per recording per page.** The first row of a recording (in DOM order) owns the player and is the place of the song in the playlist. Every later row with the same URL is an *alias*: it has no controller, it shows the state of that player and toggles it. So a song is in the playlist once, and all its rows show that it plays.
- **Row markup.** "Stretched link": the `<a>` holds the title and its `::after` covers the whole row; the button is a sibling above it. The row keeps its look and stays clickable everywhere except on the button.

```
<li class="ContentItem">                       position: relative
  <a class="ContentItem__link"> title </a>     ::after { position: absolute; inset: 0 }
  <PlayerButton />                             position: relative; z-index: 1
  <span class="ContentItem__page"> 12 </span>
  <span class="ContentItem__icon" />           chevron
</li>
```

**Steps**

1. `types/pageData.ts`, `lib/audio.ts`, `lib/pageData/routes/contents.tsx`, `az.tsx`
   - Add `TIndexTrack = { singer: string; url: string }` and `tracks?: Record<string, TIndexTrack>` (key = song slug) to `TIndexData`. Left out when the book has no audio.
   - Add `getFirstTracks(bookId)` to `lib/audio.ts`, built on `getSongAudioMap`: the first item of `resources.audio` of every song with audio. Hidden songs are not in the map already.
   - Both loaders return `tracks: getFirstTracks(bookId)`. `hasAudio` stays.
   - `lib/pageData/routes/author.tsx`, `authors.tsx`: `TAuthorData` and `TAuthorsData` get the same optional `tracks`, with only the songs of the page: `getFirstTracks(bookId, ids)` takes the slugs of `author.items` / of the `unknown` group. No `tracks` when none of them has audio.
   - Size: about 15 KB more per page for a book like `en` (127 songs), in the HTML, in `/data/<book>/contents.json` / `a-z.json`, and so twice in `bundle.json`. The author pages together add about as much again, because each song is on the page of its author.
2. `components/player/PlayToggle.tsx` + `.scss`: a `variant="outline"` prop → `PlayToggle--outline`.
   - Idle: transparent background, `1px` border and icon in `var(--gray)`; hover (only `(hover: hover) and (pointer: fine)`): `var(--accent-color)`.
   - Playing, loading, paused while active: filled, the look of the lists (`--accent-color` background, `--brown` icon, no border), so the playing row is easy to find. (Decided.)
   - Error and disabled keep their meaning in outline colors.
3. `components/player/PlayerButton.tsx` + `.scss` (new, client)
   - Props: `source`, `title`, `subtitle`, `trackInfo`, `disabled`, `alias`, `className`.
   - Owner: `usePlayer(source, title, ref, subtitle, trackInfo, true, true)` (auto-advance and loop, as in the `/audio` playlist); renders `<span ref>` with `<PlayToggle variant="outline">`. The click calls `controller.toggle()`.
   - Alias: a second hook in `other/player/usePlayer.ts`, `usePlayerAlias(url)`: reads `PagePathContext`, subscribes to the manager, returns the player to show = the active one when its `source.url` is this URL, else the registered player of this page with the key `` `${originPath}|${url}` ``. Snapshot and `isActive` come from it; the click toggles it. It never creates or registers a controller.
   - Size 24px in the 28px line of the row, so the row height does not change; icon 11–12px. A `::before` with `inset: -8px` makes the tap area 40px.
4. `other/player/PlayerManager.ts`: add `find(key)`: the registered controller with this key, or `null`. `register` notifies the listeners also when nothing plays (today `queueEmit` returns early without `active`), so an alias finds its player after the mount. No change to the queue rules.
5. `components/contents/ContentItem.tsx` + `.scss`
   - New optional props `track?: TIndexTrack` and `isAlias?: boolean`.
   - New markup as above. The `♪` is removed; `ContentItem__embed` becomes the class of the button place. A row with `has.audio` and no `track` shows nothing there.
   - With `track`: `<PlayerButton source={{ url: track.url }} title={item.title} subtitle={track.singer} trackInfo={{ bookId, pageType: 'playlist', singer: track.singer, title: item.title }} alias={isAlias} disabled={!isOnline} />`. The dock then shows `title · singer`, as on the "All recordings" page.
   - The button stands where the note sign was (after the title, before the page number), with the margins of `ContentItem__embed`.
   - Offline: the button is disabled, as in `AudioList` on the song page (`useIsOnline`).
   - The page number is now under the overlay of the link, so its tooltip ("page in the paper songbook") is no longer shown. Raising it above the overlay would bring the tooltip back, but a click on the number would then not open the song. The plan keeps the whole row clickable and loses the tooltip.
6. `components/contents/ContentGroup.tsx`, `Contents.tsx`, `components/a-z/AZ.tsx`, `components/app/views/ContentsView.tsx`, `AZView.tsx`
   - Views pass `page.data.tracks` down.
   - `Contents` / `AZ` walk the groups once, in render order, and mark a row as alias when its `track.url` was already seen (a `Set` of URLs; by URL, not by song id, so the two `en` songs with one recording are covered). `ContentGroup` passes `track` and `isAlias` to `ContentItem`.
   - `Contents` computes this after its `(hidden)` filter.
7. Author page: `components/app/views/AuthorView.tsx`, `components/authors/AuthorSongs.tsx`
   - `AuthorSongs` takes `tracks` and passes `track` to each `ContentItem`. A song is on the page once (rows are keyed by `item.id`), so the only alias is a second song with the same recording; mark it by URL, in the order by first line, so the owner does not change with the sort.
   - The row shows the first line or the title, depending on the sort. The player title follows it (`usePlayer` → `setTitle`), so the dock shows what the row shows.
   - The page has a sort, like the `/audio` playlist, and gets the same two rules:
     - After a sort change `AuthorView` reports `playerManager.setPageView(path, { byTitle })` and calls `playerManager.refresh()` in an effect: the playlist of this page follows the new order; on any other page only the dock is updated.
     - On mount the view starts from `playerManager.getPlaylistView(path)` when there is one, so the page of the playing playlist comes back in the order the playlist has (dock title, Back). A restored sort does not animate (`picked` stays `false`).
8. All-authors page: `components/app/views/AuthorsView.tsx` passes `tracks` to the `ContentGroup` of the `unknown` group. Its playlist is the songs without an author. The group is inside the `UnknownAuthors` collapse; check when coding that a hidden row cannot be the scroll target of the dock title (open the collapse first if needed).
9. Docs
   - `player-widget.instructions.md`: `PlayerButton`, the outline `PlayToggle`, `usePlayerAlias`, `PlayerManager.find`, the rule "one player per URL per page".
   - `audio-pages.instructions.md`: `getFirstTracks`, `tracks` in the page data, the play button in contents, a-z and the author pages.
   - The instructions file that covers `components/authors/**` (if there is one): the button, the sort and the playlist.
   - `app-architecture.instructions.md`: only if it lists the fields of `TIndexData`.
   - `todo.md`: remove "contents - note icon -> play button".

**Behavior after the change**

| Action | Result |
|---|---|
| Click the button of a row on contents | The first recording of that song plays. Playlist = the songs with audio of the contents page, each once, in page order; it loops. The dock shows `song title · singer`. |
| The same on a-z | Playlist = the a-z page: songs by first line; a song with several first lines is at its first row. |
| A song with more than one row on the page | All its rows show the playing state; each of them pauses and resumes it. |
| Click on the row outside the button | Opens the song, as today. Playback goes on. |
| Navigate anywhere, use dock prev / next | The playlist stays (existing rule). |
| Open the song that plays, or the other list | The row or widget with this recording mirrors it (existing rule). |
| Dock title click | Returns to the contents or a-z page and scrolls to the row. |
| Play a different track on another page | That page becomes the playlist (existing rule). |
| Offline | Buttons are disabled. |
| Click the button of a row on an author page | Playlist = the songs with audio of this author, in the order shown (first line or title). |
| Change the sort on that author page | The playlist follows the new order. On return (dock title, Back) the page has the sort of the playlist. |
| All-authors page, songs without an author | The rows have the button; playlist = these songs. |
| Playing button | Filled, as in the `/audio` lists. Idle buttons are a gray contour. |

**Tests**

- `tests/data/lib/audio.test.ts`: `getFirstTracks` — one entry per song with audio, it is the first item of `resources.audio`, no hidden songs.
- `tests/data/lib/pageData/`: contents and a-z data have `tracks` for a book with audio and none for a book without; author data has `tracks` only for the songs of the author.
- `tests/client/other/player/PlayerManager.test.ts`: `find`; `register` notifies without an active player.
- `tests/client/other/player/usePlayer.test.ts`: `usePlayerAlias` shows and toggles the player of its page; follows the active player of another page with the same URL; registers nothing.
- `tests/ui/components/player/PlayToggle.test.tsx`: the outline class.
- `tests/ui/components/player/PlayerButton.test.tsx` (new): owner plays on click; the click does not reach the row; alias toggles the owner; disabled.
- `tests/ui/components/contents/Contents.test.tsx`, `tests/ui/components/a-z/AZ.test.tsx`: a row with a track has a button and no `♪`; the button is not inside the `<a>`; the second row of a song is an alias; the queue after a click has each URL once, in page order; the back return (`acquire`) gives each owner its own controller.
- `tests/ui/components/authors/AuthorSongs.test.tsx`: rows have the button and no `♪`. New `tests/ui/components/app/views/AuthorView.test.tsx` (or where the view tests live): a sort change reorders the queue; a remount as the playlist origin restores the title sort; another author page starts by first line.
- `tests/e2e/player.spec.ts`: on contents, play a row → dock "next" plays the next song of the contents → open a song → "next" still follows the contents → dock title returns to contents with the row in view. One run on a-z with a song that has two rows. One on an author page: play in title sort → navigate away → dock title returns in title sort.
- Run `pnpm run type-check`, `pnpm run lint`, `pnpm test`. The change touches the player and page data, so a `pnpm run test:build` and `pnpm run test:e2e` run is advisable after it.

**Decisions**

- The recording is the first one of the song (`resources.audio[0]`); there is no choice of singer in the row.
- A song is in the playlist once, at its first row on the page. Rows are not repeated in the playlist even when the page repeats them.
- The playlist loops and advances, like the `/audio` playlist.
- No seek line in the row: the dock shows the position.
- The author page and the "unknown author" group get the button too, so the note sign is gone from every list. (Decided by the user for the author page; the unknown group follows from sharing the row.)
- The playing button is filled, as in the lists. (Decided by the user.)
- The data comes from the loader, not from the generated book files: the generated format and `TContentItem` stay as they are.
- Analytics: `pageType` stays `'playlist'`. A separate value for contents / a-z needs a GA dimension change; not part of this plan.
