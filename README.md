# Kirtan Next

Static site generator for the [Kirtan Site](https://kirtan.site) songbook, version `^2.0.0`. Built on top of the [Next.js](https://nextjs.org) SSG.

## Goal

Deliver a better and more future-proof user experience with a modern front-end stack, and adopt a modern way of building front-end projects to simplify development, debugging, and maintenance.

## Project structure

Follows the standard Next.js layout (App Router). The additions are:

- `./source` — inputs consumed by the build pipeline. Two files are committed as the source of truth:
  - `songbooks.json` — `slug → git repo URL` map of songbook packages. A value can also be an object with a `repository` URL plus per-book settings (e.g. `shortcuts`, `audio.filter.by_title` — person ids; only audio tracks with these titles are kept for the book). Settings are merged into the book info at build time and override matching package fields; other package fields are retained. `is_legacy` marks books for the app's “other” list and can include `show_micro_thumbnail_on_main` to show that book's cover in the root-page “other” button. `canonical_to: "<bookId>"` is for an older print of another book: a song page of this book names the page with the same slug in that book as its canonical URL (and leaves the sitemap) when that book has the song; the named book must exist, be visible and have no `canonical_to` itself. `hidden` books are `noindex` everywhere. `locale` is the language and territory of the book (`en-GB`, `pt-BR`); it gives the `og:locale` of its pages (`en_GB`), and a book without it gets its short language there (`en`). The `lang` attribute, hreflang and JSON-LD use the short language of the book id. `no_authors_page: true` is for a book whose author lines are not names of authors: the book gets no author pages and no all-authors page, and is left out of `authors.json` (below). The key order of this file is the book order on the site (`sort_order` from the package is ignored).
  - `resources.json` — `slug → git repo URL` for the shared resources package (audio metadata, persons).
  - `translations.json` — site i18n strings.
  - `song-types.json` — slugs of the song items that are not songs, by type (today `pranam-mantra` and `prayer`). Each type is `{ "<slug>": { "title": "<title>" } }`; the title is only a note for the reader (from the `en` book, or the first book in site order that has the song) and the code does not use it. Edited by hand; the same slug is the same item in every book. Used for the page description (`lib/songTypes.ts`).
  - `authors.json` — the id of every author: `{ "<slug>": [{ "<bookId>": "<name as the book writes it>" }, …] }`. A book knows an author only by a name in its own spelling; the slug is the same in every book and is the id of the author page. Written by `generate-authors-json` and edited by hand, see [Authors](#authors). Read through `lib/authors.ts`.

  The following files under `./source` are **generated / fetched** at build time (do not edit manually):
  - `telegraph-pages.json` — fetched from [`scsm-ua/kirtan-mate`](https://github.com/scsm-ua/kirtan-mate/blob/main/data/telegraph-pages.json) by `install:fetch`.
  - `books/` — populated by `install:post-fetch` (see below). Gitignored.

- `./shared` — working directory for git-based songbook + resources packages. A `package.json` is generated from `songbooks.json` + `resources.json` and installed with a single `pnpm install` pass. Gitignored, refreshed from zero on every deploy.

- `./scripts` — build-time scripts:
  - `shared/installShared.js` — writes `./shared/package.json` and runs `pnpm install` there.
  - `shared/fetchTelegraphPages.js` — downloads `telegraph-pages.json`.
  - `shared/copySongbook.js` — builds a songbook package inside `./shared/node_modules/<slug>` and copies the resulting jsons into `./source/books/<slug>/`.
  - `shared/prepareSharedResources.js` — reads the installed shared-resources package and writes `./source/books/resources.json`.
  - `processSrc.js` — iterates `songbooks.json`, invokes `copySongbook` + generates helper files.
  - `songbookInfo.js` — builds the merged info of one book (package `songbook.json` + `source/songbooks.json` settings + song count); also gives the repo URLs to `installShared.js`.
  - `createAuthorsMap.js` — keeps `source/authors.json` in step with the books (`generate-authors-json`, run by hand).
  - `validate.js`, `validation/` — schema validation of songbooks, translations and `authors.json`.
  - `postbuild.js` — writes `.nojekyll` into `out/` after `next build`.

Each songbook folder under `./source/books/<slug>/` gets these generated helper files:
- `a-z.json` — alphabetical song index.
- `authors.json` — songs grouped by author.
- `contents.json` — songs grouped by section.
- `content-images.json` — sorted public paths (`/images/resources/…`) of the resource images the book's songs and pages show; the offline bundle lists them for the service worker.

`./source/books/songbooks.json` holds the merged info of all songbooks: the package's `songbook.json` (title, subtitle, sort order…), the per-book settings from `./source/songbooks.json` (without `repository`) and `songsCount`. The app reads it only through `lib/books.ts`.

The main book list shows regular books and the current book first, even when the current book is hidden; books marked `is_legacy` are listed at `/<bookId>/other/`. The link to that page appears only when at least one visible book has `is_legacy` set. Other hidden books are excluded from the lists and the translations popup. In the song translations popup, books marked `is_legacy` follow other books with a double separator between visible groups.

## Authors

`source/authors.json` joins the spellings of an author's name across the books under one slug:

```json
{
  "srila-rupa-goswami-prabhu": [
    { "en": "Śrīla Rūpa Goswāmī Prabhu" },
    { "ru": "Ш́рӣла Рӯпа Госва̄мӣ" },
    { "lv": "Šrīla Rūpa Gosvāmī" }
  ]
}
```

One entry is one person, and a book spells a person in one way: an entry has at most one pair per book. `pnpm run validation` fails on a second name of one author in a book (the script adds such a pair when a book writes a person in two ways) — fix the name in the songbook. Run the script after a songbook adds, removes or respells an author:

```sh
pnpm run install:post-fetch       # the script reads source/books/
pnpm run generate-authors-json
```

What a run does, over the books in site order (books with `no_authors_page` are left out):

- A pair that is in the file and still used by its book stays where it is. The script never moves a pair and never renames a slug: a slug is a public URL.
- A name without a pair is added: to the author that already has the same plain spelling (`Kālidās` and `Kalidas`); otherwise to the author that the other books give to its songs (one vote per song and book; the first author needs more than half of the votes); otherwise under a new slug made from the name.
- A pair whose book no longer has the name is removed, and a slug left without pairs with it.
- It prints what it added and removed, and which additions need a look: the votes were split (under 80% for the first author), or a new slug was made from a Cyrillic name.

Then edit the file by hand where the script could not know better, and commit it. To join two entries, move the pairs of one under the slug of the other and delete the empty one. To rename a slug, rename the key, but only before the pages of that author are published. A second run keeps these edits.

A name that is missing in the file does not fail the build: that author has no page until the script is run. `pnpm test` fails in that case (`tests/data/lib/authors.test.ts`): every named author of every book has exactly one pair, and the file has no pair that the books do not use.

## Build pipeline

The build runs in two phases so that local debug can rebuild songbooks without a full re-download, and deployments can always fetch the latest git versions.

**Phase 1 — `install:fetch` (network):**
1. Write `./shared/package.json` from `source/songbooks.json` + `source/resources.json` (each dependency installed under its slug as a pnpm alias).
2. `pnpm install` inside `./shared`.
3. Download `source/telegraph-pages.json` from `scsm-ua/kirtan-mate`.

**Phase 2 — `install:post-fetch` (local, no network):**
For each songbook slug in `source/songbooks.json`:
1. `pnpm run build` inside `./shared/node_modules/<slug>` (so local edits to a linked package are always picked up).
2. Copy the built `json/` files into `./source/books/<slug>/`.
3. Merge the book info (`songbookInfo.js`).
4. Generate `a-z.json`, `authors.json`, `contents.json`.

Then the shared resources package is transformed and written to `./source/books/resources.json`, and the merged `songbooks.json` is written.

**Then `validation` → `next build`.**

Full sequence: `install:fetch` → `install:post-fetch` → `validation` → `next build`. Wrapped by the `build:all` script.

## Scripts

| Script | Description |
| --- | --- |
| `dev` | Start the Next.js dev server on port `3333`. |
| `build` | Low-level `next build` only (no data prep, no env loading). |
| `build:prod` | `env/.env.prod` + `build`. Local production build. |
| `build:test` | `env/.env.test` + `build`. Test build into `.test-output/site/` (`out/` is not touched). |
| `build:all` | Full pipeline: `install:fetch` → `install:post-fetch` → `validation` → `next build`. |
| `start` | Serve the exported `./out` folder on port `3334`. |
| `postbuild` | Writes `.nojekyll` into `./out` (runs automatically after `build`). |
| `install:fetch` | Phase 1. Installs all songbook + resources git packages into `./shared` and fetches `telegraph-pages.json`. |
| `install:post-fetch` | Phase 2. Builds each songbook package in `./shared` and copies + processes the jsons into `./source/books/`. |
| `validation` | Validate the generated songbooks, `translations.json` and `authors.json` against JSON schemas. Requires `install:post-fetch` to have run first. |
| `generate-authors-json` | Update `source/authors.json` from the current books, see [Authors](#authors). Requires `install:post-fetch` to have run first. Not part of the build. |
| `lint` | ESLint. |
| `type-check` | `tsc --noEmit`. |
| `test` | Unit, data and component tests (Vitest), once. |
| `test:watch` | Same, in watch mode. |
| `test:coverage` | Same, with coverage and its thresholds. Report in `.test-output/coverage/`. |
| `test:build` | `build:test`, then the build-output checks. |
| `test:build:check` | Build-output checks on the existing test build. |
| `test:e2e` | Playwright end-to-end tests. Makes the test build first if there is none. |

## Local setup

```sh
pnpm install
pnpm run install:fetch       # phase 1 — needs network
pnpm run install:post-fetch  # phase 2 — no network needed
pnpm run dev
```

Re-run `install:post-fetch` after editing a locally linked songbook package to pick up your changes without a re-fetch.

## Tests

The tests use the real songbooks in `./source/books/` as data (no fixture books), so run the data steps first. All test code is under `./tests/`, one folder per layer; everything generated goes to `./.test-output/` (gitignored). Details: [.github/plans/2026-11-16_plan-tests.md](.github/plans/2026-11-16_plan-tests.md).

| Folder | Layer | Runner |
| --- | --- | --- |
| `tests/pipeline/` | Source processing (`scripts/`) | Vitest, node |
| `tests/data/` | Build-time data (`lib/`, metadata, sitemap) | Vitest, node |
| `tests/logic/` | Pure functions | Vitest, node |
| `tests/client/` | Client state: router, player, hooks | Vitest, jsdom |
| `tests/ui/` | Components | Vitest, jsdom |
| `tests/build/` | Files of the built site | Vitest, node |
| `tests/e2e/` | The built site in a browser | Playwright |

### Run order

```sh
# 0. Once: songbook data (as for `dev`) and Playwright browsers
pnpm run install:fetch
pnpm run install:post-fetch
pnpm exec playwright install chromium webkit

# 1. Static checks
pnpm run validation
pnpm run type-check
pnpm run lint

# 2. Unit, data and component tests: no build, no network, ~30 s
pnpm test                 # or `pnpm test:watch` while coding
pnpm run test:coverage    # optional: fails if coverage drops below the thresholds

# 3. Test build (~2 min) + build-output checks
pnpm run test:build       # `pnpm run test:build:check` re-checks the existing build

# 4. End-to-end tests on the test build (Chromium + WebKit iPhone)
pnpm run test:e2e
```

Notes:

- Each step needs only the ones before it. Steps 1–2 are enough while coding; steps 3–4 before a release or after changes to routing, the service worker, the player or the build.
- `test:e2e` reuses an existing test build. After code changes, run step 3 (or `pnpm run build:test`) first, otherwise the browser tests run against the old build.
- The test build uses `env/.env.test` and is served on port `3337` during `test:e2e`; that port must be free.
- If `./source/books/` is missing, the tests stop with one message asking to run the data steps.
- Playwright report and traces: `.test-output/playwright/` (`pnpm exec playwright show-report .test-output/playwright/report`).
- Re-run after editing a linked songbook: `install:post-fetch`, then the tests. A content change can fail a test; the message names the book and the song.

## Feedback Worker

See the [Feedback Worker setup guide](server-worker/feedback/README.md).

## Debug local songbooks

Link local checkouts of songbook repos into `./shared` (where phase 1 installed them). All commands must be run from inside `./shared`, not from the project root.

Phase 2 (`processSrc.js`) keys each package off its **slug** in [`source/songbooks.json`](source/songbooks.json) and expects it at `shared/node_modules/<slug>`. A plain `pnpm link` installs a package under its own name (e.g. `kirtan-guide-en-london`), which phase 2 never looks at — so link under the slug using pnpm's alias syntax (`<slug>@link:<path>`):

```sh
cd shared

pnpm add "lv@link:../../gaudiya-gitanjali-lv"
pnpm add "ru@link:../../gaudiya-gitanjali-ru"
pnpm add "ua@link:../../gaudiya-gitanjali-ua"
pnpm add "en@link:../../kirtan-guide-en"
pnpm add "es@link:../../kirtan-guide-es"
pnpm add "pt@link:../../kirtan-guide-pt"
pnpm add "en-pe@link:../../kirtan-guide-pocket-edition"
pnpm add "en-2026@link:../../kirtan-guide-en-london"
pnpm add "ru-kdm@link:../../gaudiya-gitanjali-ru-kd-morning"
```

The shared resources package works the same way — its slug is `resources` (from [`source/resources.json`](source/resources.json)) and phase 2 expects it at `shared/node_modules/resources`:

```sh
pnpm add "resources@link:../../songbook-resources"
```

> Only link the slugs you actually want to debug; each `<slug>` must match a key in [`source/songbooks.json`](source/songbooks.json) (or `resources` in [`source/resources.json`](source/resources.json)), and the `../../<repo>` path assumes the checkout lives next to the project root (`./shared` is one level below it).

> No CLI flags are needed: phase 1 generates `shared/pnpm-workspace.yaml`, which makes `./shared` its own workspace root (so links stay contained and don't install into the project root) and sets `blockExoticSubdeps: false` (so pnpm 11 allows each songbook's git-URL sub-dependency, `songbook-md-json-parser`). If you link before ever running phase 1, create that file first.

After linking, re-run only phase 2 to rebuild + copy from the linked packages:

```sh
pnpm run install:post-fetch
```

To unlink and go back to the fetched git versions, re-run phase 1:

```sh
pnpm run install:fetch
```

## Environment variables

All runtime config is exposed via `NEXT_PUBLIC_*` variables, consumed by the Next.js build. Locally they are loaded from `env/.env.dev` / `env/.env.prod` via `env-cmd` (see `build:test` / `build:prod`). In CI they are injected directly by the workflow (see below).

| Variable | Required by | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_ENV` | build | `development` or `production` — toggles env-specific behavior. |
| `NEXT_PUBLIC_ORIGIN` | build | Canonical site origin, e.g. `https://kirtan.site/`. Used for sitemap / metadata / share URLs. |
| `NEXT_PUBLIC_G_ID` | build (prod) | Google Analytics measurement ID. |
| `NEXT_PUBLIC_SEARCH_ACCOUNT_ID` | build | Search provider account ID. |
| `NEXT_PUBLIC_SEARCH_API_KEY` | build | Search provider API key. |

Example [env/.env.prod](env/.env.prod):
```
NEXT_PUBLIC_ENV=production
NEXT_PUBLIC_ORIGIN=https://kirtan.site/
NEXT_PUBLIC_G_ID="G_ID"
NEXT_PUBLIC_SEARCH_ACCOUNT_ID="SEARCH_ACCOUNT_ID"
NEXT_PUBLIC_SEARCH_API_KEY="SEARCH_API_KEY"
```

## Deployment (GitHub Actions)

> For the initial GitHub Pages / variables setup steps in the GitHub UI, see [PAGES-DEPLOY.md](PAGES-DEPLOY.md).

The [.github/workflows/build_and_deploy.yml](.github/workflows/build_and_deploy.yml) workflow is triggered manually (`workflow_dispatch`) and does:

1. Checkout the repo.
2. Install pnpm (`pnpm/action-setup@v4`).
3. Set up Node.js (v23) with `cache: 'pnpm'` (root `pnpm-lock.yaml`).
4. `pnpm install --frozen-lockfile` — root dependencies.
5. `pnpm run install:fetch` — phase 1 (also refreshes `telegraph-pages.json` and all songbook packages from their git repos).
6. `pnpm run install:post-fetch` — phase 2 (build + copy jsons).
7. `pnpm run validation`.
8. `pnpm test` — unit, data and component tests.
9. `pnpm run build` — with `NEXT_PUBLIC_*` env vars injected from GitHub Actions **repository variables** (see below).
10. `pnpm run test:build:check` on `./out` (`KIRTAN_BUILD_DIR=out`, same env vars as the build).
11. Deploy `./out` to the `gh-pages` branch via `JamesIves/github-pages-deploy-action@v4`.

A failing test stops the deploy. Browser tests are not part of deploy.

### Tests on GitHub

[.github/workflows/test.yml](.github/workflows/test.yml) runs on every push and pull request:

- `check` — data steps → `validation` → `type-check` → `lint` → `test:coverage` (coverage uploaded as an artifact).
- `e2e` — data steps → `test:build` → `test:e2e` (Playwright browsers cached; report and traces uploaded on failure).

### Required GitHub Actions configuration

Managed under repo Settings → **Secrets and variables → Actions**.

**Repository variables** (Variables tab — plain, non-sensitive values):
- `NEXT_PUBLIC_ENV`
- `NEXT_PUBLIC_ORIGIN`
- `NEXT_PUBLIC_G_ID`
- `NEXT_PUBLIC_SEARCH_ACCOUNT_ID`
- `NEXT_PUBLIC_SEARCH_API_KEY`

**Secrets:** none. The deploy step pushes the built site to the `gh-pages` branch with the workflow's built-in `GITHUB_TOKEN`; the job grants it `contents: write` in `build_and_deploy.yml`. GitHub creates this token for each run, so there is nothing to set up and nothing that expires.

> The `env/.env.*` files are **not** used by CI — the workflow injects env vars directly, so CI values are controlled entirely through the GitHub UI.
