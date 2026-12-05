import { PREFERENCES } from '@/other/constants';
import { AUDIO_SORT } from '@/types/audio';
import { DEFAULT_VIEW_MODE, DEFAULT_WBW_MODE, VIEW_MODE, WBW_MODE } from '@/types/common';
import type { TAudioSort } from '@/types/audio';
import type { TViewMode, TWbwMode } from '@/types/common';

/**
 * Preserve user choice of the Book ID in the Local storage.
 */
export function saveBookChoice(bookId: string): void {
  try {
    localStorage.setItem(PREFERENCES.PREFERRED_BOOK_ID, bookId);
  } catch (e) {
    console.error(e);
  }
}

/**
 * Preserve user choice of show/hide song verses/translation.
 * Stored as semantic strings: 'all' | 'verse' | 'translation'.
 */
const SONG_VIEW_MODE = 'SONG_VIEW_MODE';

/**/
const SONG_WBW_MODE = 'SONG_WBW_MODE';

const VIEW_MODES: Array<string> = Object.values(VIEW_MODE);
const WBW_MODES: Array<string> = Object.values(WBW_MODE);

/** Modes chosen while the storage is blocked: kept until the page is closed. */
const unsavedModes: Record<string, string> = {};

const songModeListeners = new Set<() => void>();

/**/
function readMode<T extends string>(key: string, values: Array<string>, fallback: T): T {
  let value: string | null = null;
  try {
    value = localStorage.getItem(key);
  } catch {
    value = unsavedModes[key] ?? null;
  }

  return values.includes(value) ? (value as T) : fallback;
}

/**/
function writeMode(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    unsavedModes[key] = value;
  }
  songModeListeners.forEach((listener) => listener());
}

/** Runs `listener` when the reader changes a song mode. Returns the unsubscribe function. */
export function subscribeSongModes(listener: () => void): () => void {
  songModeListeners.add(listener);
  return () => {
    songModeListeners.delete(listener);
  };
}

/**/
export function getSongViewMode(): TViewMode {
  return readMode(SONG_VIEW_MODE, VIEW_MODES, DEFAULT_VIEW_MODE);
}

/**/
export function setSongViewMode(value: TViewMode) {
  writeMode(SONG_VIEW_MODE, value);
}

/**/
export function getSongWbwMode(): TWbwMode {
  return readMode(SONG_WBW_MODE, WBW_MODES, DEFAULT_WBW_MODE);
}

/**/
export function setSongWbwMode(value: TWbwMode) {
  writeMode(SONG_WBW_MODE, value);
}

/**/
const AUDIO_SORT_KEY = 'AUDIO_SORT';

/**
 * Audio playlist sort; kept for the browser session only.
 */
export function getAudioSort(): TAudioSort {
  const value = sessionStorage.getItem(AUDIO_SORT_KEY);
  return value === AUDIO_SORT.TITLE || value === AUDIO_SORT.SHUFFLE ? value : AUDIO_SORT.FIRST_LINE;
}

/**/
export function setAudioSort(value: TAudioSort) {
  sessionStorage.setItem(AUDIO_SORT_KEY, value);
}
