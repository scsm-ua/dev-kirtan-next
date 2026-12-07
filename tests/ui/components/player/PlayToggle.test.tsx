import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import PlayToggle from '@/components/player/PlayToggle';
import { translate } from '@/other/i18n';
import { getBookIds } from '@/tests/helpers/books';

import type { TPlayerStatus } from '@/types/player';

describe('PlayToggle', () => {
  it.each<[TPlayerStatus, string, string[], string | null]>([
    ['idle', 'Play', [], null],
    ['paused', 'Play', [], null],
    ['ended', 'Play', [], null],
    ['loading', 'Pause', ['PlayToggle--loading'], null],
    ['playing', 'Pause', ['PlayToggle--playing'], null],
    ['error', 'Play', ['PlayToggle--error'], 'Playback error, try again']
  ])('%s: a "%s" button with %j', (status, name, modifiers, title) => {
    render(<PlayToggle className="Extra" onClick={() => {}} status={status} />);
    const button = screen.getByRole('button', { name });

    expect([...button.classList]).toEqual(['PlayToggle', 'Extra', ...modifiers]);
    expect(button.getAttribute('title')).toBe(title);
    expect(button.getAttribute('type')).toBe('button');
  });

  it.each(getBookIds())('names the button in the language of %s', (bookId) => {
    const { rerender } = render(<PlayToggle bookId={bookId} onClick={() => {}} status="idle" />);
    expect(screen.getByRole('button').getAttribute('aria-label')).toBe(translate(bookId, 'PLAYER.PLAY'));

    rerender(<PlayToggle bookId={bookId} onClick={() => {}} status="playing" />);
    expect(screen.getByRole('button').getAttribute('aria-label')).toBe(translate(bookId, 'PLAYER.PAUSE'));

    rerender(<PlayToggle bookId={bookId} onClick={() => {}} status="error" />);
    expect(screen.getByRole('button').getAttribute('title')).toBe(translate(bookId, 'PLAYER.PLAYBACK_ERROR'));
  });

  it('has words of its own in every language but English', () => {
    const languages = new Set(getBookIds().map((bookId) => bookId.slice(0, 2)));
    const plays = [...languages].map((language) => translate(language, 'PLAYER.PLAY'));

    expect(languages.size).toBeGreaterThan(1);
    expect(new Set(plays).size).toBe(languages.size);
  });

  it('outline: one more class, with the classes of the state', () => {
    render(<PlayToggle onClick={() => {}} status="playing" variant="outline" />);

    expect([...screen.getByRole('button').classList]).toEqual([
      'PlayToggle',
      'PlayToggle--outline',
      'PlayToggle--playing'
    ]);
  });

  it('calls back on a click', () => {
    const onClick = vi.fn();
    render(<PlayToggle onClick={onClick} status="idle" />);
    fireEvent.click(screen.getByRole('button'));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('does nothing when disabled', () => {
    const onClick = vi.fn();
    render(<PlayToggle disabled onClick={onClick} status="idle" />);
    fireEvent.click(screen.getByRole('button'));

    expect(onClick).not.toHaveBeenCalled();
  });
});
