"use client";

import { AlertCircle, LoaderCircle } from "lucide-react";

import { SpeakGlyph, SpokenText } from "@/components/speech/Spoken";
import type { HelloSpeech } from "@/hooks/hello/useHelloSpeech";
import useTranslation from "@/hooks/i18n/useTranslation";
import type { HelloPair, HelloSense } from "@/lib/hello/types";
import { fillLanguage } from "@/lib/i18n/format";
import { alignFurigana } from "@/lib/japanese/kana";
import { getLanguage, getLanguageName } from "@/lib/languages";

import styles from "./Hello.module.css";

/** A long word or a phrase takes a smaller size before it takes a second line. */
function sizeOf(text: string): "short" | "long" | "phrase" {
  /* A Chinese, Japanese or Korean character is as wide as two letters. */
  const width = [...text].reduce((sum, char) => sum + (/[⺀-鿿가-힯぀-ヿ]/.test(char) ? 2 : 1), 0);
  return width <= 14 ? "short" : width <= 22 ? "long" : "phrase";
}

/**
 * The word, on a card Yumi holds out: the first thing a friend sees of it,
 * without scrolling (Chi, 2026-12-31: 第一眼就是那個字). The languages, how it
 * is read and every other tongue are on the card below; this one shows the
 * same two and speaks with the same voice, so what is changed there changes
 * here.
 */
export default function HelloHeld({ sense, pair, speech }: { sense: HelloSense; pair: HelloPair; speech: HelloSpeech }) {
  const { t, language: interfaceLanguage } = useTranslation();
  const copy = t.hello;
  const [a, b] = pair;
  const side = sense[a];
  const word = side?.text.trim();
  if (!side || !word) return null;
  const meta = getLanguage(a);
  const meaning = sense[b]?.text.trim();
  const languageName = getLanguageName(a, interfaceLanguage);
  const phase = speech.phaseFor(0);
  const ruby = meta.code === "ja" && side.phonetic?.kana ? alignFurigana(word, side.phonetic.kana) : undefined;

  return (
    <div className={styles.held} data-hello-held="">
      <div className={styles.heldWords}>
        <p className={styles.heldWord} lang={meta.htmlLang} data-size={sizeOf(word)}>
          <SpokenText text={word} lang={meta.speechTag} ruby={ruby} />
        </p>
        <p className={styles.heldMeaning}>
          {meaning ? <span lang={getLanguage(b).htmlLang}>{meaning}</span> : null}
          {meaning ? " · " : null}
          {languageName}
        </p>
      </div>
      <button
        type="button"
        className={styles.heldSpeaker}
        onClick={() => {
          if (phase === "playing") speech.stop();
          else speech.play(0, side.text, a);
        }}
        disabled={!speech.supported}
        aria-label={fillLanguage(copy.play, languageName, interfaceLanguage)}
        data-phase={phase}
      >
        {phase === "loading" ? (
          <LoaderCircle size={20} className="animate-spin" aria-hidden="true" />
        ) : phase === "error" ? (
          <AlertCircle size={20} aria-hidden="true" />
        ) : (
          <SpeakGlyph playing={phase === "playing"} size={17} />
        )}
      </button>
    </div>
  );
}
