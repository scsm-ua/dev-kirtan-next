const Ajv = require('ajv');
const chalk = require('chalk');
const { AUTHORS_VALIDATION_SCHEMA } = require('./validationSchema');

/**
 * Shape of `source/authors.json`, and one name of an author per book: a book
 * spells an author in one way. Whether the pairs match the books is a matter
 * of `scripts/createAuthorsMap.js` and the tests.
 * @param slugs {Array<string>} - book ids a pair may name.
 * @param authors {Object}
 */
function validateAuthors(slugs, authors) {
	const [[pattern, pairs]] = Object.entries(AUTHORS_VALIDATION_SCHEMA.patternProperties);
	
	const validate = new Ajv().compile({
		...AUTHORS_VALIDATION_SCHEMA,
		patternProperties: {
			[pattern]: { ...pairs, items: { ...pairs.items, propertyNames: { enum: slugs } } }
		}
	});
	
	if (!validate(authors)) {
		console.error(chalk.bgRedBright.bold('Validation error: Wrong slug, book or name in the authors.json!'));
		console.error(validate.errors);
		console.error(chalk.bgRedBright('^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^'));
		process.exit(1);
	}
	
	const twice = findSecondNames(authors);
	
	if (twice.length) {
		console.error(chalk.bgRedBright.bold('Validation error: A book has two names of one author in the authors.json!'));
		console.error(twice);
		console.error('A book spells an author in one way: fix the name in the songbook, then leave one pair.');
		console.error(chalk.bgRedBright('^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^'));
		process.exit(1);
	}
}

/**
 * The authors that have more than one name for a book.
 * @param authors {Object<string, Array<Object<string, string>>>}
 * @returns {Array<{ slug: string, bookId: string, names: Array<string> }>}
 */
function findSecondNames(authors) {
	const found = [];
	
	for (const [slug, pairs] of Object.entries(authors)) {
		const names = new Map(); // Book id → names of the author in that book.
		
		for (const pair of pairs) {
			for (const [bookId, name] of Object.entries(pair)) {
				names.set(bookId, [...(names.get(bookId) || []), name]);
			}
		}
		
		for (const [bookId, list] of names) {
			if (list.length > 1) found.push({ slug, bookId, names: list });
		}
	}
	
	return found;
}

/**/
module.exports = { validateAuthors };
