"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useRef,
  type CSSProperties,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { Keyboard, Mic, Radar } from "lucide-react";

import ClearFieldButton from "@/components/foundation/forms/ClearFieldButton";
import LexiconImageMenu from "@/components/lexicon/LexiconImageMenu";
import LexiconResults from "@/components/lexicon/LexiconResults";
import { VoiceCaptureStatus, usePressToTalk } from "@/components/lexicon/VoiceCapture";
import FriendPickerModal from "@/components/vocabulary/FriendPickerModal";
import { useVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useLexiconImageLookup from "@/hooks/lexicon/useLexiconImageLookup";
import useLexiconSave from "@/hooks/lexicon/useLexiconSave";
import useLexiconSearch from "@/hooks/lexicon/useLexiconSearch";
import useLexiconShare from "@/hooks/lexicon/useLexiconShare";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useVocabularyFriendPicker from "@/hooks/useVocabularyFriendPicker";
import useVoiceInput, { type VoiceAudioOutcome } from "@/hooks/useVoiceInput";
import { awaitsKeeping } from "@/lib/lexicon/awaitsKeeping";
import { hearText, transcribeSpeech, warmVoiceLookup } from "@/lib/lexicon/voiceLookup";
import {
  getLanguage,
  getLanguageName,
  isUnreadableScript,
} from "@/lib/languages";
import type { VocabularyItem } from "@/lib/types/app";

import styles from "./OmniLexiconConsole.module.css";
import { fillLanguage } from "@/lib/i18n/format";

/* The listening sea is its own chunk: none of it is needed until a
   microphone opens (tests/routeImportWeight.test.ts). */
const VoiceSea = dynamic(() => import("@/components/voice/VoiceSea"), { ssr: false });

/** What the console is doing, which is also what Yumi reacts to. */
export type OmniLexiconState = "idle" | "typing" | "listening" | "scanning";

type OmniLexiconConsoleProps = {
  /** Lets the Command Deck turn Yumi towards whatever the console is doing. */
  onStateChange?: (state: OmniLexiconState) => void;
};

const WAVE_BARS = 12;

/**
 * Yumi OmniLexicon — one console for every way of asking "what is this?".
 *
 * ── What this file is, and is not ──────────────────────────────────────
 *
 * It is the deck's chrome: the brackets, the sweep, the waveform, the field
 * and the three mode keys. That is the whole of its job.
 *
 * Everything underneath — the language detection, the reader's own words,
 * the dictionary, the duplicate check, the save — is
 * hooks/lexicon/useLexiconSearch, the same engine the warm Universal Search
 * sheet runs on, and the answer is drawn by the same LexiconResults with the
 * deck's tone. This used to be five hundred lines of its own result
 * rendering and its own save path, which is exactly how "the same word gives
 * a different answer in Cosmic Mode" becomes possible. It is not possible
 * now: there is one computation and two skins.
 *
 * The camera key opens the platform's photo sources here and sends the image
 * through the shared recognition pipeline. A photographed word therefore
 * lands in exactly the same result model as a typed or spoken one, without a
 * detour through the retired capture screen.
 */
export default function OmniLexiconConsole({
  onStateChange,
}: OmniLexiconConsoleProps) {
  const router = useRouter();
  const { t, language: interfaceLanguage } = useTranslation();
  const copy = t.cosmic.omni;
  const { pair: languagePair } = useDisplayLanguages();

  const { items, addItem } = useVocabulary();

  const search = useLexiconSearch({ items });
  const save = useLexiconSave({
    result: search.result,
    items,
    onSaved: addItem,
  });
  const share = useLexiconShare(
    search.result?.entry ?? null,
    search.result?.languages ?? null,
  );
  const friendPicker = useVocabularyFriendPicker();

  const consoleRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const imageLookup = useLexiconImageLookup({
    onTerm: (term, options) => search.submit(term, "image", options),
  });

  /*
   * The whole recording goes to the model, which hears a sentence to its end
   * in whatever language it was said. The browser's recogniser only captions
   * it while the reader speaks (hooks/useVoiceInput.ts).
   */
  const handleAudio = useCallback(
    async (audio: Blob): Promise<VoiceAudioOutcome> => {
      const heard = await transcribeSpeech(audio);
      if (heard.outcome !== "handled") return heard.outcome;

      search.submit(heard.text, "voice");
      return "handled";
    },
    [search],
  );

  const {
    supported: voiceSupported,
    listening,
    toggle: toggleVoice,
    phase: voicePhase,
    caption: voiceCaption,
    notice: voiceNotice,
    bindLevel: voiceLevelRef,
    held: voiceHeld,
    better: voiceBetter,
    takeBetter,
    start: startVoice,
    stop: stopVoice,
  } = useVoiceInput({
    // The caption listens in the language being learned; what was actually
    // said, in any language, comes back from the model.
    lang: getLanguage(languagePair[0]).speechTag,
    onResult: (transcript) => search.submit(transcript, "voice"),
    onAudio: handleAudio,
    onStart: warmVoiceLookup,
    transcribe: hearText,
  });
  const understanding = voicePhase === "understanding";
  /* The same key holds to talk, as every microphone does. */
  const voiceKey = usePressToTalk({
    phase: voicePhase,
    onTap: toggleVoice,
    onHoldStart: () => startVoice({ hold: true }),
    onHoldEnd: stopVoice,
  });

  const state: OmniLexiconState = listening
    ? "listening"
    : understanding || imageLookup.reading || search.status === "searching"
      ? "scanning"
      : search.query.length > 0
        ? "typing"
        : "idle";

  useEffect(() => {
    onStateChange?.(state);
  }, [onStateChange, state]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    // The keyboard would stay up over the answer.
    formRef.current?.querySelector("input")?.blur();
    search.submit();
  }

  /*
   * An answer opens under the field. On an iPhone in Safari that was below
   * the screen, all but its first line, with the core over its keep key
   * (2026-12-29). So the page comes up to the console as an answer arrives,
   * once for each, and only when the answer is not all in view already.
   */
  const answered = search.status === "ready" && search.result !== null;
  useEffect(() => {
    const box = answered ? consoleRef.current : null;
    if (!box || box.getBoundingClientRect().bottom <= window.innerHeight) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    box.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
  }, [answered]);

  /*
   * The placeholder follows the learning language, because the question a
   * learner arrives with is different in each direction: one is "I saw
   * something written I cannot read", the other is "I heard something I
   * cannot spell". It is chosen once per render from a stable input, never
   * rotated on a timer.
   */
  const learningLanguage = languagePair[0];

  const placeholder = fillLanguage(
    isUnreadableScript(learningLanguage)
      ? copy.placeholderUnreadable
      : copy.placeholderHeard,
    getLanguageName(learningLanguage, interfaceLanguage),
    interfaceLanguage,
  );

  function openSavedWord(item: VocabularyItem) {
    router.push(
      `/vocabulary?widgetAction=open-word&widgetWordId=${encodeURIComponent(
        item.id,
      )}&widgetNonce=${Date.now()}`,
    );
  }

  function sendToFriend() {
    const entry = search.result?.entry;
    const languages = search.result?.languages;

    if (!entry || !languages) return;

    friendPicker.shareCard({
      word: entry.term,
      translation: entry.translation,
      partOfSpeech: entry.partOfSpeech,
      wordLanguage: languages.sourceLanguage,
      translationLanguage: languages.glossLanguage,
      texts: {
        [languages.sourceLanguage]: entry.term,
        [languages.glossLanguage]: entry.translation,
      },
      examples: {
        [languages.sourceLanguage]: entry.termExample,
        [languages.glossLanguage]: entry.translationExample,
      },
    });
  }

  const hasAnswer =
    search.status !== "idle" || search.savedMatches.length > 0;

  return (
    <section
      ref={consoleRef}
      className={styles.console}
      data-state={state}
      aria-label={copy.label}
    >
      <span className={styles.beam} aria-hidden="true" />

      {/* No title of its own on the bridge (Chi, 2026-11-12): only what it
          is doing, while it is doing something. */}
      {(state === "listening" || state === "scanning") && (
        <div className={styles.head}>
          <p className="hud-label" role="status">
            {state === "listening" ? copy.listening : copy.scanning}
          </p>
        </div>
      )}

      {listening ? (
        /*
         * While listening the field gives way to the waveform. The input is
         * not merely disabled behind it — a keyboard and a microphone
         * competing for the same line is what makes voice search feel bolted
         * on, so the console commits to one sense at a time.
         */
        <div ref={voiceLevelRef} className={styles.waveform} aria-hidden="true">
          {/* Each bar a fixed share of the real level, highest in the
              middle: it moves only when the voice does, never on its own. */}
          {Array.from({ length: WAVE_BARS }, (_, index) => (
            <span
              key={index}
              className={styles.waveBar}
              style={{ "--bar-shape": (0.45 + 0.55 * Math.sin((Math.PI * (index + 0.5)) / WAVE_BARS)).toFixed(3) } as CSSProperties}
            />
          ))}
        </div>
      ) : (
        <form ref={formRef} className={styles.field} data-coach-target="cosmic-omni" onSubmit={handleSubmit}>
          <Radar
            size={17}
            strokeWidth={1.8}
            className="shrink-0 text-[#b8e8e5]"
            aria-hidden="true"
          />

          <input
            type="text"
            value={search.query}
            onChange={(event) => search.setQuery(event.target.value)}
            placeholder={placeholder}
            aria-label={copy.placeholder}
            enterKeyHint="search"
            autoComplete="off"
            className={styles.input}
          />

          {/* Sitting before the submit button keeps the destructive one away
              from the thumb's path to Identify. */}
          {search.query && (
            <ClearFieldButton onClear={search.reset} label={copy.clear} />
          )}

          <button
            type="submit"
            disabled={!search.query.trim() || search.status === "searching"}
            aria-label={copy.submit}
            className={styles.submit}
          >
            <Radar size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </form>
      )}

      <div className={styles.modes} role="toolbar" aria-label={copy.label}>
        <button
          type="button"
          className={styles.mode}
          data-active={!listening}
          onClick={() => formRef.current?.querySelector("input")?.focus()}
          aria-label={copy.inputText}
          title={copy.inputText}
        >
          <Keyboard size={17} strokeWidth={1.7} aria-hidden="true" />
        </button>

        {voiceSupported && (
          <button
            type="button"
            className={styles.mode}
            data-active={listening}
            data-holding={voiceKey.holding || undefined}
            aria-pressed={listening}
            {...voiceKey.bind}
            aria-label={voiceKey.holding ? t.lexicon.voice.holding : copy.inputVoice}
            title={`${copy.inputVoice} · ${t.lexicon.voice.holdHint}`}
          >
            <Mic size={17} strokeWidth={1.7} aria-hidden="true" />
          </button>
        )}

        <LexiconImageMenu
          onFile={imageLookup.handleFile}
          onCapture={({ raster, targetRect }) =>
            imageLookup.handleCapture(raster, targetRect)
          }
          busy={imageLookup.reading}
          disabled={imageLookup.reading}
          buttonClassName={styles.mode}
        />
      </div>

      {/* While it listens, the aurora sea at the bottom of the screen moves with the voice. */}
      <VoiceSea phase={voicePhase} />
      <VoiceCaptureStatus
        phase={voicePhase}
        listening={listening}
        caption={voiceCaption}
        notice={voiceNotice}
        held={voiceHeld}
        better={voiceBetter}
        onBetter={() => {
          const text = takeBetter();
          if (text) search.submit(text, "voice");
        }}
        tone="cosmic"
        compact
        className="mt-2.5"
      />

      {imageLookup.error ? (
        <p role="alert" className="mt-2.5 text-[0.75rem] text-red-300">
          {imageLookup.error}
        </p>
      ) : null}

      {hasAnswer && (
        /* The tour's card stands where the key that keeps the word does, on a
           screen of any height: a newcomer who had chosen Cosmic could not
           keep anything until they had left it (2026-12-29). It steps aside
           for the answer, as on Standard's home. */
        <div className={styles.result} data-home-search-results="" data-coach-tuck={awaitsKeeping(search, save.stateFor) ? "" : undefined}>
          <LexiconResults
            tone="cosmic"
            search={search}
            save={save}
            onOpenSaved={openSavedWord}
            onShare={() => void share.share()}
            onSend={sendToFriend}
            shareCopied={share.copied}
          />
        </div>
      )}

      {friendPicker.friendPickerItem && (
        <FriendPickerModal
          friends={friendPicker.friends}
          loading={friendPicker.friendsLoading}
          errorMessage={friendPicker.friendsError}
          sendingFriendId={friendPicker.sendingFriendId}
          onClose={friendPicker.handleClosePicker}
          onPick={friendPicker.handlePickFriend}
          onRetry={friendPicker.retryFriends}
        />
      )}
    </section>
  );
}
