'use client';
import classNames from 'classnames';
import { useRef } from 'react';

import './PlayerButton.scss';
import PlayToggle from '@/components/player/PlayToggle';
import { usePlayer, usePlayerAlias } from '@/other/player/usePlayer';
import type { TPlayerSnapshot, TPlayerSource, TPlayerTrackInfo } from '@/types/player';

type Props = {
  /**
   * The page has this recording in an earlier row: this button has no player of
   * its own, it shows and toggles that one (see `usePlayerAlias`).
   */
  alias?: boolean;
  className?: string;
  /** Greyed out and not playable (e.g. offline). */
  disabled?: boolean;
  source: TPlayerSource;
  /** Shown in the dock. */
  title?: string;
  /** Shown in the dock, after the title. */
  subtitle?: string;
  trackInfo?: TPlayerTrackInfo;
};

type TViewProps = Pick<Props, 'className' | 'disabled' | 'trackInfo'> & {
  isActive: boolean;
  onToggle: () => void;
  ref?: React.Ref<HTMLSpanElement>;
  snapshot: TPlayerSnapshot;
};

/**/
function ButtonView({ className, disabled, isActive, onToggle, ref, snapshot, trackInfo }: TViewProps) {
  const cls = classNames('PlayerButton', isActive && 'PlayerButton--active', className);

  return (
    <span className={cls} ref={ref}>
      <PlayToggle
        bookId={trackInfo?.bookId}
        disabled={disabled}
        onClick={(e) => {
          // The row around the button is a link.
          e.stopPropagation();
          onToggle();
        }}
        status={snapshot.status}
        variant="outline"
      />
    </span>
  );
}

/** Owns a player: its place in the DOM is the place of the track in the playlist of the page. */
function OwnerButton({ source, title, subtitle, trackInfo, ...view }: Omit<Props, 'alias'>) {
  const ref = useRef<HTMLSpanElement>(null);
  // Auto-advance and loop: the list is a playlist, as on the audio pages.
  const { controller, snapshot, isActive } = usePlayer(source, title, ref, subtitle, trackInfo, true, true);

  return (
    <ButtonView
      {...view}
      isActive={isActive}
      onToggle={controller.toggle}
      ref={ref}
      snapshot={snapshot}
      trackInfo={trackInfo}
    />
  );
}

/**/
function AliasButton({ source, trackInfo, ...view }: Omit<Props, 'alias'>) {
  const { snapshot, isActive, toggle } = usePlayerAlias(source.url);

  return (
    <ButtonView {...view} isActive={isActive} onToggle={toggle} snapshot={snapshot} trackInfo={trackInfo} />
  );
}

/**
 * A player that is only its play button: no title, no seek line (the dock has
 * them). For a row of a list that already shows the name of the song.
 */
function PlayerButton({ alias, ...props }: Props) {
  return alias ? <AliasButton {...props} /> : <OwnerButton {...props} />;
}

/**/
export default PlayerButton;
