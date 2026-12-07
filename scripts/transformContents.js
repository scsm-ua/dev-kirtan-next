const path = require('node:path');
const { CONST } = require('./constants');
const { sortSingers } = require('../other/sortSingers');
const { readFile, writeFile } = require('./ioHelpers');
const { findResourceImages } = require('./resourceImageUrls');

/**
 * @param targetDir {string} - directory of the songbook.
 * @param resourceMap {ResourceMap}
 * @param options {Object}
 * @param options.audioTitleFilter {Array<string> | null} - person ids to keep
 *   (`audio.filter.by_title` in source/songbooks.json); null keeps all audio.
 * @param options.language {string} - book language key, picks the singer name.
 */
function transformContents(targetDir, resourceMap, options = {}) {
  /** @type {Set<string>} */
  const images = new Set();
  const input = transform(
    readFile(targetDir, CONST.FILES.CONTENTS),
    resourceMap,
    targetDir,
    options,
    images
  );

  const output = JSON.stringify(input, null, 2);
  writeFile(targetDir, CONST.FILES.CONTENTS, output);
  writeFile(
    targetDir,
    CONST.FILES.CONTENT_IMAGES,
    JSON.stringify([...images].sort(), null, 2)
  );
}

/**
 * @param groups {Array<RawContentGroup>}
 * @param resourceMap {ResourceMap}
 * @param targetDir {string} - directory of the songbook.
 * @param options {Object}
 * @param options.audioTitleFilter {Array<string> | null}
 * @param options.language {string}
 * @param images {Set<string>} - collects the public paths of the book's resource images.
 * @return {Array<ContentGroup>}
 */
function transform(groups, resourceMap, targetDir, options, images) {
  const pageIdxDict = getherPageIdxDict(groups, targetDir);

  // Per-book: detects a song's repeat occurrence to pick its second page number.
  /** @type {Set<string>} */
  const seenSongIds = new Set();

  let itemIdx = 0;
  const result = groups.map((group) => {
    return {
      name: group.name,
      items: group.items.map((item) => {
				const itemDir = getItemDir(targetDir, item);
				/** @type {RawSong} */
				const rawSong = readFile(itemDir, `${item.id}.json`);
				const resources = mapResources(
					resourceMap[item.id],
					options.audioTitleFilter || null,
					options.language
				);
	
				/** @type {Song} */
				const song = { ...rawSong, resources };

				applyPageIdxDict(song, itemIdx, pageIdxDict);
				getItemImages(song, getItemType(item)).forEach((src) => images.add(src));
				itemIdx++;
	
				writeFile(
					itemDir,
					`${item.id}.json`,
					JSON.stringify(song, null, 2)
				);
				
				try {
					return mapItem(item, song, seenSongIds);
				} catch (e) {
					e.message = `${e.message} (item id: "${item.id}", title: "${item.title}", file: ${itemDir}/${item.id}.json, rawSong ${rawSong ? 'loaded' : 'is undefined - file read/parse failed'})`;
					throw e;
				}
			})
    };
  });

  findSplitDuplicates(result.flatMap((group) => group.items)).forEach((item) => {
    console.warn(
      `Duplicated "${item.id}" (page ${item.page}) is listed apart from its repeat: prev/next skips the first listing. Give the listings different page numbers.`
    );
  });

  return result;
}

/**
 * Prev/next navigation skips a listing that has a later listing with the same
 * id and page (lib/song.ts, `getNavSongs`). That is fine when the listings
 * follow each other or a block of songs is repeated: then the repeat of the
 * first skipped item of a run comes right after the run. Returns the skipped
 * items of the runs where it does not.
 * @param items {Array<{ id: string, page: * }>} - flat contents items.
 * @return {Array<{ id: string, page: * }>}
 */
function findSplitDuplicates(items) {
  const key = (item) => `${item.id}\n${item.page ?? ''}`;
  const lastIdx = new Map(items.map((item, idx) => [key(item), idx]));
  const isSkipped = (idx) => lastIdx.get(key(items[idx])) !== idx;

  const split = [];
  let idx = 0;

  while (idx < items.length) {
    if (!isSkipped(idx)) {
      idx++;
      continue;
    }

    let end = idx;
    while (end + 1 < items.length && isSkipped(end + 1)) end++;

    const repeat = items[end + 1];
    if (!repeat || key(repeat) !== key(items[idx])) {
      split.push(...items.slice(idx, end + 1));
    }

    idx = end + 1;
  }

  return split;
}

/**
 * Applies the per-book audio title filter and localizes singer names.
 * @param resource {ResourceObj | void}
 * @param audioTitleFilter {Array<string> | null}
 * @param language {string}
 * @return {SongResource | void}
 */
function mapResources(resource, audioTitleFilter, language) {
  if (!resource) return;

  const { image } = resource;

  const audio = sortSingers(
    (resource.audio || [])
      .filter((a) => !audioTitleFilter || audioTitleFilter.includes(a.personId))
      .map(({ title, ...rest }) => {
        delete rest.personId;
        return { title: title[language] || title.en, ...rest };
      })
  );

  if (!audio.length && !image) return;

  return {
    ...(audio.length ? { audio } : {}),
    ...(image ? { image } : {})
  };
}

/**
 * Public paths of the resource images an item shows: the song's head image
 * and the resources-repo images in the markdown the content loaders localize
 * (song verse translations, page body).
 * @param song {Song}
 * @param type {'song' | 'page'}
 * @return {Array<string>}
 */
function getItemImages(song, type) {
  const texts =
    type === 'page'
      ? [song.body || '']
      : (song.verses || []).flatMap((v) => v.translation || []);

  return [
    ...(song.resources?.image ? [song.resources.image.src] : []),
    ...texts.flatMap(findResourceImages)
  ];
}

/**
 * If any of the item's page values is claimed by 2+ items in the dict,
 * rewrites that value in `song.meta.page` to `${page}/N`, where N is this
 * item's position in `dict[page]`.
 * @param song {Song}
 * @param itemIdx {number}
 * @param dict {{ [page: string]: number[] }}
 */
function applyPageIdxDict(song, itemIdx, dict) {
  if (!song.meta || song.meta.page == null) return;

  const rewrite = (v) => {
    const idxs = dict[String(v)];
    if (!idxs || idxs.length < 2) return v;
    const n = idxs.indexOf(itemIdx);
    if (n === -1) {
      return v;
    } else {
      const result = `${v}/${n + 1}`;
      return result;
    }
  };

  const p = song.meta.page;
  const newPageValue = Array.isArray(p) ? p.map(rewrite) : rewrite(p);
  song.meta = { ...song.meta, page: newPageValue };
}

/**
 * Folder of the item's JSON, taken from its `filepath` (e.g. `songs/x.md`).
 * @param targetDir {string}
 * @param item {RawContentItem}
 * @return {string}
 */
function getItemDir(targetDir, item) {
  return path.join(targetDir, path.dirname(item.filepath));
}

/**
 * Walks contents.json in order and returns a dictionary mapping each page
 * number to the flat item indexes (across all groups) that claim it.
 * Array-page songs contribute the item index under every page they list.
 * @param groups {Array<RawContentGroup>}
 * @param targetDir {string}
 * @return {{ [page: string]: number[] }}
 */
function getherPageIdxDict(groups, targetDir) {
  /** @type {{ [page: string]: number[] }} */
  const dict = {};
  let itemIdx = 0;

  const usedMultipages = {};
  /** @type {{ [page: string]: Set<string> }} */
  const claimedIds = {};

  groups.forEach((group) => {
    group.items.forEach((item) => {
      const rawSong = readFile(getItemDir(targetDir, item), `${item.id}.json`);
      const rawPage = rawSong && rawSong.meta && rawSong.meta.page;

      if (rawPage) {
        const pages = Array.isArray(rawPage) ? rawPage : [rawPage];

        let usePageIdx = 0;

        if (pages.length > 1) {
          usePageIdx = (item.id in usedMultipages ? usedMultipages[item.id] : -1) + 1;
          usedMultipages[item.id] = usePageIdx;
        }

        if (usePageIdx < pages.length) {

          const page = pages[usePageIdx];
  
          if (page) {
            const key = String(page);
            const ids = (claimedIds[key] = claimedIds[key] || new Set());
            // Same song listed twice in contents is not a page collision.
            if (!ids.has(item.id)) {
              ids.add(item.id);
              (dict[key] = dict[key] || []).push(itemIdx);
            }
          }

        } else {
          console.warn(`Not enought page numbers for ${item.id} ${rawPage}`);
        }
      }
      itemIdx++;
    });
  });

  return dict;
}

/**
 * @param meta {RawSongMeta}
 * @param id {string}
 * @param seenSongIds {Set<string>}
 * @return {number}
 */
function getPage(meta, id, seenSongIds) {
  if (!meta) return null;

  if (Array.isArray(meta.page)) {
    if (seenSongIds.has(id)) return meta.page[1];

    seenSongIds.add(id);
    return meta.page[0];
  }

  return meta.page;
}

/**
 * @param meta {RawSongMeta}
 * @return {Array<number>}
 */
function getPages(meta) {
  if (!meta || !meta.page) return [];

  return Array.isArray(meta.page) ? meta.page : [meta.page];
}

/**
 * @param meta {RawSongMeta}
 * @return {Array<string>}
 */
function getAltFirstLines(meta) {
  const alt = meta && meta.alt_first_lines;
  if (!alt) return [];

  return Array.isArray(alt) ? alt : [alt];
}

/**
 * @param item {RawContentItem}
 * @return {'song' | 'page'}
 */
function getItemType(item) {
  return path.dirname(item.filepath) === 'pages' ? 'page' : 'song';
}

/**
 * @param item {RawContentItem}
 * @param song {Song}
 * @param seenSongIds {Set<string>}
 * @return {ContentItem}
 */
function mapItem(item, song, seenSongIds) {
  const altAliasNames = getAltFirstLines(song.meta);

  const hasNoAuthor = song.meta?.['no-author'] === 1;
  const audio = song.resources?.audio?.[0];
  const pages = getPages(song.meta);

  return {
    aliasName: song.meta.first_line,
    ...(altAliasNames.length ? { altAliasNames } : {}),
    author: hasNoAuthor
      ? null
      : song.meta?.author || (song.author && song.author[0]) || null,
    id: item.id,
    page: getPage(song.meta, item.id, seenSongIds),
    // Only for a song on several pages: one page is `page` itself.
    ...(pages.length > 1 ? { pages } : {}),
    title: item.title,
    type: getItemType(item),
    // The first recording, only for a song with audio: the play button of a list row starts it.
    ...(audio ? { audio: { singer: audio.title, url: audio.embed_url } } : {}),
    // Only the rare item without a translation has the mark: check `has?.translation === false`.
    ...(song.meta.translation === 'no' ? { has: { translation: false } } : {})
  };
}

/**/
module.exports = {
  applyPageIdxDict,
  findSplitDuplicates,
  getAltFirstLines,
  getItemImages,
  getItemType,
  getPage,
  getPages,
  mapItem,
  mapResources,
  transformContents
};
