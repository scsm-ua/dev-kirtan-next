import '@/components/contents/ContentItem.scss';
import './AuthorList.scss';
import { translate } from '@/other/i18n';
import { getAuthorPath } from '@/other/paths';

import type { TContentGroup } from '@/types/common';

/**/
type Props = {
  bookId: string;
  /** Authors that have a page (`authorId`). */
  authors: Array<TContentGroup>;
};

/**
 * Authors of the book, with the look of the rows of the contents
 * (`ContentItem`): the name, the number of songs where the contents have the
 * page number, and a chevron. A row opens the page of the author. A book
 * spells an author in one way, so a group is an author: one row.
 */
function AuthorList({ authors, bookId }: Props) {
  return (
    <ul className="AuthorList">
      {authors.map(({ authorId, items, name }) => (
        <li className="ContentItem" key={authorId}>
          <a className="ContentItem__link" href={getAuthorPath(bookId, authorId)}>
            <div className="ContentItem__box">
              <div className="ContentItem__title">{name}</div>

              <div className="ContentItem__info">
                <span className="ContentItem__page" title={translate(bookId, 'BOOK_LIST_PAGE.SONG_COUNT')}>
                  {items.length}
                </span>
              </div>
            </div>

            <div className="ContentItem__suffix">
              <div className="ContentItem__icon icon-chevron-right" />
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}

/**/
export default AuthorList;
