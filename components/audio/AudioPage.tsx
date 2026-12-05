import classNames from 'classnames';

import './AudioPage.scss';
import '@/styles/index-page.scss';

import Playlist from '@/components/audio/Playlist';
import SingerList from '@/components/audio/SingerList';
import { translate } from '@/other/i18n';

import type { TAudioTrack, TSinger } from '@/types/audio';

/**/
type Props = {
  bookId: string;
  singers: Array<TSinger>;
  selected?: TSinger;
  tracks?: Array<TAudioTrack>;
};

/**
 * One `<h1>` per page. On the index it is the page title; on a singer page it
 * is the name of the singer above the playlist, in bold and without the line
 * of a group name; the page title is plain text there and keeps its look.
 */
function AudioPage({ bookId, singers, selected, tracks }: Props) {
  const PageTitle = selected ? 'p' : 'h1';
  const PlaylistTitle = selected ? 'h1' : 'h2';

  return (
    <>
      <PageTitle className="AudioPage__title">{translate(bookId, 'AUDIO_PAGE.LINK_FULL_TITLE')}</PageTitle>

      <SingerList bookId={bookId} selectedId={selected?.id} singers={singers} />

      {tracks && (
        <section className="AudioPage__playlist" id="audio-playlist">
          <header className={classNames('AudioPage__header', selected && 'AudioPage__header--singer')}>
            <PlaylistTitle className={classNames('AudioPage__singer', selected && 'AudioPage__singer--name')}>
              {selected?.name ?? translate(bookId, 'AUDIO_PAGE.ALL_RECORDINGS')}
            </PlaylistTitle>
          </header>

          <Playlist bookId={bookId} showSinger={!selected} tracks={tracks} />
        </section>
      )}
    </>
  );
}

/**/
export default AudioPage;
