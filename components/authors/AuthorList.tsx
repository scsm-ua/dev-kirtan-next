import '@/components/contents/ContentItem.scss';
import './AuthorList.scss';
import { translate } from '@/other/i18n';
import { getAuthorPath } from '@/other/paths';

import type { TAuthorRow } from '@/types/pageData';

/**/
type Props = {
  bookId: string;
  /** Authors that have a page. */
  authors: Array<TAuthorRow>;
};

/**
 * Authors of the book, with the look of the rows of the contents
 * (`ContentItem`): the name, the number of songs where the contents have the
 * page number, and a chevron. A row opens the page of the author.
 */
function AuthorList({ authors, bookId }: Props) {
  return (
    <ul className="AuthorList">
      {authors.map(({ count, id, name }) => (
        <li className="ContentItem" key={id}>
          <a className="ContentItem__link" href={getAuthorPath(bookId, id)}>
            <div className="ContentItem__title">{name}</div>
          </a>

          <div className="ContentItem__info">
            <span className="ContentItem__page" title={translate(bookId, 'BOOK_LIST_PAGE.SONG_COUNT')}>
              {count}
            </span>
          </div>

          <div className="ContentItem__suffix">
            <div className="ContentItem__icon icon-chevron-right" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/**/
export default AuthorList;
