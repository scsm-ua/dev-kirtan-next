import { describe, expect, it } from 'vitest';

import { SITE } from '@/other/constants';
import { MAX_TITLE_LENGTH } from '@/other/metadata/helpers/constants';
import { fitPageTitle, getPageTitle } from '@/other/metadata/helpers/getPageTitle';

describe('fitPageTitle', () => {
  const room = MAX_TITLE_LENGTH - ` | ${SITE.NAME}`.length;

  it('adds the site name to a title that fits with it', () => {
    const title = 'T'.repeat(room);

    expect(fitPageTitle(title)).toBe(getPageTitle(title));
    expect(fitPageTitle(title)).toHaveLength(MAX_TITLE_LENGTH);
  });

  it('leaves the site name out when the title is too long with it', () => {
    const title = 'T'.repeat(room + 1);

    expect(fitPageTitle(title)).toBe(title);
  });

  it('takes another suffix in place of the site name', () => {
    expect(fitPageTitle('Title', 'Book')).toBe('Title | Book');
    expect(fitPageTitle('T'.repeat(MAX_TITLE_LENGTH - 6), 'Book')).toBe('T'.repeat(MAX_TITLE_LENGTH - 6));
  });
});
