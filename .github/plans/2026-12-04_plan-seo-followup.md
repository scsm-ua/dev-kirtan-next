# SEO follow-up plan — what the plan of 2026-11-15 left open

Date: 2026-12-04.
Previous work: [2026-11-15_plan-seo-2026-11-15.md](2026-11-15_plan-seo-2026-11-15.md). Its batches A, B, C, D, E, G and H are done. That file stays the reference for the findings (F1–F36), the decisions (Q1–Q8), the UI rules (its section 5) and the notes of every finished step. This plan holds only what is still to do.

Step ids are kept from the old plan (M1–M7, C9, A6). New steps have new letters: P (checks before a deploy), U (UI), R (review by the owner).

## State on 2026-12-05

| Group | Steps | Needs |
|---|---|---|
| 1. Before the next deploy | — | **Done 2026-12-05:** P1, P2 |
| 2. Code that does not wait for measurements | M7, U1, M6 | Decisions D1–D3 below. **Done 2026-12-05:** C9 |
| 3. After the deploy: measure | M1, M2, M3; the INP part of M4 | The deployed site and the owner's accounts. **Measured 2026-12-05:** M4 (see "M4 results") |
| 4. Code that waits for the measurements | M2b, A6, M4c, M5; M4b is optional | The results of group 3. M4 opened A6, added M4c and closed most of M4b |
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
| P1 | **Done 2026-12-05.** Run `pnpm run test:build` and `pnpm run test:e2e`. The work of 2026-12-03 changed the labels of the player and the e2e player spec (it finds the controls by class now), and neither was run on a build. Fix what fails. | `tests/e2e/player.spec.ts`, `tests/build/**` |
| P2 | **Done 2026-12-05.** Look at the changes of 2026-12-03 in a browser, at phone and desktop width: the grey of page numbers and `♪` in the contents; the chevron of the language button on a song page (16 px, next to the underlined code); the blue of links in a `ru` translation (`/ru/anadi-karama-phole/`) and in a markdown page (`/en/002-printed-and-published/`), now underlined there; the tooltips of the dock in a `ru` book. | — |

## Group 2 — code that does not wait

| Step | Action | Files |
|---|---|---|
| M7 | `lastmod` in the sitemap, from the git history of the songbook repositories. **In each songbook repository** (D3): for every song and page file, `git log -1 --format=%cI -- <file>`; write one file `lastmod.json`, `{ "<slug>": "<ISO date>" }`, and commit it. **Here:** the pipeline copies the file to `source/books/<bookId>/` (a book without it has no dates); `app/sitemap.ts` sets `lastModified` of an item from it; the index pages of a book (root, contents, A–Z, authors, audio) take the newest date of the book. **Rules:** the date means "the content changed". A change of the templates of this site does not count. A commit that touches every file without changing the text can be left out by its hash. An item without a date gets no `lastmod`, never the build date. **Not chosen:** asking the GitHub API during `install:fetch`. **Tests:** data: every date is valid, not in the future and belongs to an existing item; build: `lastmod` of the sitemap equals the data. | the nine songbook repositories, `scripts/` (copy step), `app/sitemap.ts`, `tests/data/app/sitemap.test.ts`, `tests/build/sitemap.test.ts`, `README.md`, `paths.instructions.md` |
| C9 | **Done 2026-12-05.** Song types, `source/song-types.json`. Go through the whole list of slugs with the owner and confirm each type. Decide the candidates that were left as songs: `nija-pati-bhuja-danda-chchhatra-bhavam`, `hari-nama-mahamantra-sarva-mantra-sara`, `shrimach-chaitanya-sarasvata-mathavara-udgita-kirtir`, `gayatri-muralishta-kirtana-dhanam`, the `ru` `intro`, Śrī Nṛsiṁha Praṇām, Gaṅgādhara Sadāśiva Praṇām-mantram, the stotrams and aṣṭakams. Decide whether more types are needed (mantra, verse). Look at the built descriptions of the listed pages: 6 `pt` praṇām mantra pages have no room for the word. | `source/song-types.json`, `lib/songTypes.ts`, `source/translations.json` + schema, `tests/data/lib/songTypes.test.ts` |
| U1 | A play button in the rows of the contents, A–Z and author pages, in place of the `♪` mark (HIG gap 3 of the old plan). Behaviour: D1. Look: D2. The row is a link to the song, so the button is next to that link, not inside it. Its name is `PLAYER.PLAY` in the language of the book. Touch target 44 × 44 pt; the row keeps its height. With D1 (a): the song page reads `?autoplay=1`, starts its first recording and removes the parameter from the URL, as the audio playlist does; the link has `rel="nofollow"`. Read `player-widget.instructions.md`, `song-audio-player.instructions.md` and `audio-pages.instructions.md` first; update them and `app-routes.instructions.md` (the row). Tests: the row in `Contents.test.tsx`; the autoplay of the song page in the client layer; one e2e path. | `components/contents/ContentItem.tsx`, `ContentItem.scss`, `components/song/AudioList/**`, `other/paths.ts` |
| M6 | Optional. IndexNow for Bing and Yandex: a key file in `public/` and one request after a deploy with the changed URLs. Worth doing once, with the deploy that carries batches A–H, to get the changed pages read again sooner. Google does not use it. | `public/`, the deploy script, `README.md` |

## Group 3 — after the deploy: measure

These are done by the owner on the deployed site. Each one ends in a short note in this file: the date, what was seen, what follows.

| Step | Action | Decides |
|---|---|---|
| M1 | Search Console and Bing Webmaster; Yandex Webmaster for Russian-language readers. Submit the sitemap. With URL inspection, confirm that the crawled HTML of a song page contains the lyrics and the translation. In Yandex Webmaster turn JavaScript rendering off. | Nothing; it opens M3. |
| M2 | Diacritics test. Search `site:kirtan.site` plus a first line typed plainly (`parama karuna pahu dui jana`, `парама коруна паху дуи джана`) in Google and Yandex, two or three weeks after the deploy. | M2b |
| M3 | Read the Search Console reports 4–6 weeks after the deploy: which queries bring songs; which page types get impressions (songs, authors, singers, index pages); "Duplicate, Google chose different canonical than user" and "Alternate page with proper canonical tag" for the legacy editions; "Indexed, though blocked by robots.txt"; how Google shows the new titles; whether the site name shows as "Kirtan Site". | A new step for every problem found. |
| M4 | **Measured 2026-12-05, INP still open** (see "M4 results" below). Lighthouse / PageSpeed on a song page, the contents page and the `ru` audio index. Look at LCP, CLS and INP. Write down the HTML size of an `es` song page (almost every `es` song has word-by-word). | M4b, A6 |

### M4 results — 2026-12-05

PageSpeed Insights (Lighthouse 13.6) on the deployed site, one run per page. Mobile:

| Page | Score | LCP | CLS | TBT | Speed Index | HTML raw / transferred | DOM elements |
|---|---|---|---|---|---|---|---|
| `/ru/anadi-karama-phole/` | 99 | 1.1 s | 0.001 | 10 ms | 3.2 s | 59 KB / 13 KB | 278 |
| `/es/chaudda-shiata-sata-shiake-masa-je-phalgun/` (the largest `es` song) | 97 | 1.1 s | 0.001 | 180 ms | 3.3 s | 186 KB / 37 KB | 1,196 |
| `/ru/contents/` | 95 | 1.4 s | 0.001 | 150 ms | 4.5 s | 209 KB / 33 KB | 1,748 |
| `/ru/audio/` | 98 | 1.1 s | 0.001 | 10 ms | 4.1 s | 642 KB / 42 KB | 4,998 |
| `/` (the book list; it lands on `/en/`) | 80 | **5.3 s** | 0 | 80 ms | 1.8 s | 35 KB / 8 KB | 144 |

The reports (each holds the mobile and the desktop run; PageSpeed keeps a shared report for a limited time, so the numbers above are the record):

- `/ru/anadi-karama-phole/`: [mobile](https://pagespeed.web.dev/analysis/https-kirtan-site-ru-anadi-karama-phole/ui5z9fks2fjh6fbsvbxqbq?form_factor=mobile), [desktop](https://pagespeed.web.dev/analysis/https-kirtan-site-ru-anadi-karama-phole/ui5z9fks2fjh6fbsvbxqbq?form_factor=desktop)
- `/es/chaudda-shiata-sata-shiake-masa-je-phalgun/`: [mobile](https://pagespeed.web.dev/analysis/https-kirtan-site-es-chaudda-shiata-sata-shiake-masa-je-phalgun/bi5g4z2g1dk3ijkdni9gb5?form_factor=mobile), [desktop](https://pagespeed.web.dev/analysis/https-kirtan-site-es-chaudda-shiata-sata-shiake-masa-je-phalgun/bi5g4z2g1dk3ijkdni9gb5?form_factor=desktop)
- `/ru/contents/`: [mobile](https://pagespeed.web.dev/analysis/https-kirtan-site-ru-contents/lnh9gdd2740djrhw885zio?form_factor=mobile), [desktop](https://pagespeed.web.dev/analysis/https-kirtan-site-ru-contents/lnh9gdd2740djrhw885zio?form_factor=desktop)
- `/ru/audio/`: [mobile](https://pagespeed.web.dev/analysis/https-kirtan-site-ru-audio/mu4fijuhnwitv3fuqmwghc?form_factor=mobile), [desktop](https://pagespeed.web.dev/analysis/https-kirtan-site-ru-audio/mu4fijuhnwitv3fuqmwghc?form_factor=desktop)
- `/`: [mobile](https://pagespeed.web.dev/analysis/https-kirtan-site/x55jpph9ryyw43vwl5vfe9?form_factor=mobile), [desktop](https://pagespeed.web.dev/analysis/https-kirtan-site/x55jpph9ryyw43vwl5vfe9?form_factor=desktop)

Desktop: scores 98–100 and LCP 0.2–0.6 s. The exception is the `es` song with a score of 71: one task of 941 ms in one run. The mobile run of the same page has 190 ms for that task, so it is read as noise; run it once more to be sure. SEO and best practices are 100 on all five pages; accessibility is 100 on the song and contents pages and 96 on the audio index and the book list.

HTML size of `es` song pages, from the test build of the same day: median 64 KB raw and 12 KB gzip; the largest 186 KB and 35 KB. The word-by-word text is 3.6 KB per song on average and 18.6 KB in the largest, and it is in the HTML once already, in the page data.

What follows:

- **Layout shift:** none (CLS 0–0.001; the only shift is a very small one in `Header__actions`). `width` / `height` on the images (F22) are not needed for it.
- **Stylesheets:** not a problem today. M4b keeps it as optional.
- **Audio index:** no action. 642 KB of HTML travels as 42 KB and blocks the main thread for 10 ms. The 1.2 MB of F35 is out of date; the page is far below the 2 MB that Googlebot reads.
- **A6** can be done.
- **New step M4c:** the book list has an LCP of 5.3 s on a phone. The LCP element is the banner of the first card (`banner-en@2.jpg`). The number is Lighthouse's simulation of slow 4G; the load without throttling in the same run painted the banner at 0.67 s. The causes it names: the eight banners (500 KB together) load at the same time with low priority; the first one has no `fetchpriority="high"`; the banners are JPEG.
- **INP is still open.** These are lab runs and have no INP. To do by hand: Chrome DevTools, Performance panel, live metrics, CPU throttling 4×. Song page: open the word-by-word of a verse, turn Learn mode on, press play, change the language. Contents: tap a row and go back. Audio index: press play in a row, scroll, open a singer page. Good is 200 ms or less.

Smaller points from the same reports, no step yet:

- Every file under `/_next/static/` has a cache lifetime of 10 minutes. This is the default of GitHub Pages and cannot be changed there; the service worker covers returning readers.
- `gtag.js` is 183 KB of the 368 KB of script on every page; about 76 KB of it is not used.
- Contrast: the counts `BookCard__count` and `SingerList__count` are `#c0c0c0` on a light background (ratio 1.7–1.8; 4.5 is needed). `SingerList__showAllCount` has 4.41. **Fixed in the code 2026-12-05, the owner checks the look:** both counts use `--dark-gray` (`#6c6c6c`, about 5:1); the text of the "show all" pill uses `--page-text-color` (`#515151`) in place of `--text-color`. The count of a book card now has the grey of the subtitle above it. The ratios are worked out from the colours; run PageSpeed on `/` and `/ru/audio/` after the deploy to confirm an accessibility score of 100.
- The language button of the song page: the visible text is "RU", the `aria-label` is "Смотреть другие переводы (RU)". Lighthouse reports that the name does not contain the visible text.
- The icon font `icomoon.woff` has no `font-display` (110–130 ms by Lighthouse).

## Group 4 — code that waits for the measurements

| Step | Do it when | Action | Files |
|---|---|---|---|
| M2b | M2 does not find the pages | A visible plain-spelling line on the song page (small secondary text under the title, "also written as") and in the A–Z index. UI rules: section 5 of the old plan. If M2 finds the pages, drop this step: the `alternateName` of the JSON-LD is enough. | `components/song/SongHeader.tsx`, `components/a-z/**`, `source/translations.json` + schema |
| M4b | **Mostly closed by M4 (2026-12-05).** No layout shift and no slow page apart from the book list (M4c). What is left is optional: fewer stylesheets (ten files, 28 KB together; Lighthouse estimates 620–750 ms on slow 4G, while LCP is 1.1–1.4 s already); `width` / `height` on the header logo (**done 2026-12-05**: `width="99" height="27"` on the logo of the header and of the loader, with `height: auto` in the CSS). The audio index needs nothing. | The step as it was written: `width` / `height` on the images (F22: header logo, book thumbnail, book banners); fewer stylesheets (every page loads ten); the size of the audio index (F35: about 1.2 MB of HTML for `ru`; the rows, not the JSON-LD, are the weight since H5). | `components/home/**`, `components/common/BookThumnail/**`, `components/audio/**` |
| A6 | **Open since 2026-12-05:** M4 shows that an `es` song page stays small (the largest is 186 KB of HTML, 37 KB transferred) | Keep closed word-by-word blocks in the HTML (F27). `forceMount` of the Radix `Collapsible` does not do it; `Collapse` needs a closed state of its own. The closed block stays out of the accessibility tree and out of the keyboard order. | `components/common/Collapse/Collapse.tsx`, `components/song/Verse/Verse.tsx`, `learn-mode.instructions.md` |
| M4c | **Code done 2026-12-05; measure again after the deploy** (note below the table) | LCP of the book list on a phone (5.3 s on simulated slow 4G). `fetchpriority="high"` on the banner of the first card; `loading="lazy"` on the cards below the first screen (check at phone and desktop width which cards those are); save the banners again as WebP or with stronger JPEG compression, about 239 KB less by Lighthouse (`banner-ru@2.jpg` alone is 120 KB). `width` / `height` on the banners can go in with the same change. Then run PageSpeed on `/` again: LCP 2.5 s or less. | `components/home/BookCard/BookCard.tsx`, `public/images/cover/**` |
| M5 | Any time; low priority, it changes link previews, not search | A 1200×630 OG image, the `summary_large_image` card and the song image in OG (F23). `og:locale` as `en_US`, `ru_RU` (F24) — **done 2026-12-05**: it comes from the `locale` setting of each book in `source/songbooks.json` (`en-GB`; the hyphen becomes an underscore), with no mapping in the code (`getBookOgLocale` in `lib/books.ts`; a book without the setting keeps the short form). Set today: `en` `en-GB` (the London edition), `en-2022` and `en-pe` `en-US`, `ru` and `ru-kdm` `ru-RU`, `es` `es-ES`, `pt` `pt-BR`, `lv` `lv-LV`, `ua` `uk-UA`. `tests/build/pages.test.ts` expects it. For the owner to confirm: the territories of the `en` books, `es-ES` or another Spanish territory. The OG image is still open. | `other/metadata/helpers/getOG.ts`, `getTwitter.ts`, `tests/build/pages.test.ts` |

**M4c, note of 2026-12-05.** Done in the code, not yet deployed or measured.

- The banner of the first card has `fetchpriority="high"`. Cards from the third on have `loading="lazy"` (`FIRST_LAZY_CARD` in `BookList.tsx`): the first two can be on the first screen, one column on a phone and two on a desktop. The two small covers of the "other songbooks" card are lazy too.
- Every banner `img` has `width="320" height="190"`, with `height: auto` in the CSS.
- The banners stay JPEG with the same file names, saved again at quality 80 (4:2:0, progressive): `public/images/cover` went from 1.1 MB to 668 KB, the eight images of the book list from about 500 KB to about 290 KB. `banner-ru@2.jpg` is still the largest, 89 KB. **Not chosen:** WebP. It saves about 80 KB more on the book list, but the Open Graph image uses the same JPEG files, so both formats would be kept and the service worker would save both.
- Lazy loading helps a phone less than it seems: Chrome loads a lazy image that is within 1250–2500 px of the screen, and the whole list is about 3000 px high. The priority of the first banner and the smaller files do most of the work.
- To check after the deploy: PageSpeed on `/`, LCP 2.5 s or less; a look at the banners at phone and desktop width (the quality of the saved files; no change of the card layout).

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

1. ~~**P1, P2** — before the deploy.~~ Done 2026-12-05.
2. **M7** — the only code step left with value for search. It needs work in the songbook repositories, so start it first.
3. **M6** with the deploy, if wanted. Then **M1** on the same day.
4. **U1** while waiting for the search engines (**C9** is done). **M4c** and **A6** are ready after M4.
5. **M2** after two or three weeks, the INP check of **M4** at any time, **M3** after four to six weeks; then the rest of group 4 by their results.
6. **R1–R4** at any time.

## How to verify

```sh
pnpm run type-check && pnpm run lint && pnpm test
pnpm run test:build     # after M7, U1, M4b, M4c, A6, M5
pnpm run test:e2e       # after U1, A6
```

To look at the real head tags and the sitemap, build with the production environment into a separate folder (a few minutes, about 320 MB; delete it afterwards):

```sh
KIRTAN_BUILD_DIR=.test-output/seo-audit pnpm exec env-cmd -f env/.env.prod pnpm run build
```

By hand: the HIG checklist of `.github/skills/apple-hig/SKILL.md` on every changed view (U1, M2b, A6), at phone and desktop width, with text enlarged to 200%.
