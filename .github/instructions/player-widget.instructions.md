---
description: "Use when modifying the inline audio player: PlayerWidget, PlayerDock, PlayToggle, SeekBar, PlayerSyncToggle, PlayerController, PlayerManager singleton, usePlayer hook, source plugins (audio / soundcloud) and the plugin registry, TPlayer* types, the --player-dock-height / has-player-dock layout contract, or the /test/player/ playground."
applyTo: ["components/player/**", "other/player/**", "types/player.ts", "app/test/player/**"]
---

# Player Widget Architecture

Logic lives in `other/player/`, views in `components/player/`, types in `types/player.ts`. Playground: `app/test/player/`.

```
PlayerWidget (inline row) ──usePlayer──► PlayerController (one per widget, owns lazy adapter)
PlayerButton (button only) ─┘
                                              │ requestPlay / handleEnded
PlayerDock (fixed bar) ◄── snapshot ── PlayerManager (app-wide singleton, owns the queue)
                                              │ getPlugin(type)
                                         registry ► plugins/{audio,soundcloud}
```

The app navigates client-side (see `app-architecture.instructions.md`), so the manager, the shared `<audio>`/iframe and the single `PlayerDock` in `components/app/AppRoot.tsx` outlive page views. Playback continues across navigation.

## Layers

- **Plugin** (`TPlayerSourcePlugin`): `type`, `match(url)`, `createAdapter(url, events)`, optional `getAction(url)` (link/download button in the dock). Registered in `plugins/index.ts` via `registerPlugin`; `detectType` iterates in reverse so later registrations win; fallback type is `audio`.
- **Adapter** (`TPlayerAdapter`): `play/pause/seek/destroy`. **Must not touch the network until the first `play()`.** Reports through `TPlayerAdapterEvents` (`onStatus/onProgress/onEnded/onError`).
- **`PlayerController`**: UI-agnostic store (`subscribe`/`getSnapshot` for `useSyncExternalStore`). Created once per widget, bound to the initial `source` (re-key the widget to change it). `title` follows the widget prop via `setTitle` (silent). Options `{ autoAdvance, loop, key, originPath }`: `loop` = after the last player of the queue comes the first; `key` = `` `${originPath}|${url}` ``, `originPath` = path of the page the widget was rendered on.
- **`PlayerManager`** (`playerManager`): tracks mounted controllers, the single `active` one and an explicit `queue`.
  - The queue is taken **when the user starts a track** (`requestPlay` -> `takeQueue`): the **DOM order** of the page's widgets at that moment (`getPageOrder`). After that it changes only in two ways: the user starts another track, or `refresh()` is called **while the active widget is connected** (the page of the queue is shown), which takes the new DOM order. Call `refresh()` after reordering widgets or changing titles; on any other page it only updates the dock, so a sort change there cannot touch the queue. Resume, next, previous and auto-advance (`move`, flagged by `isQueueMove`) never take it again.
  - When its page is left, the active widget unmounts and the queue stays: `unregister` returns `true` and its controllers are kept alive without widgets, so prev/next/auto-advance keep working on any page.
  - `acquire(key, create)` hands a kept-alive controller back to a widget when its page is shown again (back navigation, dock title click).
  - **The playlist where play was pressed stays.** The queue is replaced only when the user starts another track or the dock is closed. Navigation, dock controls and a sort change on another page never touch it; a sort change on its own page reorders it.
  - Mirror: a widget on another page with the same `source.url` as the active controller does not take playback over. `getShown(controller)` returns the active controller for it (different `originPath`, same URL), so the widget shows that state and its button pauses/resumes the playing track. The active controller, its `originPath`, `autoAdvance` and the queue do not change. When the queue moves on, the mirror follows by URL. A mirror is only a view: pause/resume from it never starts a new playlist; playing a *different* track of that page does. After the dock is closed there is nothing to mirror, so the same track played there starts a new playlist.
  - `getActiveOnPage()`: the active controller while the shown page has it, as its own widget or as a mirror; otherwise `null`.
  - Playlist view: a page reports its opaque state (the `/audio` sort and order, `{ byTitle }` of an author page) with `setPageView(path, view)` whenever it changes. `takeQueue` copies it as the playlist view (report with `setPageView` before `refresh()`), so it is the state the page of the queue had when it was last shown. `getPlaylistView(originPath)` returns it only for the active controller's `originPath`; it is dropped with the queue.
  - `releaseDetached()` destroys the kept-alive controllers and drops the playlist view when the dock is closed (`clearActive`) or a player outside the queue starts.
  - `playFirst` picks the first **connected** widget in DOM order.
  - `find(key)`: the registered (mounted) controller with this key, or `null`; never a kept-alive one.
- **`usePlayer`**: reads `PagePathContext` (`other/router/pagePath.ts`) for `originPath`, gets its controller via `playerManager.acquire`, registers/unregisters it with the manager, returns `playerManager.getShown(controller)` with that controller's snapshot and `isActive` (so a mirror widget renders and toggles the playing track; its own controller stays idle), and on unmount calls `controller.destroy()` **only if** `unregister` didn't keep it alive. Teardown is deferred by a microtask and skipped if the effect set up again: dev StrictMode re-runs effects of keyed list items that React moves, which would otherwise kill playback on a reorder.

## Shared resources (keep it this way)

- The `audio` plugin shares ONE `<audio>` element; only the current owner holds `src`.
- The `soundcloud` plugin shares ONE hidden iframe and swaps tracks via `widget.load()`.
- The SC iframe must be real-sized (300x166, hidden via `opacity` + `clip-path`), **not 1x1px** - the widget draws a waveform canvas from frame size and throws on 0 width. `allow` needs `autoplay; encrypted-media; unload`.
- `window.SC` is already declared in `types/common.ts` - do not redeclare.

## Behavior rules

- `PlayerController.play()`: if the controller isn't the manager's active one (switch, next/prev, auto-advance) it seeks to 0 first; resuming the active track keeps position. `ended` also restarts at 0.
- `playPrev`: restarts the current track if `position > RESTART_THRESHOLD` (3s) or there is no previous; otherwise plays the previous.
- `handleEnded` auto-advances only when the ending controller's own `autoAdvance` is true. It comes from the `PlayerWidget` `autoAdvance` prop (default `true`; the song page's `AudioList` passes `false`), so the rule travels with the track, not with the page currently shown.
- Loop: the `PlayerWidget` `loop` prop (default `false`; the `/audio` `Playlist` passes `true`) makes the queue a circle. After the last track, auto-advance and "next" (dock, media keys) play the first one; "previous" on the first track (within `RESTART_THRESHOLD`) plays the last one. `hasPrev`/`hasNext` stay `true` at the ends unless the queue is a single track; a single looped track plays again when it ends and has no previous.
- Optional `subtitle` flows `PlayerWidget -> usePlayer -> PlayerController`; the dock renders `title · <span class="PlayerDock__subtitle">`. The inline widget never shows it.
- Lint (`react-hooks/immutability`): don't assign props onto values held in `useState`; use methods (e.g. `controller.setElement`).

## Views

- **`PlayerWidget`**: one flex row - small `PlayToggle` + title. When active, renders `<SeekBar readOnly>` (no thumb/handlers, `role=progressbar`) absolutely positioned under the title so row height never changes. Row click toggles; the button `stopPropagation`s and stays the keyboard target.
- **`PlayerButton`**: a player that is only its button, for a row that already shows the name of the song (`ContentItem` in contents, a-z and the author pages). `usePlayer` with `autoAdvance` and `loop` on, a `PlayToggle variant="outline"` inside a `<span>` (the element of the controller: the place of the track in the queue, and what the dock title scrolls to). No title, no seek line: the dock has them; `title` and `subtitle` are only for the dock. The button `stopPropagation`s, because the row around it is a link.
  - Look: `PlayToggle--outline` is a gray contour with a gray icon; hover (fine pointers only) turns it to the accent color. The button of the active track (`PlayerButton--active`: playing, loading, paused) is filled like the buttons of the lists. 24px, with a `::before` tap area of 40px.
  - **One player per URL per page.** The key of a player is `` `${originPath}|${url}` ``, so two widgets of one recording on one page would get the same kept-alive controller from `acquire`. A list where a recording can stand twice (a song in two sections, several first lines in a-z, two songs with one recording) marks the later rows with `alias` (`getRowTracks` in `components/contents/`). An alias calls `usePlayerAlias(url)` instead of `usePlayer`: no controller, nothing registered. It shows the active track when that has this URL (from this page or from another one), and its button toggles it, or else starts the player of the first row (`playerManager.find(key)`). So the recording is in the queue once, at its first row, and all its rows show that it plays.
- **`PlayerDock`**: mounted **once, in `AppRoot`**, no props. Never mount it from a page or view. Visible whenever the manager has `active`; only the X closes it (which also releases a frozen queue). Keeps rendering the last controller while sliding out. Adds `has-player-dock` to `<html>`. Clicking the dock title calls `showInline`: navigates to the controller's `originPath` (if its own widget is not on the shown page, also when that page mirrors the track) and scrolls to the widget once it is mounted again.
- **`PlayerControls.tsx`** exports only `PlayerAction` (dock).
- **`PlayerSyncToggle`**: a `PlayToggle` bound to the manager's active controller **only while the shown page has it** (`getActiveOnPage`: own widget or mirror); otherwise it shows "play" and calls `playerManager.playFirst()`.

## Labels

- Every name of a control (`aria-label`, tooltip) is a string of the `PLAYER` group of `source/translations.json`, never a literal. Use the words that players in that language usually have.
- The language is the one of a book: `PlayToggle` and `PlayerSyncToggle` take `bookId`; `PlayerWidget` uses `trackInfo.bookId`; the dock uses `controller.trackInfo.bookId`, so its labels follow **the book of the track**, not of the page shown. Without a book (the playground, a dock that has never played) the labels are English.
- A plugin does not know the book: `getAction` returns `labelKey` (for example `PLAYER.DOWNLOAD`), and `PlayerAction` translates it.
- `SeekBar` needs a `label`: the title of the track, else `PLAYER.POSITION`.
- `{seconds}` in `PLAYER.BACK_SECONDS` / `FORWARD_SECONDS` is `SKIP_STEP` of the dock (5). The word form of the strings fits 5; look at them again when the step changes.
- Tests and e2e find the controls by class, not by label.

## Dock layout contract

- `--player-dock-height`: `<576px` = 124px (title row 16 + controls 44 + seek 24 + 2x8 gaps + 2x12 padding), `>=$bp576` = 100px (title merges into the controls grid row: title | action | transport | close), plus safe-area inset; 12px bottom padding + inset.
- Pages with a dock must pad for it: `Layout.scss` uses `.has-player-dock &` -> `height: 100%; padding-bottom: var(--player-dock-height)`. Since the dock is app-wide, every app page gets this padding while something plays. Reuse that pattern for any new fixed-position content.
- **Footer and dock.** `Footer` is rendered inside the scroller (`.Layout__content`, after `<main>`). Bottom-bar mode without a dock: `position: fixed` at the bottom, in the strip the scroller leaves free (`height: calc(100% - var(--footer-height))`). Bottom-bar mode with a dock: the dock takes that strip, the footer becomes `position: static` — the last element of the page, so at the very bottom it sits right above the dock. `.Main` min-height is reduced by `--footer-height` then, so a short page shows the footer above the dock with nothing to scroll. Sidebar mode: the footer stays the fixed left bar, with or without a dock. CSS only — no scroll listener.
- Dock button hover is gated by `(hover: hover) and (pointer: fine)` to avoid sticky touch highlights; `:active` gives press feedback. In browser tap checks wait for release/paint before reading the final background.

## Adding a source type

1. Create `plugins/<type>.ts` exporting a `TPlayerSourcePlugin`.
2. Register it in `plugins/index.ts`.
3. Share any heavy resource (element/iframe) at module level like the existing plugins; never create per-widget iframes.
4. Verify on `/test/player/` (add a sample URL there), then on a real page: play, navigate to another page, and check prev/next and auto-advance still work from the dock.

## Known issue

Each SoundCloud `widget.load()` adds a history entry inside the hidden iframe, so after a track switch the first browser Back press may seem to do nothing. A fresh iframe per track would fix it but may break iOS auto-advance; undecided.
