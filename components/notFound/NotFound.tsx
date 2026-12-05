'use client';
import { useEffect, useState } from 'react';

import './NotFoundPage.scss';

import { DEFAULT_LANGUAGE, translate } from '@/other/i18n';
import Layout from '@/components/common/Layout/Layout';
import { getPageTitle } from '@/other/metadata/helpers/getPageTitle';
import { getSongbookPagePath, SONGBOOK_PAGE } from '@/other/paths';
import { PREFERENCES } from '@/other/constants';
import SongBookItem from '@/components/song/OtherTranslations/SongBookItem';

import type { TBookDescription } from '@/types/book';

/**/
type Props = {
  booksMap: Record<string, TBookDescription>;
};

/**
 *
 */
function getBookId(booksMap: Props['booksMap']): string {
  const candidates = [
    location.pathname.split('/')[1],
    localStorage.getItem(PREFERENCES.PREFERRED_BOOK_ID),
    (navigator.language || Intl.DateTimeFormat().resolvedOptions().locale)?.slice(0, 2)
  ];

  return candidates.find((id) => id && booksMap[id]) ?? DEFAULT_LANGUAGE;
}

/**
 * Check if user is attempting to open the old site href (they'd end with `.html`).
 * If we have the new version of the page (`.html` free), redirect them. If no -- just
 * display the 404 page.
 */
async function checkOldPath(): Promise<true | void> {
  if (!window.location.pathname.endsWith('.html')) return;

  const url = window.location.pathname.split('.')[0];

  const resp = await fetch(url, { method: 'HEAD' });

  if (resp.ok) {
    window.location.href = url;
    return true;
  }
}

/**
 * Set on `<html>` before the first paint on an old `.html` address; CSS hides
 * the page while `checkOldPath` looks for the new address, so the 404 text does
 * not flash before a redirect.
 */
export const NOT_FOUND_PENDING_ATTR = 'data-not-found-pending';

/** The pending mark is dropped after this time even when the app did not start. */
const PENDING_MAX_MS = 5000;

/** Inline script of the `<head>`: it cannot import anything, so it gets its values as data. */
const PENDING_SCRIPT =
  `(function(a,m){try{if(/\\.html$/.test(location.pathname)){var h=document.documentElement;` +
  `h.setAttribute(a,'');setTimeout(function(){h.removeAttribute(a)},m)}}catch(e){}})` +
  `(${JSON.stringify(NOT_FOUND_PENDING_ATTR)},${PENDING_MAX_MS});`;

/**
 * The 404 page. There is one `404.html` for the whole site, so its static HTML
 * speaks for the default book: a document with `<html lang>`, the message as
 * the `<h1>` and the list of songbooks. In the browser it then switches to the
 * book of the reader (`getBookId`) and sets the title in its language.
 */
function NotFound({ booksMap }: Props) {
  const [bookId, setBookId] = useState<string>(DEFAULT_LANGUAGE);

  useEffect(() => {
    const show = () => {
      setBookId(getBookId(booksMap));
      document.documentElement.removeAttribute(NOT_FOUND_PENDING_ATTR);
    };

    // The check failed (offline, a server error): there is no new address to go to.
    checkOldPath().then((hasOldPath) => hasOldPath || show(), show);
  }, [booksMap]);

  useEffect(() => {
    document.title = getPageTitle(translate(bookId, 'NOT_FOUND_PAGE.TITLE'));
  }, [bookId]);

  const bookList = Object.values(booksMap).sort(
    (a, b) => Number(b.slug === bookId) - Number(a.slug === bookId)
  );

  return (
    <Layout
      bookId={bookId}
      className="NotFoundPage"
      head={<script dangerouslySetInnerHTML={{ __html: PENDING_SCRIPT }} />}
    >
      <div className="Main__container IndexPage__container">
        <div className="Main__content IndexPage__content">
          <header className="NotFoundPage__header">
            <h1 className="NotFoundPage__title">
              {translate(bookId, 'NOT_FOUND_PAGE.TITLE')}
            </h1>

            <div className="NotFoundPage__text">
              {translate(bookId, 'NOT_FOUND_PAGE.TEXT')}
            </div>
          </header>

          <div className="NotFoundPage__main">
            <ul className="NotFoundPage__list">
              {bookList.map((description: TBookDescription) => {
                const href = getSongbookPagePath(
                  description.slug,
                  SONGBOOK_PAGE.A_Z
                );

                return (
                  <SongBookItem
                    description={description}
                    href={href}
                    key={description.slug}
                  />
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </Layout>
  );
}

/**/
export default NotFound;
