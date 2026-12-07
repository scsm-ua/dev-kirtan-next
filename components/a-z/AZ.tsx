import './AZ.scss';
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
function AZ({ bookId, contents, hasAudio, hasAuthors, shortcuts }: Props) {
  const hasExtraLinks = hasAudio || shortcuts.length > 0;
  const rowTracks = getRowTracks(contents.map((group) => group.items));

  return (
    <ul className="IndexPage__list">
      <IndexLink
        compact={hasExtraLinks}
        href={getSongbookPagePath(bookId, SONGBOOK_PAGE.CONTENTS)}
        icon="aa"
        title={translate(bookId, 'CONTENTS_PAGE.LINK_FULL_TITLE')}
      />

      <IndexExtraLinks bookId={bookId} hasAudio={hasAudio} shortcuts={shortcuts} />

      {contents.map((group: TListGroup, index: number) => (
        <ContentGroup bookId={bookId} group={group} key={group.name} rowTracks={rowTracks[index]} />
      ))}

      {hasAuthors && (
        <IndexLink
          href={getSongbookPagePath(bookId, SONGBOOK_PAGE.AUTHORS)}
          title={translate(bookId, 'AUTHORS_PAGE.LINK_FULL_TITLE')}
          withSeparator
        />
      )}
    </ul>
  );
}

/**/
export default AZ;
