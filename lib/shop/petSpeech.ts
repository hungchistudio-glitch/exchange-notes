import { petVoice, syllables } from "@/lib/shop/petVoices";
import { petCall } from "@/lib/sound/interfaceSounds";
import { getSpeechSettings, type SpeechLanguage } from "@/lib/speech";
import { playSpoken, type PlaySpokenOptions } from "@/lib/spokenWords";

/* =========================================================
   A little one says a word in its own voice (Chi, 2026-12-11: 每隻有自己的
   音高和語速…說字前先發出招牌叫聲，身體跟著音節動).

   Its call first, in the tap (iPhone says nothing unless the first speech
   of a visit starts inside one: spokenWords' `prelude` unlocks it there),
   then the word in the reader's own voice for that language, pitched and
   paced as its own (lib/shop/petVoices.ts). Its body is told of each
   syllable as it is said (`onSyllable`, its own bounce as the strength):
   the speech engines name the words they reach but not their syllables, so
   the syllables are spread over the time the word should take once it has
   begun, and stop when it ends.

   A call only before a new word (Chi chose 說新字前叫，重聽同一字不叫):
   `call: false` says it again without one.

   The audition (app/pet-voices-review) and everything said on a
   companion's close-up (components/family/CompanionWord.tsx, PetWords.tsx:
   its word, its wish, its diary, their speaker keys through `petSpoken`)
   say words through this alone.
   ========================================================= */

/** Syllables a second at the reader's rate of 1: about what the device voices manage on a single word. */
const SYLLABLES_A_SECOND = 4.2;

let beats: number[] = [];
const quiet = () => { for (const beat of beats) window.clearTimeout(beat); beats = []; };

/* What a little one is saying now, for the bubble from its mouth on the
   close-up (Chi, 2026-12-13: 對話泡泡從嘴巴出來; components/family/PetBubble.tsx). */
export type PetSaying = { id: string; text: string; lang: SpeechLanguage };
let saying: PetSaying | null = null;
const sayingWatchers = new Set<(now: PetSaying | null) => void>();
const tellSaying = (now: PetSaying | null) => {
  saying = now;
  for (const watcher of sayingWatchers) watcher(now);
};
/** Told each time a little one starts saying something, and null when it has finished. */
export function watchPetSaying(watcher: (now: PetSaying | null) => void): () => void {
  sayingWatchers.add(watcher);
  return () => { sayingWatchers.delete(watcher); };
}

export type PetSay = {
  /** Its call first: for a new word. */
  call: boolean;
  /** Each syllable as it is said, and the call: how much its body moves, 0..1. */
  onSyllable?: (strength: number) => void;
  /** The light on the word it says, when that is shown (SpokenText's key). */
  key?: string;
  onStart?: () => void;
  onEnd?: () => void;
};

/**
 * What `playSpoken` is given for `text` in `id`'s voice: for a speaker key of
 * its own (SpeakKey takes these), and for sayAsPet. A piece with no voice of
 * its own says it plainly.
 */
export function petSpoken(id: string, text: string, lang: SpeechLanguage, { call, onSyllable, key, onStart, onEnd }: PetSay): PlaySpokenOptions {
  const voice = petVoice(id);
  const readerRate = () => getSpeechSettings().rate || 1;
  const done = () => {
    quiet();
    if (saying?.id === id && saying.text === text) tellSaying(null);
    onEnd?.();
  };
  return {
    // Never a `key: undefined`: these are spread into a SpeakKey, where React reads `key` as its own.
    ...(key ? { key } : {}),
    text,
    lang,
    ...(voice ? {
      tone: { pitch: voice.pitch, volume: voice.volume },
      rate: () => readerRate() * voice.rate,
      prelude: call ? () => { onSyllable?.(voice.bounce); return petCall(voice.call); } : undefined,
    } : {}),
    onStart: () => {
      tellSaying({ id, text, lang });
      onStart?.();
      if (!onSyllable) return;
      const count = syllables(text);
      const each = 1000 / (SYLLABLES_A_SECOND * readerRate() * (voice?.rate ?? 1));
      const strength = voice?.bounce ?? 0.4;
      quiet();
      for (let i = 0; i < count; i += 1) beats.push(window.setTimeout(() => onSyllable(strength * (i === count - 1 ? 1.15 : 1)), i * each));
    },
    onEnd: done,
    onError: done,
    onCancel: done,
  };
}

/** Says `text` in `id`'s voice; a piece with no voice of its own says it plainly. */
export function sayAsPet(id: string, text: string, lang: SpeechLanguage, say: PetSay): void {
  quiet();
  playSpoken(petSpoken(id, text, lang, say));
}
