import './AuthorHeader.scss';
import { translate } from '@/other/i18n';
import { getSongbookPagePath, SONGBOOK_PAGE } from '@/other/paths';

/**/
type Props = {
  bookId: string;
  name: string;
};

/**
 * Top of an author page: the way back to all authors and the name (the `<h1>`
 * of the page).
 */
function AuthorHeader({ bookId, name }: Props) {
  return (
    <header className="AuthorHeader">
      <a className="AuthorHeader__all" href={getSongbookPagePath(bookId, SONGBOOK_PAGE.AUTHORS)}>
        <span aria-hidden className="AuthorHeader__back icon-chevron-right" />
        <span className="AuthorHeader__allText">{translate(bookId, 'AUTHOR_PAGE.ALL_AUTHORS')}</span>
      </a>

      <h1 className="AuthorHeader__name">{name}</h1>
    </header>
  );
}

/**/
export default AuthorHeader;
