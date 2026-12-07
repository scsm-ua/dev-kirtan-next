import '@/styles/index-page.scss';

import AuthorList from '@/components/authors/AuthorList';
import BookDescription from '@/components/common/BookDescription/BookDescription';
import { translate } from '@/other/i18n';

import type { TViewProps } from '@/components/app/views/types';

/**
 * All authors of a book: a row per author that has a page; the songs are
 * listed on that page. An author without a page (a book with
 * `no_authors_page`) is not shown. The songs without an author have a page of
 * their own (`/authors/unknown/`, Shift+A).
 */
function AuthorsView({ extras, page }: TViewProps<'authors'>) {
  const { authors, book } = page.data;
  const { bookId } = page.route;

  return (
    <div className="Main__container Authors">
      <div className="IndexPage__title">
        <BookDescription bookDescription={book} />
      </div>

      <div className="Main__content">
        <h1 className="IndexPage__heading">{translate(bookId, 'AUTHORS_PAGE.LINK_FULL_TITLE')}</h1>

        <AuthorList authors={authors} bookId={bookId} />
      </div>

      {extras}
    </div>
  );
}

/**/
export default AuthorsView;
