# SEO follow-up plan — what the plan of 2026-11-15 left open

Date: 2026-12-04.
Previous work: [2026-11-15_plan-seo-2026-11-15.md](2026-11-15_plan-seo-2026-11-15.md). Its batches A, B, C, D, E, G and H are done. That file stays the reference for the findings (F1–F36), the decisions (Q1–Q8), the UI rules (its section 5) and the notes of every finished step. This plan holds only what is still to do.

Step ids are kept from the old plan (M1–M7, C9, A6). New steps have new letters: P (checks before a deploy), U (UI), R (review by the owner).

## State on 2026-12-04

| Group | Steps | Needs |
|---|---|---|
| 1. Before the next deploy | P1, P2 | A test build; about 15 minutes |
| 2. Code that does not wait for measurements | M7, C9, U1, M6 | Decisions D1–D3 below |
| 3. After the deploy: measure | M1, M2, M3, M4 | The deployed site and the owner's accounts |
| 4. Code that waits for the measurements | M2b, A6, M4b, M5 | The results of group 3 |
| 5. Review by the owner | R1–R4 | A speaker of each language |

## Decisions needed before starting

| # | Question | Recommendation |
|---|---|---|
| D1 | **U1, what the play button of a row does.** The contents page has no recordings in its page data, only the flag `has.audio`. (a) A link to the song page that starts its first recording there, like the play link of a singer row (`?autoplay=1`, `rel="nofollow"`); the song page does not read this parameter today, only the audio playlist does. (b) Real playback on the contents page: the recordings of every song go into the page data of the contents, A–Z and author pages, and the rows become player widgets with a queue. | (a). It is small, adds no weight to the index pages, and the reader lands where the text is. (b) makes every index page a playlist and grows its data; decide it only if (a) feels wrong in use. |
| D2 | **U1, the look.** A grey triangle alone, or a triangle in a circle like `PlayToggle`. | The small `PlayToggle` look that the singer rows already have: one play sign in the whole app. |
| D3 | **M7, who makes the dates.** A script run by hand in each songbook repository, or one shared GitHub Action on push. | The shared Action: nine repositories, and a date that is made by hand gets forgotten. |

## Group 1 — before the next deploy

| Step | Action | Files |
|---|---|---|
| P1 | Run `pnpm run test:build` and `pnpm run test:e2e`. The work of 2026-12-03 changed the labels of the player and the e2e player spec (it finds the controls by class now), and neither was run on a build. Fix what fails. | `tests/e2e/player.spec.ts`, `tests/build/**` |
| P2 | Look at the changes of 2026-12-03 in a browser, at phone and desktop width: the grey of page numbers and `♪` in the contents; the chevron of the language button on a song page (16 px, next to the underlined code); the blue of links in a `ru` translation (`/ru/anadi-karama-phole/`) and in a markdown page (`/en/002-printed-and-published/`), now underlined there; the tooltips of the dock in a `ru` book. | — |

## Group 2 — code that does not wait

| Step | Action | Files |
|---|---|---|
| M7 | `lastmod` in the sitemap, from the git history of the songbook repositories. **In each songbook repository** (D3): for every song and page file, `git log -1 --format=%cI -- <file>`; write one file `lastmod.json`, `{ "<slug>": "<ISO date>" }`, and commit it. **Here:** the pipeline copies the file to `source/books/<bookId>/` (a book without it has no dates); `app/sitemap.ts` sets `lastModified` of an item from it; the index pages of a book (root, contents, A–Z, authors, audio) take the newest date of the book. **Rules:** the date means "the content changed". A change of the templates of this site does not count. A commit that touches every file without changing the text can be left out by its hash. An item without a date gets no `lastmod`, never the build date. **Not chosen:** asking the GitHub API during `install:fetch`. **Tests:** data: every date is valid, not in the future and belongs to an existing item; build: `lastmod` of the sitemap equals the data. | the nine songbook repositories, `scripts/` (copy step), `app/sitemap.ts`, `tests/data/app/sitemap.test.ts`, `tests/build/sitemap.test.ts`, `README.md`, `paths.instructions.md` |
| C9 | Song types, `source/song-types.json`. Go through the whole list of slugs with the owner and confirm each type. Decide the candidates that were left as songs: `nija-pati-bhuja-danda-chchhatra-bhavam`, `hari-nama-mahamantra-sarva-mantra-sara`, `shrimach-chaitanya-sarasvata-mathavara-udgita-kirtir`, `gayatri-muralishta-kirtana-dhanam`, the `ru` `intro`, Śrī Nṛsiṁha Praṇām, Gaṅgādhara Sadāśiva Praṇām-mantram, the stotrams and aṣṭakams. Decide whether more types are needed (mantra, verse). Look at the built descriptions of the listed pages: 6 `pt` praṇām mantra pages have no room for the word. | `source/song-types.json`, `lib/songTypes.ts`, `source/translations.json` + schema, `tests/data/lib/songTypes.test.ts` |
| U1 | A play button in the rows of the contents, A–Z and author pages, in place of the `♪` mark (HIG gap 3 of the old plan). Behaviour: D1. Look: D2. The row is a link to the song, so the button is next to that link, not inside it. Its name is `PLAYER.PLAY` in the language of the book. Touch target 44 × 44 pt; the row keeps its height. With D1 (a): the song page reads `?autoplay=1`, starts its first recording and removes the parameter from the URL, as the audio playlist does; the link has `rel="nofollow"`. Read `player-widget.instructions.md`, `song-audio-player.instructions.md` and `audio-pages.instructions.md` first; update them and `app-routes.instructions.md` (the row). Tests: the row in `Contents.test.tsx`; the autoplay of the song page in the client layer; one e2e path. | `components/contents/ContentItem.tsx`, `ContentItem.scss`, `components/song/AudioList/**`, `other/paths.ts` |
| M6 | Optional. IndexNow for Bing and Yandex: a key file in `public/` and one request after a deploy with the changed URLs. Worth doing once, with the deploy that carries batches A–H, to get the changed pages read again sooner. Google does not use it. | `public/`, the deploy script, `README.md` |

## Group 3 — after the deploy: measure

These are done by the owner on the deployed site. Each one ends in a short note in this file: the date, what was seen, what follows.

| Step | Action | Decides |
|---|---|---|
| M1 | Search Console and Bing Webmaster; Yandex Webmaster for Russian-language readers. Submit the sitemap. With URL inspection, confirm that the crawled HTML of a song page contains the lyrics and the translation. In Yandex Webmaster turn JavaScript rendering off. | Nothing; it opens M3. |
| M2 | Diacritics test. Search `site:kirtan.site` plus a first line typed plainly (`parama karuna pahu dui jana`, `парама коруна паху дуи джана`) in Google and Yandex, two or three weeks after the deploy. | M2b |
| M3 | Read the Search Console reports 4–6 weeks after the deploy: which queries bring songs; which page types get impressions (songs, authors, singers, index pages); "Duplicate, Google chose different canonical than user" and "Alternate page with proper canonical tag" for the legacy editions; "Indexed, though blocked by robots.txt"; how Google shows the new titles; whether the site name shows as "Kirtan Site". | A new step for every problem found. |
| M4 | Lighthouse / PageSpeed on a song page, the contents page and the `ru` audio index. Look at LCP, CLS and INP. Write down the HTML size of an `es` song page (almost every `es` song has word-by-word). | M4b, A6 |

## Group 4 — code that waits for the measurements

| Step | Do it when | Action | Files |
|---|---|---|---|
| M2b | M2 does not find the pages | A visible plain-spelling line on the song page (small secondary text under the title, "also written as") and in the A–Z index. UI rules: section 5 of the old plan. If M2 finds the pages, drop this step: the `alternateName` of the JSON-LD is enough. | `components/song/SongHeader.tsx`, `components/a-z/**`, `source/translations.json` + schema |
| M4b | M4 shows a layout shift or a slow page | By what M4 shows: `width` / `height` on the images (F22: header logo, book thumbnail, book banners); fewer stylesheets (every page loads ten); the size of the audio index (F35: about 1.2 MB of HTML for `ru`; the rows, not the JSON-LD, are the weight since H5). | `components/home/**`, `components/common/BookThumnail/**`, `components/audio/**` |
| A6 | M4 shows that an `es` song page stays small with the word-by-word text in it | Keep closed word-by-word blocks in the HTML (F27). `forceMount` of the Radix `Collapsible` does not do it; `Collapse` needs a closed state of its own. The closed block stays out of the accessibility tree and out of the keyboard order. | `components/common/Collapse/Collapse.tsx`, `components/song/Verse/Verse.tsx`, `learn-mode.instructions.md` |
| M5 | Any time; low priority, it changes link previews, not search | A 1200×630 OG image, the `summary_large_image` card and the song image in OG (F23). `og:locale` as `en_US`, `ru_RU` (F24); `tests/build/pages.test.ts` asserts the short form today and changes with it. | `other/metadata/helpers/getOG.ts`, `getTwitter.ts`, `tests/build/pages.test.ts` |

## Group 5 — review by the owner

No code until the answer; each answer may give a small edit of `source/translations.json` or of one rule.

| Step | What to look at |
|---|---|
| R1 | The texts written without a speaker. Batch D: titles and descriptions of the index pages, in six languages. 2026-12-03: the `PLAYER` strings of `ru`, `ua`, `es`, `pt` and `lv`. Two known questions: `pt` "Baixar" is the Brazilian word for download ("Transferir" in Portugal); "Back / Forward 5 seconds" is worded for the number 5. Also the `PRANAM_MANTRA*` and `PRAYER*` strings of every language (with C9). |
| R2 | The description of a song with audio (H1 of the old plan): the singers come before the book name, so a description with singers often has no book name. Keep this order, or put the book first. |
| R3 | The markdown title page of `en`: its description joins blocks with a dash and reads `… as established by — the Founder President Āchārya …` (E2 of the old plan). Accept, or give that page a description by hand. |
| R4 | HIG gap 2 of the old plan was accepted as it is: a song without a translation has a regular grey title. About 8 `ua` songs are marked `translation: no` and seem to have a translated verse; about 7 `en-pe` songs and one each in `ua` and `ru` have no translated verse and no mark. These are fixes in the songbooks, not here; the counts are from a quick script and need a second look. |

## Later ideas (not planned)

Carried over from the old plan.

- Move the authors mapping into the songbook data (an author id in each song, or next to `persons.json` in the shared `resources` package).
- A `Book` JSON-LD node per songbook, with songs as its parts.
- A link from each songbook to the publisher's page on scsmath.com (`todo.md`).
- About pages for every book (`todo.md`): who publishes the songbook and where the texts come from.
- A dark appearance (`prefers-color-scheme`). It does not affect search.
- The language button of the song page with a globe or with the name of the language (the options not taken for HIG gap 6).

## Suggested order

1. **P1, P2** — before the deploy.
2. **M7** — the only code step left with value for search. It needs work in the songbook repositories, so start it first.
3. **M6** with the deploy, if wanted. Then **M1** on the same day.
4. **U1** and **C9** while waiting for the search engines.
5. **M2** after two or three weeks, **M4** any time after the deploy, **M3** after four to six weeks; then group 4 by their results.
6. **R1–R4** at any time.

## How to verify

```sh
pnpm run type-check && pnpm run lint && pnpm test
pnpm run test:build     # after M7, U1, M4b, A6, M5
pnpm run test:e2e       # after U1, A6
```

To look at the real head tags and the sitemap, build with the production environment into a separate folder (a few minutes, about 320 MB; delete it afterwards):

```sh
KIRTAN_BUILD_DIR=.test-output/seo-audit pnpm exec env-cmd -f env/.env.prod pnpm run build
```

By hand: the HIG checklist of `.github/skills/apple-hig/SKILL.md` on every changed view (U1, M2b, A6), at phone and desktop width, with text enlarged to 200%.
