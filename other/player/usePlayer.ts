'use client';
import { RefObject, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { PagePathContext } from '@/other/router/pagePath';
import { PlayerController } from '@/other/player/PlayerController';
import { playerManager } from '@/other/player/PlayerManager';
import type { TPlayerSnapshot, TPlayerSource, TPlayerTrackInfo } from '@/types/player';

/**/
const noopSubscribe = () => () => {};
const getIdle = (): TPlayerSnapshot | null => null;
const getNoPlayer = (): PlayerController | null => null;
const IDLE: TPlayerSnapshot = { status: 'idle', position: 0, duration: null };

/**/
export function useControllerSnapshot(controller: PlayerController | null): TPlayerSnapshot | null {
  return useSyncExternalStore(
    controller ? controller.subscribe : noopSubscribe,
    controller ? controller.getSnapshot : getIdle,
    controller ? controller.getSnapshot : getIdle
  );
}

/** The controller is bound to the initial source; re-key the widget to change it. */
export function usePlayer(
  source: TPlayerSource,
  title: string | undefined,
  ref: RefObject<HTMLElement | null>,
  subtitle?: string,
  trackInfo?: TPlayerTrackInfo,
  autoAdvance = true,
  loop = false
) {
  const originPath = useContext(PagePathContext) ?? '';
  // A player kept alive after its page was left is picked up again when the page returns.
  const [controller] = useState(() => {
    const key = `${originPath}|${source.url}`;
    return playerManager.acquire(
      key,
      () => new PlayerController(source, title, subtitle, trackInfo, { autoAdvance, loop, key, originPath })
    );
  });
  // The playing track of another page is mirrored here: its state is shown and toggled.
  const shown = useSyncExternalStore(
    playerManager.subscribe,
    () => playerManager.getShown(controller),
    () => controller
  );
  const snapshot = useControllerSnapshot(shown);
  const isActive = useSyncExternalStore(
    playerManager.subscribe,
    () => playerManager.getSnapshot().active === shown,
    () => false
  );

  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    controller.setElement(ref.current);
    playerManager.register(controller);

    return () => {
      mounted.current = false;
      // Dev StrictMode re-runs effects of reordered list items: skip teardown if set up again.
      queueMicrotask(() => {
        if (mounted.current) return;
        controller.setElement(null);
        // The active page's players outlive their widgets (see PlayerManager).
        if (!playerManager.unregister(controller)) controller.destroy();
      });
    };
  }, [controller, ref]);

  useEffect(() => {
    controller.setTitle(title, subtitle);
  }, [controller, title, subtitle]);

  return { controller: shown, snapshot, isActive };
}

/**
 * For a second row of a recording on one page (a song listed twice): the row has
 * no player of its own. It shows the playing track when that is this recording,
 * and its button toggles it, or else starts the player of the first row. So a
 * page has one player per URL and the playlist has the recording once.
 */
export function usePlayerAlias(url: string) {
  const originPath = useContext(PagePathContext) ?? '';
  const getPlaying = useCallback(() => {
    const { active } = playerManager.getSnapshot();
    return active?.source.url === url ? active : null;
  }, [url]);
  const playing = useSyncExternalStore(playerManager.subscribe, getPlaying, getNoPlayer);
  const snapshot = useControllerSnapshot(playing) ?? IDLE;

  const toggle = () => (playing ?? playerManager.find(`${originPath}|${url}`))?.toggle();

  return { snapshot, isActive: !!playing, toggle };
}
