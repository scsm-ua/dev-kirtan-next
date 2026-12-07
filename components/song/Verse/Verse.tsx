'use client';
import classnames from 'classnames';
import { Fragment, useMemo } from 'react';

import './Verse.scss';
import Collapse from '@/components/common/Collapse/Collapse';
import LearnVerse from '@/components/song/Verse/LearnVerse';
import VerseText from '@/components/song/Verse/VerseText';
import VerseTranslation, { isImageOnlyLine } from '@/components/song/Verse/VerseTranslation';
import VerseWbw from '@/components/song/Verse/VerseWbw';

import { groupLines, processTranslationLines } from '@/other/utils';
import type { TSong, TVerse } from '@/types/song';
import type { TViewMode, TWbwMode } from '@/types/common';
import { VIEW_MODE, WBW_MODE } from '@/types/common';

/**/
type Props = {
  hasWbw: boolean;
  fullInlineWbw: boolean;
  forceInline?: boolean;
  length: number;
  meta: TSong['meta'];
  mode: TViewMode;
  /** False when no verse text follows the subtitle: verse mode then hides the subtitle. See `getSubtitlesWithVerses`. */
  subtitleHasVerses?: boolean;
  verse: TVerse;
  wbwMode?: TWbwMode;
};

/** Images of the translation: the only part of it that verse mode shows. */
function getTranslationImages(translationLines: string[]) {
  return translationLines.filter(isImageOnlyLine);
}

/** Whether verse mode shows anything of the verse besides its subtitle. */
function hasVerseModeContent(verse: TVerse, meta: TSong['meta']) {
  const { number, text, translation, word_by_word } = verse;
  if (!number && meta?.styles?.verses?.inline?.bold === false) {
    return false;
  }
  return (
    text?.length > 0 ||
    word_by_word?.length > 0 ||
    getTranslationImages(processTranslationLines(translation, 'VerseTranslation')).length > 0
  );
}

/**
 * Per verse: whether its subtitle is followed by something that verse mode
 * shows, in the verse itself or in the next ones up to the next subtitle.
 * A subtitle over translation-only verses (a commentary, a footnote) is not.
 */
export function getSubtitlesWithVerses(verses: TVerse[], meta: TSong['meta']): boolean[] {
  const result: boolean[] = new Array(verses.length).fill(false);
  let followed = false;
  for (let i = verses.length - 1; i >= 0; i--) {
    followed = followed || hasVerseModeContent(verses[i], meta);
    result[i] = followed;
    if (verses[i].subtitle?.length > 0) {
      followed = false;
    }
  }
  return result;
}

/**
 *
 */
function Verse({
  hasWbw,
  fullInlineWbw,
  forceInline,
  length,
  meta,
  mode,
  subtitleHasVerses = true,
  verse,
  wbwMode = WBW_MODE.CLASSICAL
}: Props) {
  const { number, subtitle, text, translation, word_by_word, inline_word_by_word } = verse;

  // Hide a verse entirely when the active single mode would render nothing
  // but its number: an original-only verse in translation mode, or a
  // translation-only verse in verse mode.
  const hasOriginal = text?.length > 0 || word_by_word?.length > 0;
  const hasTranslation = translation?.length > 0 || subtitle?.length > 0;
  const translationLines = useMemo(
    () => processTranslationLines(translation, 'VerseTranslation'),
    [translation]
  );
  const translationImages = useMemo(
    () => getTranslationImages(translationLines),
    [translationLines]
  );
  const hasTranslationImages = translationImages.length > 0;
  // Verse mode hides a subtitle that no verse follows.
  const showSubtitle = subtitle?.length > 0 && (mode !== VIEW_MODE.VERSE || subtitleHasVerses);
  if (mode === VIEW_MODE.TRANSLATION && !hasTranslation) {
    return null;
  }
  if (mode === VIEW_MODE.VERSE && !hasOriginal && !showSubtitle && !hasTranslationImages) {
    return null;
  }
  if (
    mode === VIEW_MODE.VERSE &&
    !number &&
    meta?.styles?.verses?.inline?.bold === false
  ) {
    return null;
  }

  const isWide = mode === VIEW_MODE.TRANSLATION;
  // Per-verse learn flag: when the song is in inline mode but this verse
  // lacks per-word data, fall back to the classical view for this verse.
  const verseHasInline = !!inline_word_by_word;
  const isLearn = fullInlineWbw && wbwMode === WBW_MODE.INLINE && verseHasInline;

  const showVerse = mode === VIEW_MODE.VERSE || mode === VIEW_MODE.ALL;
  const showTranslation = mode === VIEW_MODE.TRANSLATION || mode === VIEW_MODE.ALL;
  const showWbwBlock =
    hasWbw &&
    mode !== VIEW_MODE.TRANSLATION &&
    (wbwMode === WBW_MODE.CLASSICAL ||
      (wbwMode === WBW_MODE.INLINE && !verseHasInline) ||
      // Debug: hotkey-forced inline shows the classical block too so the
      // (correct) source data is visible alongside the potentially broken
      // inline rendering.
      (wbwMode === WBW_MODE.INLINE && forceInline));

  const stCls = (classnames as any)(
    'Verse__subtitles',
    mode === VIEW_MODE.TRANSLATION && 'Verse__subtitles--large'
  );

  return (
    <div className={(classnames as any)('Verse', verse.isLong && 'Verse--long')} data-mode={mode}>
      {showSubtitle && (
        <div className={stCls}>
          {groupLines(subtitle).map((group, index) => (
            <div key={index}>
              {group.map((s, i) => (
                <Fragment key={i}>
                  {i > 0 && <br />}
                  {s}
                </Fragment>
              ))}
            </div>
          ))}
        </div>
      )}

      {length > 1 && number && (
        <header className="Verse__header">
          <p className="Verse__title">{number}</p>
        </header>
      )}

      {text?.length > 0 && (
        <>
          <Collapse
            defaultOpen={showVerse && !isLearn}
            open={showVerse && !isLearn}
          >
            <VerseText hasNumber={!!number} meta={meta} text={text} />
          </Collapse>

          {fullInlineWbw && inline_word_by_word && (
            <Collapse
              defaultOpen={showVerse && isLearn}
              open={showVerse && isLearn}
            >
              <LearnVerse
                hasNumber={!!number}
                lines={inline_word_by_word}
                meta={meta}
                text={text}
              />
            </Collapse>
          )}
        </>
      )}

      {hasWbw && word_by_word?.length > 0 && (
        <Collapse defaultOpen={showWbwBlock} open={showWbwBlock}>
          <VerseWbw lines={word_by_word} />
        </Collapse>
      )}

      {translation?.length > 0 && (
        <Collapse defaultOpen={showTranslation} open={showTranslation}>
          <VerseTranslation
            isWide={isWide}
            isWBW={hasWbw}
            lines={translationLines}
          />
        </Collapse>
      )}

      {hasTranslationImages && (
        <Collapse defaultOpen={mode === VIEW_MODE.VERSE} open={mode === VIEW_MODE.VERSE}>
          <VerseTranslation
            imagesOnly
            isWide={false}
            isWBW={hasWbw}
            lines={translationImages}
          />
        </Collapse>
      )}
    </div>
  );
}

/**/
export default Verse;


