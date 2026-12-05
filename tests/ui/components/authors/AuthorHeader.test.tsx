import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import AuthorHeader from '@/components/authors/AuthorHeader';
import { translate } from '@/other/i18n';
import { getBookIds } from '@/tests/helpers/books';

describe.each(getBookIds())('AuthorHeader of %s', (bookId) => {
  const renderHeader = () => render(<AuthorHeader bookId={bookId} name="Śrīla Narottam Dās Ṭhākur" />);

  it('has the name as the <h1>', () => {
    const { getByRole } = renderHeader();

    expect(getByRole('heading', { level: 1 }).textContent).toBe('Śrīla Narottam Dās Ṭhākur');
  });

  it('links back to all authors: a back chevron hidden from screen readers, then the text', () => {
    const { getByRole } = renderHeader();
    const link = getByRole('link');

    expect(link.getAttribute('href')).toBe(`/${bookId}/authors/`);
    expect(link.textContent).toBe(translate(bookId, 'AUTHOR_PAGE.ALL_AUTHORS'));
    expect(link.textContent).toBeTruthy();
    expect(link.firstElementChild.className).toContain('icon-chevron-right');
    expect(link.firstElementChild.getAttribute('aria-hidden')).toBe('true');
  });
});
