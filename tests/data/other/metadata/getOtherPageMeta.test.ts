import { afterEach, describe, expect, it, vi } from 'vitest';

import { translate } from '@/other/i18n';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('other page metadata', () => {
  /**/
  async function load(env: string) {
    vi.stubEnv('NEXT_PUBLIC_ENV', env);
    vi.resetModules();

    const { getOtherPageMeta } = await import('@/other/metadata/getOtherPageMeta');
    return getOtherPageMeta({ params: Promise.resolve({ bookId: 'en' }) });
  }

  it('keeps the production page out of the index, but lets crawlers follow its links', async () => {
    const meta = await load('production');

    expect(meta.robots).toMatchObject({
      index: false,
      follow: true,
      googleBot: { index: false, follow: true }
    });
  });

  it('is its own canonical and has no language alternates', async () => {
    const meta = await load('production');

    expect(meta.alternates).toEqual({ canonical: '/en/other/' });
  });

  it('is titled with the label of its tile', async () => {
    const meta = await load('production');

    expect(meta.title).toContain(translate('en', 'BOOK_LIST_PAGE.OTHER_SONGBOOKS'));
  });
});
