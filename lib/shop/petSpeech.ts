import { loadChinese, mouthPlan, MouthTrack, OPENING, type MouthBeat, type MouthShape } from "@/lib/shop/petMouth";
import { petVoice } from "@/lib/shop/petVoices";
import { petCall, petCallNotes } from "@/lib/sound/interfaceSounds";
import { getSpeechSettings, type SpeechLanguage } from "@/lib/speech";
import { playSpoken, type PlaySpokenOptions } from "@/lib/spokenWords";

/* =========================================================
   A little one says a word in its own voice (Chi, 2026-12-11: 每隻有自己的
   音高和語速…說字前先發出招牌叫聲，身體跟著音節動).

   Its call first, in the tap (iPhone says nothing unless the first speech
   of a visit starts inside one: spokenWords' `prelude` unlocks it there),
   then the word in the reader's own voice for that language, pitched and
   paced as its own (lib/shop/petVoices.ts).

   Its mouth says what it says (Chi, 2026-12-20: 嘴巴應該要對嘴張合; chose
   對準真實聲音＋依字母換嘴型): each syllable in the shape its vowel makes,
   laid over the time the voice really takes, opening when the sound does
   and shutting when it ends (lib/shop/petMouth.ts); its call's mouth is
   read from the call's own notes. Its body bounces on each syllable as it
   always has (`onSyllable`, its own bounce as the strength).

   A call only before a new word (Chi chose 說新字前叫，重聽同一字不叫):
   `call: false` says it again without one.

   The audition (app/pet-voices-review) and everything said on a
   companion's close-up (components/family/CompanionWord.tsx, PetWords.tsx:
   its word, its wish, its diary, their speaker keys through `petSpoken`)
   say words through this alone.
   ========================================================= */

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

/**
 * Each syllable as it is heard, and each note of its call: how much its body
 * moves (0..1) and what its mouth does (lib/shop/petMouth.ts). Null when the
 * voice stops: its mouth shuts.
 */
export type OnSyllable = (strength: number, mouth: MouthBeat | null) => void;

export type PetSay = {
  /** Its call first: for a new word. */
  call: boolean;
  onSyllable?: OnSyllable;
  /** The light on the word it says, when that is shown (SpokenText's key). */
  key?: string;
  onStart?: () => void;
  onEnd?: () => void;
};

/* A note of its call, as a mouth makes it: a breath or a low note round, a
   squeak wide, the rest open. */
const callShape = (pitch: number): MouthShape => (pitch < 450 ? "round" : pitch > 1900 ? "wide" : "open");

/**
 * Plays `id`'s call and moves its mouth with the call's notes. Returns how
 * long the call lasts, ms (0: nothing can be heard, and nothing moves).
 */
export function callAsPet(id: string, onSyllable?: OnSyllable): number {
  const voice = petVoice(id);
  if (!voice) return 0;
  const ms = petCall(voice.call);
  if (ms <= 0 || !onSyllable) return ms;
  petCallNotes(voice.call).forEach((note, i) => {
    const shape = callShape(note.pitch);
    const mouth: MouthBeat = { shape, lips: false, shut: false, ms: Math.max(60, note.ms), open: OPENING[shape] * (0.55 + 0.45 * note.loud), hold: false };
    // A full bounce on its first note, a small one on each after.
    const strength = voice.bounce * (i ? 0.35 : 1) * (0.5 + 0.5 * note.loud);
    beats.push(window.setTimeout(() => onSyllable(strength, mouth), note.at));
  });
  return ms;
}

/**
 * What `playSpoken` is given for `text` in `id`'s voice: for a speaker key of
 * its own (SpeakKey takes these), and for sayAsPet. A piece with no voice of
 * its own says it plainly.
 */
export function petSpoken(id: string, text: string, lang: SpeechLanguage, { call, onSyllable, key, onStart, onEnd }: PetSay): PlaySpokenOptions {
  const voice = petVoice(id);
  const readerRate = () => getSpeechSettings().rate || 1;
  // Chinese is read by its pinyin, a large table: fetched now, ready by the time it speaks.
  if (onSyllable && lang.toLowerCase().startsWith("zh")) void loadChinese();
  let track: MouthTrack | null = null;
  const done = () => {
    quiet();
    if (track) track.stop();
    else onSyllable?.(0, null);
    track = null;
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
      prelude: call ? () => callAsPet(id, onSyllable) : undefined,
    } : {}),
    onStart: () => {
      tellSaying({ id, text, lang });
      onStart?.();
    },
    ...(onSyllable ? {
      onSound: (kind: "start" | "boundary" | "end", _key: string, char: number, till: number) => {
        if (kind === "start") {
          const strength = voice?.bounce ?? 0.4;
          track ??= new MouthTrack(mouthPlan(text, lang), lang, readerRate() * (voice?.rate ?? 1), (mouth, last) => {
            onSyllable(mouth ? strength * (last ? 1.15 : 1) : 0, mouth);
          });
          track.start(char, till);
        } else if (kind === "boundary") track?.boundary(char);
        else track?.end();
      },
    } : {}),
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
