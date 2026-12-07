'use client';
import classNames from 'classnames';
import type { MouseEvent } from 'react';

import './PlayToggle.scss';
import { PauseIcon, PlayIcon } from '@/components/player/icons';
import { translate } from '@/other/i18n';
import type { TPlayerStatus } from '@/types/player';

type Props = {
  /** Book whose language the labels use; English without it. */
  bookId?: string;
  className?: string;
  disabled?: boolean;
  onClick: (e: MouseEvent<HTMLButtonElement>) => void;
  status: TPlayerStatus;
  /** `outline`: a gray contour instead of the filled circle (rows of the song lists). */
  variant?: 'outline';
};

/**/
function PlayToggle({ bookId = '', className, disabled, onClick, status, variant }: Props) {
  const busy = status === 'playing' || status === 'loading';

  const cls = classNames('PlayToggle', className, variant && `PlayToggle--${variant}`, {
    'PlayToggle--playing': status === 'playing',
    'PlayToggle--loading': status === 'loading',
    'PlayToggle--error': status === 'error'
  });

  return (
    <button
      aria-label={translate(bookId, busy ? 'PLAYER.PAUSE' : 'PLAYER.PLAY')}
      className={cls}
      disabled={disabled}
      onClick={onClick}
      title={status === 'error' ? translate(bookId, 'PLAYER.PLAYBACK_ERROR') : undefined}
      type="button"
    >
      {busy ? <PauseIcon /> : <PlayIcon />}
    </button>
  );
}

/**/
export default PlayToggle;
