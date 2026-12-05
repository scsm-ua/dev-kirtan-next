/**
 * Offline script. Keeps `source/authors.json` in step with the books: the
 * mapping between the slug of an author (the id of the author page, the same
 * in every book) and the way each book writes the name:
 *   { [slug]: [{ [bookId]: name }, ...] }
 * The file is committed and edited by hand: to join two entries, move the
 * pairs of one under the slug of the other. A run keeps every pair that is
 * still in use where it is, adds the names that have no pair and removes the
 * pairs no book uses. It never renames a slug: a slug is a public URL.
 * Books with the `no_authors_page` setting are left out.
 * Requires `scripts/processSrc.js` to have been run (reads `source/books`).
 */
const chalk = require('chalk');
const deburr = require('lodash.deburr');
const fs = require('node:fs');
const path = require('node:path');

const { stripMarks } = require('./compareHelpers');
const { CONST } = require('./constants');
const { readFile, writeFile } = require('./ioHelpers');

// The same name as the authors file of a book, in another folder.
const OUTPUT_FILE = CONST.FILES.AUTHORS;

/** Why an added pair needs a look by a developer. */
const LOOK = {
	CYRILLIC: 'the slug is made from a Cyrillic name',
	NO_SLUG: 'no slug can be made from the name',
	SLUG_TAKEN: 'the slug existed with other spellings',
	VOTES: 'the songs point to different authors'
};

/**
 * Share of the votes the first author needs: `CLEAR` to take the name without
 * a look, more than `ENOUGH` to take it at all.
 */
const VOTES_SHARE = { CLEAR: 0.8, ENOUGH: 0.5 };

/** Base letters only: marks are stripped before the lookup. */
const CYRILLIC_TO_LATIN = {
	а: 'a', б: 'b', в: 'v', г: 'g', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z',
	и: 'i', і: 'i', ї: 'yi', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
	с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
	ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya'
};

/**
 * @typedef {{ [slug: string]: Array<{ [bookId: string]: string }> }} AuthorsMap
 */

/**
 * @typedef {Object} BookAuthors
 * @property {string} bookId
 * @property {Array<{ name: string, songs: Array<string> }>} authors - named
 *   authors of the book with the slugs of their songs.
 */

/**
 * @typedef {Object} AuthorPair
 * @property {string} slug
 * @property {string} bookId
 * @property {string} name
 * @property {string} [look] - set when the pair needs a look, see `LOOK`.
 */

/**
 * Plain Latin slug of a name: `Śrīla Rūpa Goswāmī` → `srila-rupa-goswami`,
 * `Ш́рӣла Рӯпа Госва̄мӣ` → `shrila-rupa-gosvami`.
 * @param name {string}
 * @returns {string}
 */
function slugify(name) {
	// `й` and `ё` are letters of their own: keep them from losing the mark.
	const plain = stripMarks(deburr(name.normalize('NFC').toLowerCase().replace(/й/g, 'y').replace(/ё/g, 'yo')));

	return Array.from(plain, (char) => CYRILLIC_TO_LATIN[char] ?? char)
		.join('')
		.replace(/['\u2018\u2019\u02bc]/g, '') // An apostrophe is inside a word: `А̄ча̄рʼя`.
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

/**
 * @param name {string}
 * @returns {boolean}
 */
function isCyrillic(name) {
	return /[\u0400-\u04ff]/.test(name);
}

/**
 * The mapping after a run over the current books. Pure: `current` is not changed.
 * @param current {AuthorsMap} - the file as it is.
 * @param books {Array<BookAuthors>} - in site order.
 * @returns {{ map: AuthorsMap, added: Array<AuthorPair>, removed: Array<AuthorPair>, skipped: Array<AuthorPair> }}
 */
function updateAuthorsMap(current, books) {
	const songsOf = new Map(); // `pairKey` → slugs of the songs.
	books.forEach(({ bookId, authors }) => {
		authors.forEach(({ name, songs }) => songsOf.set(pairKey(bookId, name), songs));
	});

	const map = {};
	const added = [];
	const removed = [];
	const skipped = [];

	const paired = new Set(); // `pairKey` of every pair of the map.
	const owners = new Map(); // Song slug → [{ bookId, slug of the author }].
	const spellings = new Map(); // Plain spelling of a name → slugs that have it.

	const addPair = (slug, bookId, name) => {
		(map[slug] ||= []).push({ [bookId]: name });
		paired.add(pairKey(bookId, name));

		const plain = slugify(name);
		if (!spellings.has(plain)) spellings.set(plain, new Set());
		spellings.get(plain).add(slug);

		songsOf.get(pairKey(bookId, name)).forEach((song) => {
			if (!owners.has(song)) owners.set(song, []);
			owners.get(song).push({ bookId, slug });
		});
	};

	// 1. Pairs of the file: kept where they are while a book uses them.
	Object.entries(current).forEach(([slug, pairs]) => {
		pairs.forEach((pair) => {
			Object.entries(pair).forEach(([bookId, name]) => {
				if (songsOf.has(pairKey(bookId, name))) return addPair(slug, bookId, name);
				removed.push({ slug, bookId, name });
			});
		});
	});

	// 2. Names without a pair, book by book: a later book sees the pairs of the earlier ones.
	books.forEach(({ bookId, authors }) => {
		authors.forEach(({ name, songs }) => {
			if (paired.has(pairKey(bookId, name))) return;

			const place = findPlace(name, getVotes(songs, bookId, owners), spellings, map);
			if (!place.slug) return skipped.push({ slug: '', bookId, name, look: LOOK.NO_SLUG });

			addPair(place.slug, bookId, name);
			added.push({ slug: place.slug, bookId, name, ...(place.look && { look: place.look }) });
		});
	});

	return { map, added, removed, skipped };
}

/**
 * Where a name without a pair goes:
 *   1. to the author that already has the same plain spelling;
 *   2. to the author that the other books give to most of its songs
 *      (see `VOTES_SHARE`);
 *   3. to the slug made from the name, which is new as a rule.
 * @param name {string}
 * @param votes {Array<[string, number]>} - see `getVotes`.
 * @param spellings {Map<string, Set<string>>}
 * @param map {AuthorsMap}
 * @returns {{ slug: string, look?: string }}
 */
function findPlace(name, votes, spellings, map) {
	const plain = slugify(name);
	const sameSpelling = Array.from(spellings.get(plain) || []);
	if (sameSpelling.length === 1) return { slug: sameSpelling[0] };

	const total = votes.reduce((sum, [, count]) => sum + count, 0);
	const [winner, winnerCount] = votes[0] || [];
	const told = votes.map(([slug, count]) => `${slug} ${count}`).join(', ');

	if (winner && winnerCount >= total * VOTES_SHARE.CLEAR) return { slug: winner };
	if (winner && winnerCount > total * VOTES_SHARE.ENOUGH) return { slug: winner, look: `${LOOK.VOTES}: ${told}` };
	if (winner) return { slug: plain, look: `${LOOK.VOTES}: ${told}` };

	// The slug is in the file under other spellings (a hand edit): the name goes there.
	if (map[plain]) return { slug: plain, look: LOOK.SLUG_TAKEN };

	return { slug: plain, ...(isCyrillic(name) && { look: LOOK.CYRILLIC }) };
}

/**
 * The authors that the other books give to the same songs: one vote per song
 * and book.
 * @param songs {Array<string>}
 * @param bookId {string} - the book of the songs: its own pairs do not vote.
 * @param owners {Map<string, Array<{ bookId: string, slug: string }>>}
 * @returns {Array<[string, number]>} - [author slug, votes], most votes first.
 */
function getVotes(songs, bookId, owners) {
	const votes = new Map();

	songs.forEach((song) => {
		(owners.get(song) || [])
			.filter((owner) => owner.bookId !== bookId)
			.forEach(({ slug }) => votes.set(slug, (votes.get(slug) || 0) + 1));
	});

	return Array.from(votes).sort((a, b) => b[1] - a[1]);
}

/**
 * @param bookId {string}
 * @param name {string}
 * @returns {string}
 */
function pairKey(bookId, name) {
	return `${bookId}\n${name}`;
}

/**
 * One pair per line, so that moving a pair is moving a line.
 * @param map {AuthorsMap}
 * @returns {string}
 */
function stringifyAuthorsMap(map) {
	const entries = Object.entries(map).map(([slug, pairs]) => {
		const lines = pairs.flatMap((pair) =>
			Object.entries(pair).map(([bookId, name]) => `    { ${JSON.stringify(bookId)}: ${JSON.stringify(name)} }`)
		);

		return `  ${JSON.stringify(slug)}: [\n${lines.join(',\n')}\n  ]`;
	});

	return entries.length ? `{\n${entries.join(',\n')}\n}\n` : '{}\n';
}

/**
 * Named authors of every book that has author pages, in site order.
 * @param booksDir {string} - `source/books`.
 * @returns {Array<BookAuthors>}
 */
function readBookAuthors(booksDir) {
	const booksMap = readFile(booksDir, CONST.FILES.SONGBOOKS);

	return Object.keys(booksMap)
		.filter((bookId) => !booksMap[bookId].no_authors_page)
		.map((bookId) => ({
			bookId,
			authors: readFile(path.join(booksDir, bookId), CONST.FILES.AUTHORS)
				.filter((group) => group.name)
				.map((group) => ({ name: group.name, songs: group.items.map((item) => item.id) }))
		}));
}

/**
 * @param sourceDir {string} - folder of `authors.json`; `books/` is inside it.
 */
function createAuthorsMap(sourceDir) {
	const books = readBookAuthors(path.join(sourceDir, path.basename(CONST.FOLDER.SRC_OUTPUT)));
	const current = fs.existsSync(path.join(sourceDir, OUTPUT_FILE)) ? readFile(sourceDir, OUTPUT_FILE) : {};
	const result = updateAuthorsMap(current, books);

	writeFile(sourceDir, OUTPUT_FILE, stringifyAuthorsMap(result.map));
	report(result, books.length);
}

/**
 * @param result {ReturnType<typeof updateAuthorsMap>}
 * @param bookCount {number}
 */
function report({ map, added, removed, skipped }, bookCount) {
	const line = ({ slug, bookId, name }) => `  ${slug || '?'}  ←  ${bookId}: ${name}`;
	const look = [...added, ...skipped].filter((pair) => pair.look);
	const pairCount = Object.values(map).reduce((sum, pairs) => sum + pairs.length, 0);

	if (added.length) {
		console.log(chalk.green(`Added ${added.length}:`));
		added.forEach((pair) => console.log(line(pair)));
	}

	if (removed.length) {
		console.log(chalk.yellow(`Removed ${removed.length} (no book has the name):`));
		removed.forEach((pair) => console.log(line(pair)));
	}

	if (look.length) {
		console.log(chalk.bgYellow.bold(`Needs a look: ${look.length}`));
		look.forEach((pair) => console.log(`${line(pair)}\n      ${pair.look}`));
	}

	console.log(
		chalk.green(
			`${Object.keys(map).length} authors, ${pairCount} names from ${bookCount} books -> ${CONST.FOLDER.SRC_ROOT}/${OUTPUT_FILE}`
		)
	);
}

/**/
if (require.main === module) {
	createAuthorsMap(path.resolve(__dirname, '..', CONST.FOLDER.SRC_ROOT));
}

/**/
module.exports = {
	LOOK,
	createAuthorsMap,
	readBookAuthors,
	slugify,
	stringifyAuthorsMap,
	updateAuthorsMap
};
