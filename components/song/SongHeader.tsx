import './SongHeader.scss';
import { Fragment, type ReactNode } from 'react';
import PlayerSyncToggle from '@/components/player/PlayerSyncToggle';
import { getAuthorPath } from '@/other/paths';
import { groupLines, processTranslationLines } from '@/other/utils';
import type { TSong } from '@/types/song';

/**/
type Props = {
  /** Id of the author's page in this book, when the author has one. */
  authorId?: string;
  bookId: string;
  song: TSong;
};

/**
 * Titles and the author line of a song. The author line is a link to the page
 * of the author (`/en/authors/<authorId>/`); plain text when the author has no
 * page.
 */
function SongHeader({ authorId, bookId, song }: Props) {
  const { author, subtitle, title, word_by_word } = song;

  const authorHref = authorId && getAuthorPath(bookId, authorId);

  const hasAudio = song.resources?.audio?.length > 0;

  return (
    <section className="SongHeader">
      {title?.length > 0 && (
        <h1 className="SongHeader__title">
          {groupLines(title).map((group, index) => (
            <div key={index}>
              {hasAudio && index === 0 && (
                <PlayerSyncToggle bookId={bookId} className="SongHeader__play" />
              )}
              {renderLines(group)}
            </div>
          ))}
        </h1>
      )}

      {getWBW(word_by_word)}

      {groupLines(subtitle || []).map((group, index) => (
        <div className="SongHeader__subtitle" key={index}>
          {renderLines(group)}
        </div>
      ))}

      {groupLines(author || []).map((group, index) => (
        <div className="SongHeader__author" key={index}>
          {renderLines(
            group,
            authorHref ? (line) => <a href={authorHref} rel="author">{line}</a> : undefined
          )}
        </div>
      ))}
    </section>
  );
}

/**
 *
 */
function renderLines(
  lines: string[],
  renderLine?: (line: string) => ReactNode,
) {
  return lines.map((line, index) => (
    <Fragment key={index}>
      {index > 0 && <br />}
      {renderLine ? renderLine(line) : line}
    </Fragment>
  ));
}

/**
 *
 */
function getWBW(wbw?: string[]) {
  if (!wbw || wbw.length === 0) return null;

  const items = processTranslationLines(wbw, 'SongHeader').map((item: string) => (
    <div
      className="SongHeader__wbw"
      dangerouslySetInnerHTML={{ __html: item }}
      key={item}
    />
  ));

  return <>{items}</>;
}

/**/
export default SongHeader;
