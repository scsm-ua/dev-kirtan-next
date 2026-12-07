import './Contents.scss';
import '@/styles/index-page.scss';

import ContentGroup from '@/components/contents/ContentGroup';
import { getRowTracks } from '@/components/contents/getRowTracks';
import IndexLink from '@/components/common/IndexLink/IndexLink';
import IndexExtraLinks from '@/components/common/IndexLink/IndexExtraLinks';
import { getSongbookPagePath, SONGBOOK_PAGE } from '@/other/paths';
import { translate } from '@/other/i18n';
import { TShortcut } from '@/types/book';
import type { TListGroup } from '@/types/common';

/**/
type Props = {
  bookId: string;
  contents: Array<TListGroup>;
  hasAudio: boolean;
  /** The book has the all-authors page (no `no_authors_page` setting). */
  hasAuthors: boolean;
  shortcuts: Array<TShortcut>;
};

/**
 *
 */
function Contents({ bookId, contents, hasAudio, hasAuthors, shortcuts }: Props) {
  const hasExtraLinks = hasAudio || shortcuts.length > 0;
  // "(hidden)" items are not shown here only; they stay in contents data to keep prev/next navigation order.
  const groups = contents.map((group: TListGroup) => ({
    ...group,
    items: group.items.filter((item) => !item.title.includes('(hidden)'))
  }));
  const rowTracks = getRowTracks(groups.map((group) => group.items));

  return (
    <>
      <h1 className="Contents__title">{translate(bookId, 'CONTENTS_PAGE.LINK_FULL_TITLE')}</h1>

      <ul className="IndexPage__list">
        <IndexLink
          compact={hasExtraLinks}
          href={getSongbookPagePath(bookId, SONGBOOK_PAGE.A_Z)}
          icon="az"
          title={translate(bookId, 'A_Z_PAGE.LINK_FULL_TITLE')}
        />

        <IndexExtraLinks bookId={bookId} hasAudio={hasAudio} shortcuts={shortcuts} />

        {groups.map((group: TListGroup, index: number) => (
          <ContentGroup bookId={bookId} group={group} key={index} rowTracks={rowTracks[index]} />
        ))}

        {hasAuthors && (
          <IndexLink
            href={getSongbookPagePath(bookId, SONGBOOK_PAGE.AUTHORS)}
            title={translate(bookId, 'AUTHORS_PAGE.LINK_FULL_TITLE')}
            withSeparator
          />
        )}
      </ul>
    </>
  );
}

/**/
export default Contents;
