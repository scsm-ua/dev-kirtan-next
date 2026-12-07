'use client';
import { useEffect } from 'react';

import {
  getSongbookPagePath,
  getSongbookPath,
  getUnknownAuthorPath,
  SONGBOOK_PAGE,
  UNKNOWN_AUTHOR_ID
} from '@/other/paths';
import { navigate } from '@/other/router/navigate';
import { parsePath, ROUTE_KIND } from '@/other/router/routes';
import { useAppLocation } from '@/other/router/location';
import { VIEW_MODE, WBW_MODE } from '@/types/common';
import type { TViewMode, TWbwMode } from '@/types/common';

const KEY_TO_MODE: Record<string, TViewMode> = {
  '1': VIEW_MODE.ALL,
  '2': VIEW_MODE.VERSE,
  '3': VIEW_MODE.TRANSLATION,
};

const KEY_TO_WBW: Record<string, TWbwMode> = {
  '4': WBW_MODE.HIDE,
  '5': WBW_MODE.INLINE,
  '6': WBW_MODE.CLASSICAL,
};

function isInputFocused(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || el.isContentEditable;
}

type Config = {
  onShowHelp: () => void;
};

export function useGlobalHotkeys({ onShowHelp }: Config): void {
  const pathname = useAppLocation()?.pathname ?? '';

  // Focus the main scroll container on every route change so the browser
  // natively handles ArrowUp/ArrowDown/PageUp/PageDown/Home/End/Space scrolling.
  // body has overflow:hidden — the scroller is .Layout__content.
  // Deferred to the next tick so per-page autofocus (e.g. SearchControls input)
  // runs first; we only claim focus if nothing else did.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const active = document.activeElement;
      if (active && active !== document.body) return;
      const scroller = document.querySelector<HTMLElement>('.Layout__content');
      scroller?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(id);
  }, [pathname]);

  useEffect(() => {
    const bookId = pathname.split('/').filter(Boolean)[0] ?? '';
    // The page kind comes from the URL table; it is unknown on full-load pages (analyze, export).
    const route = parsePath(pathname);
    const kind = route?.kind;
    const isSongPage = kind === ROUTE_KIND.ITEM;  // Songs and markdown pages.

    function handleKeyDown(e: KeyboardEvent): void {
      if (isInputFocused()) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Skip if an earlier listener (e.g. BookListKeyNav, OtherTranslations) already handled the key.
      if (e.defaultPrevented) return;

      switch (e.key) {
        case 'h':
          e.preventDefault();
          onShowHelp();
          break;

        case 'b':
          navigate(getSongbookPath(bookId));
          break;

        case 'c':
          navigate(getSongbookPagePath(bookId, SONGBOOK_PAGE.CONTENTS));
          break;

        case 'i':
          navigate(getSongbookPagePath(bookId, SONGBOOK_PAGE.A_Z));
          break;

        case 's':
          navigate(getSongbookPagePath(bookId, SONGBOOK_PAGE.SEARCH));
          break;

        case 'e':
          navigate(getSongbookPagePath(bookId, SONGBOOK_PAGE.EXPORT));
          break;

        case 'a':
          navigate(getSongbookPagePath(bookId, SONGBOOK_PAGE.ANALYZE));
          break;

        case 'A':
          // The songs without an author; pressed there, back to all authors.
          navigate(
            route?.kind === ROUTE_KIND.AUTHOR && route.authorId === UNKNOWN_AUTHOR_ID
              ? getSongbookPagePath(bookId, SONGBOOK_PAGE.AUTHORS)
              : getUnknownAuthorPath(bookId)
          );
          break;

        case 'l':
          if (isSongPage) {
            window.dispatchEvent(new CustomEvent('kirtan:toggleOtherTranslations'));
          } else {
            navigate(getSongbookPath(bookId));
          }
          break;

        case '1':
        case '2':
        case '3':
          window.dispatchEvent(
            new CustomEvent('kirtan:setMode', {
              detail: { mode: KEY_TO_MODE[e.key] },
            })
          );
          break;

        case '4':
        case '5':
        case '6':
          window.dispatchEvent(
            new CustomEvent('kirtan:setWbwMode', {
              detail: { wbwMode: KEY_TO_WBW[e.key] },
            })
          );
          break;

        case 'ArrowLeft':
          e.preventDefault();
          window.dispatchEvent(new CustomEvent('kirtan:prevSong'));
          break;

        case 'ArrowRight':
          e.preventDefault();
          window.dispatchEvent(new CustomEvent('kirtan:nextSong'));
          break;
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pathname, onShowHelp]);

  // Allow other components (e.g. HotkeyHint in the Header) to open the modal
  // without prop-drilling through server components.
  useEffect(() => {
    const handler = () => onShowHelp();
    window.addEventListener('kirtan:showHelp', handler);
    return () => window.removeEventListener('kirtan:showHelp', handler);
  }, [onShowHelp]);
}
