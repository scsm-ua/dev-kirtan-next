import { useState, useSyncExternalStore } from 'react';

import { getSongViewMode, getSongWbwMode, subscribeSongModes } from '@/other/userPreferrences';
import { PRERENDER_VIEW_MODE, PRERENDER_WBW_MODE } from '@/types/common';

import type { TViewMode, TWbwMode } from '@/types/common';

const getPrerenderViewMode = (): TViewMode => PRERENDER_VIEW_MODE;
const getPrerenderWbwMode = (): TWbwMode => PRERENDER_WBW_MODE;

const subscribeNothing = () => () => {};

/**
 * Song modes to render: the prerender modes until the reader's modes are
 * loaded, then the reader's (saved, else the reader's defaults).
 *
 * | Stage                      | mode, wbwMode | isRestored             |
 * |----------------------------|---------------|------------------------|
 * | 1. Build (static HTML)     | prerender     | false                  |
 * | 2. Hydration render        | prerender     | false                  |
 * | 3. Re-render right after   | reader's      | true if a mode changed |
 * | 4. Later renders           | reader's      | as in stage 3          |
 * | Song opened inside the app | reader's      | false                  |
 *
 * Stage 2 must equal the HTML, so nothing is read from the storage there.
 * A reader with other modes than the prerendered ones sees the view of the
 * HTML until stage 3. `isRestored` is a `key` for the verses: mounted anew,
 * they switch at once instead of animating to the reader's view.
 */
export function useSongModes(): { isRestored: boolean; mode: TViewMode; wbwMode: TWbwMode } {
  const mode = useSyncExternalStore(subscribeSongModes, getSongViewMode, getPrerenderViewMode);
  const wbwMode = useSyncExternalStore(subscribeSongModes, getSongWbwMode, getPrerenderWbwMode);
  // False while the modes are the prerender ones; switches together with them (all three have a server snapshot).
  const isUserModeLoaded = useSyncExternalStore(subscribeNothing, () => true, () => false);

  const [wasUserModeLoaded, setWasUserModeLoaded] = useState(isUserModeLoaded);
  const [isRestored, setIsRestored] = useState(false);

  // The first render with the reader's modes after a hydration.
  if (isUserModeLoaded && !wasUserModeLoaded) {
    setWasUserModeLoaded(true);
    if (mode !== PRERENDER_VIEW_MODE || wbwMode !== PRERENDER_WBW_MODE) setIsRestored(true);
  }

  return { isRestored, mode, wbwMode };
}
