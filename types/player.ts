export type TPlayerStatus =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'ended'
  | 'error';

/** `type` is a registered plugin id; detected from `url` when omitted. */
export type TPlayerSource = {
  type?: string;
  url: string;
};

/** Track description for analytics; players without it aren't tracked. */
export type TPlayerTrackInfo = {
  bookId: string;
  pageType: 'song' | 'playlist';
  singer: string;
  title: string;
};

export type TPlayerSnapshot = {
  status: TPlayerStatus;
  position: number;
  duration: number | null;
};

export type TPlayerAction = {
  kind: 'link' | 'download';
  href: string;
  /** Key of the label in `source/translations.json`. */
  labelKey: string;
};

export type TPlayerAdapterEvents = {
  onStatus: (status: TPlayerStatus) => void;
  onProgress: (position: number, duration: number | null) => void;
  onEnded: () => void;
  onError: (error?: unknown) => void;
};

/** Adapters must not touch the network until the first `play()`. */
export type TPlayerAdapter = {
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  destroy: () => void;
};

export type TPlayerSourcePlugin = {
  type: string;
  match: (url: string) => boolean;
  createAdapter: (url: string, events: TPlayerAdapterEvents) => TPlayerAdapter;
  getAction?: (url: string) => TPlayerAction | null;
};
