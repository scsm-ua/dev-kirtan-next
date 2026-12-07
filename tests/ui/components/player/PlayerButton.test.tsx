import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PlayerButton from '@/components/player/PlayerButton';
import { playerManager } from '@/other/player/PlayerManager';
import { FAKE_TYPE, fakeUrl, getFakeAdapter } from '@/tests/helpers/player';
import { closePlayerPage, sourceSays } from '@/tests/helpers/playerPage';

afterEach(closePlayerPage);

const source = (name: string) => ({ type: FAKE_TYPE, url: fakeUrl(name) });
const button = (container: HTMLElement, index = 0) =>
  container.querySelectorAll<HTMLButtonElement>('.PlayerButton .PlayToggle')[index];

describe('PlayerButton', () => {
  it('is only an outline play button: no title and no seek line', () => {
    const { container } = render(<PlayerButton className="Extra" source={source('a')} title="Song" />);

    expect(container.innerHTML).toBe(
      '<span class="PlayerButton Extra">' +
        '<button aria-label="Play" class="PlayToggle PlayToggle--outline" type="button">' +
        button(container).innerHTML +
        '</button></span>'
    );
  });

  it('plays on a click, shows the state, and gives the dock its title and subtitle', () => {
    const { container } = render(<PlayerButton source={source('a')} subtitle="Singer" title="Song" />);

    fireEvent.click(button(container));
    sourceSays('a', (events) => events.onStatus('playing'));
    const { active } = playerManager.getSnapshot();

    expect([active.title, active.subtitle]).toEqual(['Song', 'Singer']);
    expect(container.querySelector('.PlayerButton').className).toBe('PlayerButton PlayerButton--active');
    expect(button(container).className).toBe('PlayToggle PlayToggle--outline PlayToggle--playing');

    fireEvent.click(button(container));
    expect(getFakeAdapter('a').pause).toHaveBeenCalledOnce();
  });

  it('stays marked as the track of the dock while paused', () => {
    const { container } = render(<PlayerButton source={source('a')} />);

    fireEvent.click(button(container));
    sourceSays('a', (events) => events.onStatus('paused'));

    expect(container.querySelector('.PlayerButton--active')).toBeTruthy();
    expect(button(container).getAttribute('aria-label')).toBe('Play');
  });

  it('keeps its click from the row around it', () => {
    const onRowClick = vi.fn();
    const { container } = render(
      <div onClick={onRowClick}>
        <PlayerButton source={source('a')} />
      </div>
    );

    fireEvent.click(button(container));

    expect(onRowClick).not.toHaveBeenCalled();
    expect(playerManager.getSnapshot().active).toBeTruthy();
  });

  it('makes a playlist of the buttons of the page, which goes round', () => {
    const { container } = render(
      <>
        <PlayerButton source={source('a')} />
        <PlayerButton source={source('b')} />
      </>
    );

    fireEvent.click(button(container, 1));
    expect(playerManager.getSnapshot()).toMatchObject({ hasPrev: true, hasNext: true });

    // The last track ends: the first one starts.
    sourceSays('b', (events) => events.onEnded());
    expect(playerManager.getSnapshot().active.source.url).toBe(fakeUrl('a'));
  });

  it('alias: has no player of its own, shows and toggles the one of the first row', () => {
    const { container } = render(
      <>
        <PlayerButton source={source('a')} />
        <PlayerButton source={source('b')} />
        <PlayerButton alias source={source('a')} />
      </>
    );

    fireEvent.click(button(container, 2));
    sourceSays('a', (events) => events.onStatus('playing'));
    const buttons = [...container.querySelectorAll('.PlayerButton')];

    expect(buttons.map((el) => el.classList.contains('PlayerButton--active'))).toEqual([true, false, true]);
    expect(button(container, 2).getAttribute('aria-label')).toBe('Pause');
    // The recording is in the playlist once: after `a` comes `b`, after `b` comes `a` again.
    act(() => playerManager.playNext());
    act(() => playerManager.playNext());
    expect(playerManager.getSnapshot().active.source.url).toBe(fakeUrl('a'));

    fireEvent.click(button(container, 2));
    expect(getFakeAdapter('a').pause).toHaveBeenCalled();
  });

  it('does nothing when disabled', () => {
    const { container } = render(
      <>
        <PlayerButton disabled source={source('a')} />
        <PlayerButton alias disabled source={source('a')} />
      </>
    );

    fireEvent.click(button(container, 0));
    fireEvent.click(button(container, 1));

    expect(playerManager.getSnapshot().active).toBeNull();
  });
});
