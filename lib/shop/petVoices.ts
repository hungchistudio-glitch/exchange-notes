import { EGG_CLUES, type EggVoice } from "@/lib/shop/companionCollection";

/*
 * 每隻小寵物自己的嗓音 (Chi, 2026-12-11: 可愛嗓音＋叫聲＋獨自聲音 — 每隻有
 * 自己的音高和語速，小鹿輕柔、六角恐龍高高的冒泡音、小龍低沉一點，說字前先
 * 發出招牌叫聲，身體跟著音節動).
 *
 * When a little one says a word (components/family/CompanionWord.tsx) it
 * first makes its own call (lib/sound/interfaceSounds.ts `petCall`), then
 * says the word in the reader's own voice for that language, pitched and
 * paced as its own: `pitch` and `volume` go to the utterance, `rate`
 * multiplies the reader's rate. Its body moves on each syllable (`bounce`,
 * how much). A hatchling's call is the one it made through its shell.
 */

/** The twelve companions' calls; a hatchling's is its egg voice. */
export const COMPANION_CALLS = ["yawn", "copy", "snore", "clack", "blub", "drift", "squeak", "whirr", "hug", "twinkle", "slow", "munch"] as const;
export type CompanionCall = (typeof COMPANION_CALLS)[number];
export type PetCall = CompanionCall | EggVoice;

export type PetVoice = {
  call: PetCall;
  /** 0.5–2: how high it says the word. */
  pitch: number;
  /** Times the reader's own rate. */
  rate: number;
  /** 0–1: softer than the reader's voice where below 1. */
  volume: number;
  /** 0–1: how much its body moves on each syllable. */
  bounce: number;
};

const voice = (call: PetCall, pitch: number, rate: number, volume = 1, bounce = 0.45): PetVoice => ({ call, pitch, rate, volume, bounce });

export const PET_VOICES: Readonly<Record<string, PetVoice>> = {
  // Sleepy: slow, a little low for a fox, and a yawn first.
  "pal-fox": voice("yawn", 1.12, 0.82, 0.85, 0.3),
  // Copies whatever it hears: two blips, the second the first again.
  "pal-chameleon": voice("copy", 1.35, 1.05, 1, 0.5),
  // Napping: a little snore, then the word, half awake.
  "pal-red-panda": voice("snore", 1.3, 0.8, 0.85, 0.3),
  // Two clicks of a claw and a knock on its shell; quick.
  "pal-hermit-crab": voice("clack", 1.45, 1.12, 1, 0.55),
  // Two bubbles; round and high.
  "pal-goldfish": voice("blub", 1.6, 0.95, 1, 0.5),
  // A shimmer that floats; slow and soft.
  "pal-jellyfish": voice("drift", 1.4, 0.75, 0.8, 0.35),
  // Squeaks, very high and quick.
  "pal-bat": voice("squeak", 1.85, 1.15, 1, 0.6),
  // Wings first, the quickest of all.
  "pal-hummingbird": voice("whirr", 1.8, 1.25, 1, 0.65),
  // A soft squishy boop: a hug.
  "pal-octopus": voice("hug", 1.1, 0.9, 1, 0.5),
  // Three tiny bells, like lights in the jar.
  "pal-firefly-jar": voice("twinkle", 1.7, 1, 0.85, 0.4),
  // In no hurry at all.
  "pal-snail": voice("slow", 1.02, 0.68, 0.9, 0.25),
  // Nibbles, then the word with its mouth full.
  "pal-caterpillar": voice("munch", 1.5, 0.92, 1, 0.5),
  // The dragonling: a little lower than the rest (Chi: 小龍低沉一點).
  "hatch-dragon": voice(EGG_CLUES["hatch-dragon"].voice, 0.78, 0.92, 1, 0.45),
  "hatch-phoenix": voice(EGG_CLUES["hatch-phoenix"].voice, 1.55, 1.08, 1, 0.55),
  // Far off and deep, slow as a whale.
  "hatch-star-whale": voice(EGG_CLUES["hatch-star-whale"].voice, 0.7, 0.8, 0.95, 0.3),
  "hatch-cloud-lamb": voice(EGG_CLUES["hatch-cloud-lamb"].voice, 1.4, 0.86, 0.85, 0.4),
  // The fawn: gentle and soft (Chi: 小鹿輕柔).
  "hatch-forest-fawn": voice(EGG_CLUES["hatch-forest-fawn"].voice, 1.25, 0.82, 0.72, 0.3),
  // The axolotl: high, bubbling (Chi: 六角恐龍高高的冒泡音).
  "hatch-axolotl": voice(EGG_CLUES["hatch-axolotl"].voice, 1.9, 1.02, 1, 0.6),
  "hatch-parrot": voice(EGG_CLUES["hatch-parrot"].voice, 1.6, 1.15, 1, 0.55),
};

/** Its voice; a piece with none of its own says its word plainly, with no call. */
export function petVoice(id: string): PetVoice | null {
  return PET_VOICES[id] ?? null;
}

/* A kana, a Hangul block or a Chinese character is a syllable of its own;
   small kana (ゃ, っ…) join the one before. */
const SYLLABLE_CHAR = /[぀-ゖ゙-ヿ㐀-鿿가-힯豈-﫿]/u;
const SMALL_KANA = /[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮー]/u;
const VOWELS = /[aeiouyàáâãäåæèéêëìíîïòóôõöøœùúûüý]+/giu;

/** About how many syllables `text` is said in: what its body moves to. */
export function syllables(text: string): number {
  let count = 0, latin = "";
  for (const char of text) {
    if (SYLLABLE_CHAR.test(char)) { if (!SMALL_KANA.test(char)) count += 1; }
    else latin += char;
  }
  for (const word of latin.split(/[^\p{L}]+/u)) {
    if (!word) continue;
    const groups = word.match(VOWELS)?.length ?? 0;
    // A silent final e (English, French): "make" is one, "lune" one.
    count += Math.max(1, groups - (/[^aeiouy]e$/i.test(word) && groups > 1 ? 1 : 0));
  }
  return Math.max(1, count);
}
