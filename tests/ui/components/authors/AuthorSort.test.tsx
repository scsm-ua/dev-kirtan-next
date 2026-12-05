import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import AuthorSort from '@/components/authors/AuthorSort';
import { translate } from '@/other/i18n';
import { getBookIds } from '@/tests/helpers/books';

describe.each(getBookIds())('AuthorSort of %s', (bookId) => {
  const renderSort = (byTitle: boolean, onChange = vi.fn()) => {
    const { container } = render(
      <AuthorSort
        animated={false}
        bookId={bookId}
        byTitle={byTitle}
        onChange={onChange}
      />
    );
    const options = [...container.querySelectorAll('label')].map((label) => ({
      checked: label.querySelector('input').checked,
      text: label.textContent
    }));

    return { container, onChange, options };
  };

  const firstLines = translate(bookId, 'AUDIO_PAGE.SHOW_FIRST_LINES');
  const titles = translate(bookId, 'AUDIO_PAGE.SHOW_TITLES');

  it('offers both orders as one radio group, with the words of the audio page, and no links', () => {
    const { container, options } = renderSort(false);
    const names = [...container.querySelectorAll('input')].map(
      (input) => input.name
    );

    expect(options).toEqual([
      { checked: true, text: firstLines },
      { checked: false, text: titles }
    ]);
    expect(firstLines).toBeTruthy();
    expect(titles).toBeTruthy();
    expect(container.querySelector('[role="radiogroup"]')).toBeTruthy();
    expect(new Set(names).size).toBe(1);
    expect(container.querySelector('a')).toBeNull();
  });

  it('checks the order by title', () => {
    expect(renderSort(true).options.map(({ checked }) => checked)).toEqual([
      false,
      true
    ]);
  });

  it('reports the order picked', () => {
    const { container, onChange } = renderSort(false);

    fireEvent.click(container.querySelectorAll('input')[1]);

    expect(onChange).toHaveBeenCalledWith(true);
  });
});
