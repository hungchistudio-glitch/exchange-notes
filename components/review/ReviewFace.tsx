"use client";

import type { RefObject } from "react";

import LanguageOriginBadge from "@/components/language/LanguageOriginBadge";
import PronunciationBlock from "@/components/pronunciation/PronunciationBlock";
import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import useTranslation from "@/hooks/i18n/useTranslation";
import { getLanguage } from "@/lib/languages";
import type { ReviewWord } from "@/lib/review/getTodaysReview";
import type { Answered, Instead } from "@/lib/review/question";
import { insertValues } from "@/lib/utils";

/**
 * A review card: the meaning, and the word under it once it is turned over.
 * Whichever way it was asked (components/review/ways), this is what it turns
 * over to, with what was made of the question said above it.
 */
export default function ReviewFace({ word, revealed, answered, instead, promptRef, answerRef }: {
  word: ReviewWord;
  revealed: boolean;
  answered?: Answered | null;
  /** Why it was not asked the way the reader chose. */
  instead?: Instead;
  promptRef: RefObject<HTMLParagraphElement | null>;
  answerRef: RefObject<HTMLParagraphElement | null>;
}) {
  const { t } = useTranslation();
  const copy = t.review;

  return (
    <>
      {instead && !revealed ? (
        <p className="mb-4 text-[0.8125rem] leading-5 text-ink-soft" data-review-instead={instead}>
          {copy.ways.instead[instead]}
        </p>
      ) : null}
      <div className="flex items-center justify-between gap-3">
        {answered ? (
          <p className="text-[0.8125rem] font-semibold text-ink-soft" role="status" data-review-answered={answered}>
            {copy.ways.result[answered]}
          </p>
        ) : (
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            {copy.vocabulary}
          </p>
        )}
        <div className="flex items-center gap-2">
          <LanguageOriginBadge
            language={word.translationLanguage}
            size="sm"
          />

          <SpeakKey
            text={word.translation}
            lang={getLanguage(word.translationLanguage).speechTag}
            label={insertValues(
              t.vocabulary.detail.listenAriaLabel,
              { text: word.translation },
            )}
            iconSize={13}
            className="hit-44 relative flex h-9 w-9 items-center justify-center rounded-full border border-line"
          />
        </div>
      </div>

      <p ref={promptRef} tabIndex={-1} className="mt-4 text-[2.25rem] font-bold tracking-[-0.02em]" data-review-word="">
        <SpokenText
          text={word.translation}
          lang={getLanguage(word.translationLanguage).speechTag}
        />
      </p>

      {/*
        How to say it, written down.

        This screen had a speaker key and no reading at all — 686 lines
        of the one surface where somebody is actively trying to recall a
        word, and nothing on it said how the word sounds unless they
        could play audio. On a train, in a lecture, next to a sleeping
        child, the card was mute and silent both.

        PronunciationBlock is the rule already written down elsewhere in
        the app: IPA for en, es, fr and it, and zhuyin *and* pinyin for
        Traditional Chinese — both, not whichever came back first. It
        fetches its own, batched into one request per language per tick,
        so a review session of forty cards is a request rather than
        forty.
      */}
      <PronunciationBlock
        className="mt-2"
        entries={[
          {
            text: word.translation,
            language: word.translationLanguage,
          },
        ]}
      />

      {revealed && (
        <>
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-5">
            <div className="min-w-0">
              <p ref={answerRef} tabIndex={-1} className="scroll-mb-44 break-words text-2xl font-bold">
                <SpokenText
                  text={word.term}
                  lang={getLanguage(word.termLanguage).speechTag}
                />
              </p>

              <PronunciationBlock
                className="mt-1.5"
                entries={[
                  {
                    text: word.term,
                    language: word.termLanguage,
                  },
                ]}
              />
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <LanguageOriginBadge
                language={word.termLanguage}
                size="sm"
              />

              <SpeakKey
                text={word.term}
                lang={getLanguage(word.termLanguage).speechTag}
                label={insertValues(
                  t.vocabulary.detail.listenAriaLabel,
                  { text: word.term },
                )}
                iconSize={13}
                className="hit-44 relative flex h-9 w-9 items-center justify-center rounded-full border border-line"
              />
            </div>
          </div>

          {/*
            Each example in the voice of the language it is written in,
            read off the word rather than assumed. The two used to be
            hard-coded en-US and zh-TW, so a French card's example was
            read aloud in Mandarin.
          */}
          {(
            [
              [word.termExample, word.termLanguage],
              [
                word.translationExample,
                word.translationLanguage,
              ],
            ] as const
          ).map(([example, language]) =>
            example ? (
              <div
                key={language}
                className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3"
              >
                <p className="min-w-0 text-sm leading-6">
                  <SpokenText text={example} lang={getLanguage(language).speechTag} tapToStart />
                </p>
                <SpeakKey
                  text={example}
                  lang={getLanguage(language).speechTag}
                  label={insertValues(
                    t.vocabulary.detail.listenAriaLabel,
                    { text: example },
                  )}
                  iconSize={13}
                  className="flex h-9 w-9 shrink-0 items-center justify-center"
                />
              </div>
            ) : null,
          )}
        </>
      )}
    </>
  );
}
