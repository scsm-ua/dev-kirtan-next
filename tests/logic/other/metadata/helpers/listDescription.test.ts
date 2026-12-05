import { describe, expect, it } from 'vitest';

import { listDescription, withDescription } from '@/other/metadata/helpers/listDescription';

describe('listDescription', () => {
  it('lists the items after the prefix', () => {
    expect(listDescription('Singers', ['One', 'Two'])).toBe('Singers: One, Two');
    expect(listDescription('Singers', [])).toBe('Singers');
  });

  it('cuts at the last whole item that fits 160 characters, and marks the cut', () => {
    const items = Array.from({ length: 40 }, (_item, i) => `Item ${i + 1}`);
    const text = listDescription('Songs', items);
    const listed = text.replace(/^Songs: /, '').replace(/…$/, '').split(', ');

    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.endsWith('…')).toBe(true);
    expect(listed).toEqual(items.slice(0, listed.length));
    expect(`${text.slice(0, -1)}, ${items[listed.length]}`.length).toBeGreaterThan(159);
  });

  it('keeps only the prefix when the first item does not fit', () => {
    expect(listDescription('Songs', ['x'.repeat(200)])).toBe('Songs…');
  });

  it('cuts at another length when asked', () => {
    const items = ['One', 'Two', 'Three'];

    expect(listDescription('Songs', items, { maxLength: 16 })).toBe('Songs: One, Two…');
    expect(listDescription('Songs', items, { maxLength: 15 })).toBe('Songs: One…');
    expect(listDescription('Songs', items, { maxLength: 23 })).toBe('Songs: One, Two, Three');
  });

  it('ends the list at the first item that does not fit', () => {
    expect(listDescription('Songs', ['One', 'A long item', 'Two'], { maxLength: 18 })).toBe('Songs: One…');
  });

  it('leaves out an item that does not fit and takes the shorter ones after it, with skipLong', () => {
    const options = { maxLength: 18, skipLong: true };

    expect(listDescription('Songs', ['One', 'A long item', 'Two'], options)).toBe('Songs: One, Two…');
    expect(listDescription('Songs', ['A long item', 'One'], options)).toBe('Songs: One…');
    expect(listDescription('Songs', ['One', 'Two'], options)).toBe('Songs: One, Two');
  });
});

describe('withDescription', () => {
  it('puts the description into the head, Open Graph and the Twitter card, and keeps the rest', () => {
    const meta = { title: 'Title', openGraph: { url: '/en/' }, twitter: { card: 'summary' as const } };

    expect(withDescription(meta, 'Text')).toEqual({
      title: 'Title',
      description: 'Text',
      openGraph: { url: '/en/', description: 'Text' },
      twitter: { card: 'summary', description: 'Text' }
    });
  });
});
