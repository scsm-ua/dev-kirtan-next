'use client';

import './PrevNextNav.scss';
import PrevNextLink from '@/components/song/PrevNextNav/PrevNextLink';
import { SwipeNav } from '@/components/song/PrevNextNav/SwipeNav';
import { usePageQuery } from '@/other/hooks/usePageQuery';

import type { TNavItem, TNavItems, TNavItemsMap } from '@/types/song';

/**/
type Props = {
  navMap: TNavItemsMap;
};

/**
 *
 */
function PrevNextNav({ navMap }: Props) {
  const pageQuery = usePageQuery();

  // The static HTML has no query: it links to the neighbours of the first
  // listing, so crawlers can walk from song to song. `?p=` applies after hydration.
  const prevNext: TNavItems = (pageQuery && navMap[pageQuery]) || Object.values(navMap)[0] || { prev: undefined, next: undefined };

  return (
    <nav aria-label="Previous / next song" className="PrevNextNav">
      <div className="PrevNextNav__container">
        <div className="PrevNextNav__content">
          <PrevNextLink dir="prev" item={prevNext.prev as TNavItem} />
          <PrevNextLink dir="next" item={prevNext.next as TNavItem} />
        </div>
      </div>

      <SwipeNav prevNext={prevNext} />
    </nav>
  );
}

/**/
export default PrevNextNav;
