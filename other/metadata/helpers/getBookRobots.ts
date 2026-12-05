import { getBookDescriptionById } from '@/lib/books';
import { ROBOTS } from '@/other/metadata/helpers/constants';

/**
 * Robots of a page: `noindex, follow` for every page of a hidden book and for
 * a page that asks for it with `noindex`.
 */
export function getBookRobots(bookId: string, noindex = false) {
  const index = ROBOTS.index && !noindex && !getBookDescriptionById(bookId).hidden;

  return {
    ...ROBOTS,
    index,
    googleBot: { ...ROBOTS.googleBot, index }
  };
}
