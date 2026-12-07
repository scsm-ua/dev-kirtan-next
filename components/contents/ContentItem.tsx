'use client';
import classnames from 'classnames';

import './ContentItem.scss';
import PlayerButton from '@/components/player/PlayerButton';
import { useIsOnline } from '@/other/hooks/useIsOnline';
import { getSongPathWithPage } from '@/other/paths';
import { translate } from '@/other/i18n';

import type { TRowTrack } from '@/components/contents/getRowTracks';
import type { TListItem } from '@/types/common';

/**/
type Props = {
  bookId: string;
  item: TListItem;
  /** The first recording of the song: the row gets a play button. */
  track?: TRowTrack;
};

/**
 * A row of a song list. The link holds the title and covers the whole row
 * (`ContentItem__link::after`); the play button is not inside the link, it
 * lies above it.
 */
function ContentItem({ bookId, item, track }: Props) {
  const isOnline = useIsOnline();
  const { has, page, title } = item;
  const cls = (classnames as any)(
    'ContentItem__title',
    has?.translation === false && 'ContentItem__title--normal'
  );

  const _pages = Array.isArray(page) ? page.join(', ') : page;

  const href = getSongPathWithPage(bookId, item);

  return (
    <li className="ContentItem">
      <a href={href} className="ContentItem__link">
        <div className={cls}>{title}</div>
      </a>

      <div className="ContentItem__info">
        {track && (
          <PlayerButton
            alias={track.isAlias}
            className="ContentItem__embed"
            disabled={!isOnline}
            source={{ url: track.url }}
            subtitle={track.singer}
            title={title}
            trackInfo={{ bookId, pageType: 'playlist', singer: track.singer, title }}
          />
        )}
        {_pages && (
          <span
            className="ContentItem__page"
            title={translate(bookId, 'SONG_PAGE.PAGE_IN_PAPER_SONGBOOK')}
          >
            {_pages}
          </span>
        )}
      </div>

      <div className="ContentItem__suffix">
        <div className="ContentItem__icon icon-chevron-right" />
      </div>
    </li>
  );
}

/**/
export default ContentItem;
