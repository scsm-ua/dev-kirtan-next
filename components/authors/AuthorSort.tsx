import classNames from 'classnames';
import { useId } from 'react';

import './AuthorSort.scss';
import { translate } from '@/other/i18n';

/**/
type Props = {
  bookId: string;
  /** The list is sorted by title. */
  byTitle: boolean;
  /** The order was picked on this page: the thumb slides to it. */
  animated: boolean;
  onChange: (byTitle: boolean) => void;
};

const OPTIONS = [
  { byTitle: false, labelKey: 'AUDIO_PAGE.SHOW_FIRST_LINES' },
  { byTitle: true, labelKey: 'AUDIO_PAGE.SHOW_TITLES' }
];

/**
 * Switch of the order of an author page: a segmented control of two radio
 * buttons with the look of the sort control of the audio page
 * (`PlaylistSort`). The order is state of the page only: it is not stored,
 * and every author page opens by first line.
 */
function AuthorSort({ animated, bookId, byTitle, onChange }: Props) {
  const name = useId();

  return (
    <div
      className={classNames(
        'AuthorSort',
        byTitle && 'AuthorSort--second',
        animated && 'AuthorSort--animated'
      )}
      role="radiogroup"
    >
      {OPTIONS.map((option) => (
        <label className="AuthorSort__option" key={option.labelKey}>
          <input
            checked={byTitle === option.byTitle}
            className="AuthorSort__input"
            name={name}
            onChange={() => onChange(option.byTitle)}
            type="radio"
          />
          <span className="AuthorSort__label">
            {translate(bookId, option.labelKey)}
          </span>
        </label>
      ))}
    </div>
  );
}

/**/
export default AuthorSort;
