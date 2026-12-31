"use client";

import { X } from "lucide-react";
import type { CSSProperties, Ref } from "react";

import { VoiceCaptureStatus, VoiceMicButton } from "@/components/lexicon/VoiceCapture";
import useTranslation from "@/hooks/i18n/useTranslation";
import type useVoiceInput from "@/hooks/useVoiceInput";

import styles from "./WordSculpture.module.css";

/* =========================================================
   Word Yumi's search (Chi, 2026-11-29: 打字飛過去; put right, 2026-12-31)

   It stands at the top of the room and never scrolls away. It was over the
   list, under the stage: on a phone the sheet of the word it found came up
   over it after two letters, and the reader typed the rest unseen.
   ========================================================= */

export default function WordYumiFinder({
  query,
  onQuery,
  onTyping,
  onDone,
  voice,
  cosmic,
  field,
  piece,
}: {
  query: string;
  onQuery: (query: string) => void;
  /** The field has the reader's fingers, or has been left. */
  onTyping: (typing: boolean) => void;
  /** The keyboard's own search key. */
  onDone: () => void;
  voice: ReturnType<typeof useVoiceInput>;
  cosmic: boolean;
  field: Ref<HTMLInputElement>;
  piece: { "data-condense": string; style: CSSProperties };
}) {
  const { t } = useTranslation();
  const copy = t.wordYumi;
  return (
    <div className={styles.finder}>
      <div className={styles.searchRow} {...piece}>
        <div className={styles.searchField}>
          <input
            ref={field}
            type="search"
            className={styles.search}
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            onFocus={() => onTyping(true)}
            onBlur={() => onTyping(false)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              onDone();
            }}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={copy.search}
            aria-label={copy.search}
            data-word-yumi-search=""
          />
          {query ? (
            <button
              type="button"
              className={styles.clear}
              aria-label={t.common.clearField}
              // The field keeps the keyboard: what is cleared is typed again.
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onQuery("")}
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        {/* The library search's own microphone (Chi, 2026-11-29: 像收尋單字收音時的動畫及設定):
            its ring swells with the voice, it holds to talk, and a new dictation starts from an
            empty field. */}
        {voice.supported ? (
          <VoiceMicButton
            phase={voice.phase}
            listening={voice.listening}
            levelRef={voice.bindLevel}
            onPress={() => {
              if (!voice.listening) onQuery("");
              voice.toggle();
            }}
            hold={{
              start: () => { onQuery(""); voice.start({ hold: true }); },
              stop: voice.stop,
            }}
            labels={{ idle: copy.voiceFind, listening: copy.voiceStop }}
            iconSize={16}
            className={styles.key}
            idleClassName=""
            activeClassName={styles.keyListening}
          />
        ) : null}
      </div>
      {/* What the microphone could not do, and the way to turn it on (micNoticeFor). */}
      {voice.listening ? null : (
        <VoiceCaptureStatus
          phase={voice.phase}
          listening={voice.listening}
          notice={voice.notice}
          better={voice.better}
          onBetter={() => {
            const text = voice.takeBetter();
            if (text) onQuery(text);
          }}
          tone={cosmic ? "cosmic" : "warm"}
          compact
          className={styles.voiceStatus}
        />
      )}
    </div>
  );
}
