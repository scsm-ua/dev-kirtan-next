import type { Metadata } from 'next';

import {
  CREATOR,
  KEYWORDS,
  PUBLISHER
} from '@/other/metadata/helpers/constants';
import { SITE } from '@/other/constants';

/**
 * No `authors`: a list of songwriters on every page is noise. A song page
 * names its own author (`lib/content/song/meta.ts`).
 */
export function getCommonMeta(): Partial<Metadata> {
  return {
    applicationName: SITE.NAME,
    creator: CREATOR,
    keywords: KEYWORDS,
    metadataBase: new URL(SITE.ORIGIN),
    publisher: PUBLISHER
  };
}
