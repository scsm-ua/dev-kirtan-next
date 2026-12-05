'use client';
/* eslint-disable @next/next/no-img-element */

import './BookCard.scss';
import CacheLed from '@/components/common/CacheStatus/CacheLed';
import { displayVersionInfo } from '@/other/displayVersion';
import { getBookLangLabel } from '@/other/helpers';
import { getSongbookPagePath, SONGBOOK_PAGE } from '@/other/paths';
import { PATH } from '@/other/constants';
import { saveBookChoice } from '@/other/userPreferrences';
import { translate } from '@/other/i18n';
import {
  useBookCacheState,
  useIsBookReachable
} from '@/other/hooks/useCacheStatus';

import type { TBookDescription } from '@/types/book';

/**/
type Props = {
  bookDescription: TBookDescription;
  // 'high': the first card of the list, its banner is the LCP element of the page.
  // 'lazy': a card below the first screen. Nothing: the browser default.
  imageLoading?: 'high' | 'lazy';
  showHidden?: boolean;
};

// The size of a banner file at 1x (`public/images/cover/banner-<slug>.jpg`).
const BANNER_WIDTH = 320;
const BANNER_HEIGHT = 190;

/**/
displayVersionInfo();

/**
 *
 */
function BookCard({
  bookDescription,
  imageLoading,
  showHidden = false
}: Props) {
  const { hidden, slug, songsCount, subtitle, title } = bookDescription;
  const isCached = useBookCacheState(slug) === 'cached';
  // Offline and not cached: greyed out, not a link.
  const isDisabled = !useIsBookReachable()(slug);
  if (hidden && !showHidden) return null;

  const handleClick = () => {
    if (!isDisabled) saveBookChoice(slug);
  };
  const href = getSongbookPagePath(slug, SONGBOOK_PAGE.A_Z);

  const src = PATH.IMG.COVER + 'banner-' + slug + '.jpg';
  const srcSet =
    PATH.IMG.COVER +
    'banner-' +
    slug +
    '.jpg 1x,' +
    PATH.IMG.COVER +
    'banner-' +
    slug +
    '@2.jpg 2x';

  const content = (
    <>
      <div className="BookCard__box">
        <img
          alt=""
          className="BookCard__image"
          fetchPriority={imageLoading === 'high' ? 'high' : undefined}
          height={BANNER_HEIGHT}
          loading={imageLoading === 'lazy' ? 'lazy' : undefined}
          src={src}
          srcSet={srcSet}
          width={BANNER_WIDTH}
        />
        <span className="BookCard__lang">{getBookLangLabel(slug)}</span>
      </div>

      <div className="BookCard__info">
        <div className="BookCard__title">{title}</div>
        <div className="ellipsis BookCard__subtitle">{subtitle}</div>

        <div className="BookCard__count">
          {songsCount} {translate(slug, 'BOOK_LIST_PAGE.SONG_COUNT')}
        </div>
      </div>

      {isCached && (
        <span className="BookCard__cached">
          <CacheLed
            label={translate(slug, 'OFFLINE.AVAILABLE')}
            state="cached"
          />
        </span>
      )}
    </>
  );

  return (
    <li
      className={isDisabled ? 'BookCard BookCard--disabled' : 'BookCard'}
      onClick={handleClick}
    >
      <div className="BookCard__container">
        <div className="BookCard__ratio app-fixed-ratio-container">
          <div className="app-fixed-ratio-content">
            {isDisabled ? (
              <div aria-disabled="true" className="BookCard__link">
                {content}
              </div>
            ) : (
              <a className="BookCard__link" href={href}>
                {content}
              </a>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

/**/
export default BookCard;
