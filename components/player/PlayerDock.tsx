'use client';
import classNames from 'classnames';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import './PlayerDock.scss';
import PlayToggle from '@/components/player/PlayToggle';
import { PlayerAction } from '@/components/player/PlayerControls';
import SeekBar from '@/components/player/SeekBar';
import {
  CloseIcon,
  Forward5Icon,
  NextTrackIcon,
  PrevTrackIcon,
  Replay5Icon
} from '@/components/player/icons';
import { formatTime } from '@/other/player/formatTime';
import { translate } from '@/other/i18n';
import { useIsOnline } from '@/other/hooks/useIsOnline';
import { navigate } from '@/other/router/navigate';
import type { PlayerController } from '@/other/player/PlayerController';
import { playerManager, RESTART_THRESHOLD } from '@/other/player/PlayerManager';
import { useControllerSnapshot } from '@/other/player/usePlayer';
import type { TPlayerSnapshot } from '@/types/player';

const SKIP_STEP = 5;
const SCROLL_DURATION = 250;
/** How long to wait (ms) for the player's page to render after navigating back to it. */
const RETURN_TIMEOUT = 3000;
const ROOT_CLASS = 'has-player-dock';
const IDLE: TPlayerSnapshot = { status: 'idle', position: 0, duration: null };

function getScrollParent(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
  }
  return document.documentElement;
}

/**
 * Mount once in the app root: fixed bottom bar for the active player, closable only via X.
 */
function PlayerDock() {
  const { active, hasPrev, hasNext } = useSyncExternalStore(
    playerManager.subscribe,
    playerManager.getSnapshot,
    playerManager.getSnapshot
  );
  // Keep rendering the last player while the dock slides out.
  const [last, setLast] = useState<PlayerController | null>(null);
  if (active && active !== last) setLast(active);

  const visible = !!active;
  const controller = active ?? last;
  const snapshot = useControllerSnapshot(controller);
  const isOnline = useIsOnline();

  useEffect(() => {
    if (!visible) return;
    const root = document.documentElement;
    root.classList.add(ROOT_CLASS);
    return () => root.classList.remove(ROOT_CLASS);
  }, [visible]);

  const titleRef = useRef<HTMLParagraphElement>(null);
  const marqueeRef = useRef<HTMLSpanElement>(null);
  const titleText = controller?.title;
  const subtitleText = controller?.subtitle;

  // Expose how far the title overflows so CSS can scroll it (mobile layout only).
  useEffect(() => {
    const box = titleRef.current;
    const inner = marqueeRef.current;
    if (!box || !inner) return;
    const measure = () => {
      const distance = Math.ceil(inner.scrollWidth - box.clientWidth);
      if (distance > 1) {
        box.style.setProperty('--marquee-distance', `${distance}px`);
        // ~25px/s plus pauses at both ends
        box.style.setProperty('--marquee-duration', `${distance / 25 + 4}s`);
        box.classList.add('PlayerDock__title--scroll');
      } else {
        box.classList.remove('PlayerDock__title--scroll');
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [titleText, subtitleText, visible]);

  const scrollToInline = (el: HTMLElement) => {
    // The page scrolls inside .Layout__content, not the window.
    const scroller = getScrollParent(el);
    const box = scroller.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    const from = scroller.scrollTop;
    const maxY = scroller.scrollHeight - scroller.clientHeight;
    const to = Math.max(
      0,
      Math.min(maxY, from + rect.top - box.top + rect.height / 2 - scroller.clientHeight / 2)
    );
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      scroller.scrollTop = to;
      return;
    }
    // Native smooth scroll duration can't be tuned, so animate manually.
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / SCROLL_DURATION);
      scroller.scrollTop = from + (to - from) * (1 - (1 - t) ** 3);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /** Scrolls to the inline player; opens its page first when another page is shown. */
  const showInline = () => {
    if (!controller) return;
    if (controller.element?.isConnected) {
      scrollToInline(controller.element);
      return;
    }
    if (!controller.originPath) return;

    navigate(controller.originPath);
    // The page's widget picks this controller up again once the page renders.
    const deadline = performance.now() + RETURN_TIMEOUT;
    const waitForWidget = () => {
      const el = controller.element;
      if (el?.isConnected) scrollToInline(el);
      else if (performance.now() < deadline) requestAnimationFrame(waitForWidget);
    };
    requestAnimationFrame(waitForWidget);
  };

  const { status, position, duration } = snapshot ?? IDLE;
  // The labels follow the book of the track, not of the page shown.
  const bookId = controller?.trackInfo?.bookId ?? '';
  const text = (key: string) => translate(bookId, `PLAYER.${key}`);
  const seconds = (key: string) => text(key).replace('{seconds}', String(SKIP_STEP));
  const canSkip = duration != null && duration > 0;

  return (
    <div
      aria-hidden={!visible}
      aria-label={text('NOW_PLAYING')}
      className={classNames('PlayerDock', visible && 'PlayerDock--visible')}
      inert={!visible}
      role="region"
    >
      {controller && snapshot && (
        <div className="PlayerDock__inner">
          <div className="PlayerDock__main">
            <div className="PlayerDock__buttons">
              {(controller.title || controller.subtitle) && (
                <p
                  className="PlayerDock__title"
                  onClick={showInline}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      showInline();
                    }
                  }}
                  ref={titleRef}
                  role="button"
                  tabIndex={0}
                  title={text('SHOW_IN_LIST')}
                >
                  <span className="PlayerDock__marquee" ref={marqueeRef}>
                    {controller.title && (
                      <span className="PlayerDock__name">{controller.title}</span>
                    )}
                    {controller.title && controller.subtitle && (
                      <span className="PlayerDock__sep"> · </span>
                    )}
                    {controller.subtitle && (
                      <span className="PlayerDock__subtitle">{controller.subtitle}</span>
                    )}
                  </span>
                </p>
              )}

              <PlayerAction className="PlayerDock__btn PlayerDock__action" controller={controller} />
              <div className="PlayerDock__transport">
                <button
                  aria-label={text('PREVIOUS_TRACK')}
                  className="PlayerDock__btn"
                  disabled={!hasPrev && position <= RESTART_THRESHOLD}
                  onClick={playerManager.playPrev}
                  title={text('PREVIOUS_TRACK')}
                  type="button"
                >
                  <PrevTrackIcon />
                </button>
                <button
                  aria-label={seconds('BACK_SECONDS')}
                  className="PlayerDock__btn"
                  disabled={!canSkip}
                  onClick={() => controller.seekBy(-SKIP_STEP)}
                  title={`-${SKIP_STEP}s`}
                  type="button"
                >
                  <Replay5Icon />
                </button>
                <PlayToggle bookId={bookId} onClick={controller.toggle} status={status} />
                <button
                  aria-label={seconds('FORWARD_SECONDS')}
                  className="PlayerDock__btn"
                  disabled={!canSkip}
                  onClick={() => controller.seekBy(SKIP_STEP)}
                  title={`+${SKIP_STEP}s`}
                  type="button"
                >
                  <Forward5Icon />
                </button>
                <button
                  aria-label={text('NEXT_TRACK')}
                  className="PlayerDock__btn"
                  disabled={!hasNext}
                  onClick={playerManager.playNext}
                  title={text('NEXT_TRACK')}
                  type="button"
                >
                  <NextTrackIcon />
                </button>
              </div>

              <button
                aria-label={text('CLOSE')}
                className="PlayerDock__close"
                onClick={playerManager.clearActive}
                title={text('CLOSE')}
                type="button"
              >
                <CloseIcon />
              </button>
            </div>

            <div className="PlayerDock__seek">
              <span className="PlayerDock__time">{formatTime(position)}</span>
              <SeekBar
                duration={duration}
                label={controller.title || text('POSITION')}
                loading={status === 'loading'}
                onSeek={controller.seek}
                position={position}
              />
              <span className="PlayerDock__time">{formatTime(duration)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Straddles the dock's top edge, so it is shown only while the dock is. */}
      {visible && !isOnline && (
        <span className="PlayerDock__offline" role="status">
          {translate(bookId, 'FEEDBACK.OFFLINE')}
        </span>
      )}
    </div>
  );
}

/**/
export default PlayerDock;
