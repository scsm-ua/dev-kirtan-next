import type { Metadata } from 'next';

/**/
const MAX_DESCRIPTION_LENGTH = 160;

/**/
type TListOptions = {
  /** Length of the result, the mark of the cut included. */
  maxLength?: number;
  /**
   * What happens with an item that does not fit:
   *
   *   false → the list ends there: `a, b…`
   *   true  → it is left out and the shorter items after it are tried: `a, b, d…`
   */
  skipLong?: boolean;
};

/**
 * `prefix: a, b, c…` with as many whole items as fit the snippet length. `…`
 * says that not every item is named.
 */
export function listDescription(
  prefix: string,
  items: Array<string>,
  { maxLength = MAX_DESCRIPTION_LENGTH, skipLong = false }: TListOptions = {}
): string {
  let text = prefix;
  let listed = 0;

  for (const item of items) {
    const next = text + (listed === 0 ? ': ' : ', ') + item;

    if (next.length <= maxLength - 1) {
      text = next;
      listed++;
    } else if (!skipLong) {
      break;
    }
  }

  return listed < items.length ? text + '…' : text;
}

/** The same description in the head, Open Graph and the Twitter card. */
export function withDescription(meta: Partial<Metadata>, description: string): Partial<Metadata> {
  return {
    ...meta,
    description,
    openGraph: { ...meta.openGraph, description },
    twitter: { ...meta.twitter, description }
  };
}
