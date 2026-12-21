import type { SpeechLanguage } from "@/lib/speech";

/* =========================================================
   A little one's mouth as it says a word (Chi, 2026-12-20: 嘴巴應該要對嘴張合;
   chose 對準真實聲音＋依字母換嘴型).

   It used to open on a guess: a kick at each syllable from the speech's
   `start`, which comes a sixth of a second before anything is heard, two
   quick flicks for "dolphin" and then shut for the rest of the word. Now:

   - What it says is cut into syllables, each with the shape its vowel makes
     (`mouthPlan`): shut for m, b, p before it, open for a, round for o and
     u, wide for e and i. Korean by its letters' parts; kana by their row;
     Chinese by the character's pinyin (loaded on first use, `loadChinese`);
     a kanji, whose reading needs the server, by a steady guess.
   - The syllables are laid over the time the word really takes
     (`MouthTrack`): they begin when the sound does (the engine's first word
     boundary, or a sixth of a second after `start` where there are none),
     each word boundary puts the mouth back on its word, and it shuts on the
     engine's `end`. How long a syllable takes is learned per language from
     every word it finishes (`learnPace`), so the next is laid out better.
   - Its call is the app's own sound, so its notes are known exactly
     (interfaceSounds.ts, `petCallNotes`), and the mouth opens on each.
   ========================================================= */

export type MouthShape = "closed" | "open" | "round" | "wide";

/** One syllable as the mouth says it. */
export type MouthSyllable = {
  /** Where it begins in the text, a character offset (a boundary finds it). */
  at: number;
  /** Its vowel's shape; "closed" for a hum (ん, a pause). */
  shape: MouthShape;
  /** Begun with the lips together (m, b, p): shut first, then open. */
  lips: boolean;
  /** Ended with them together (jump, 밥): shut again before the next. */
  shut: boolean;
  /** How long against the others: 1 a plain syllable. */
  weight: number;
};

/**
 * One syllable said now, as the soul is told it (souls/soul.ts, `speak`):
 * its shape, how long it lasts, how far it opens, and whether it holds
 * open past its length (the last of a word, until the voice ends).
 */
export type MouthBeat = {
  shape: MouthShape;
  lips: boolean;
  shut: boolean;
  ms: number;
  open: number;
  hold: boolean;
};

/** How far each shape opens, at most. */
export const OPENING: Record<MouthShape, number> = { open: 0.9, round: 0.72, wide: 0.62, closed: 0.12 };

// ------------------------------------------------------------------ letters

const OPEN = /[aàáâãäåæāǎ]/u;
const ROUND = /[oòóôõöøōǒuùúûüūǔǖǘǚǜœ]/u;
const LATIN_VOWELS = /[aeiouyàáâãäåæèéêëìíîïòóôõöøœùúûüýāēīōūǎěǐǒǔǖǘǚǜ]+/giu;
const LIPS = /[mbp]/i;

/** A Latin vowel group's shape: au, eau, ou, oo and eu are round whatever they start with. */
function latinShape(group: string): MouthShape {
  const g = group.toLowerCase();
  if (/^(e?au|ou|oo|eu|oi)/u.test(g)) return "round";
  const first = g[0];
  if (OPEN.test(first)) return "open";
  if (ROUND.test(first)) return "round";
  return "wide";
}

function latinWord(word: string, at: number, out: MouthSyllable[]) {
  const groups = [...word.matchAll(LATIN_VOWELS)];
  // A silent final e (English, French): "make" is one, "lune" one (petVoices.ts, syllables).
  if (groups.length > 1 && /[^aeiouy]e$/i.test(word)) groups.pop();
  if (!groups.length) {
    // No vowel at all ("hmm", "pst"): a hum.
    out.push({ at, shape: "closed", lips: LIPS.test(word), shut: true, weight: 0.8 });
    return;
  }
  let last = 0;
  groups.forEach((group, i) => {
    const start = group.index!;
    const before = word.slice(last, start);
    // "ph" is an f: the lips do not meet.
    const onset = before.replace(/ph/gi, "f");
    const lips = LIPS.test(onset.slice(-1));
    const end = start + group[0].length;
    const after = i === groups.length - 1 ? word.slice(end) : "";
    const shut = i === groups.length - 1 && /[mbp]$/i.test(after.replace(/e$/i, ""));
    const consonants = onset.length + after.length;
    out.push({
      at: at + (i === 0 ? 0 : last),
      shape: latinShape(group[0]),
      lips,
      shut,
      weight: Math.min(1.6, 0.85 + consonants * 0.12 + (group[0].length > 1 ? 0.15 : 0)),
    });
    last = end;
  });
}

// Hangul: a block's own parts say its shape.
const HANGUL_LIPS = new Set([6, 7, 8, 17]); // ㅁ ㅂ ㅃ ㅍ
const HANGUL_SHUT = new Set([10, 14, 16, 17, 18, 26]); // ㄻ ㄿ ㅁ ㅂ ㅄ ㅍ
const HANGUL_ROUND = new Set([8, 9, 10, 11, 12, 13, 14, 15, 16, 17]); // ㅗ ㅘ ㅙ ㅚ ㅛ ㅜ ㅝ ㅞ ㅟ ㅠ
const HANGUL_OPEN = new Set([0, 2, 4, 6]); // ㅏ ㅑ ㅓ ㅕ

function hangul(char: string, at: number): MouthSyllable | null {
  const code = char.codePointAt(0)! - 0xac00;
  if (code < 0 || code > 11171) return null;
  const initial = Math.floor(code / 588), medial = Math.floor((code % 588) / 28), final = code % 28;
  return {
    at,
    shape: HANGUL_ROUND.has(medial) ? "round" : HANGUL_OPEN.has(medial) ? "open" : "wide",
    lips: HANGUL_LIPS.has(initial),
    shut: HANGUL_SHUT.has(final),
    weight: final ? 1.15 : 1,
  };
}

// Kana by their row. Small ゃゅょ change the one before; っ and ー lengthen it.
const KANA_ROWS: Array<[MouthShape, string]> = [
  ["open", "あかさたなはまやらわがざだばぱアカサタナハマヤラワガザダバパ"],
  ["wide", "いきしちにひみりぎじぢびぴイキシチニヒミリギジヂビピえけせてねへめれげぜでべぺエケセテネヘメレゲゼデベペ"],
  ["round", "うくすつぬふむゆるぐずづぶぷヴウクスツヌフムユルグズヅブプおこそとのほもよろをごぞどぼぽオコソトノホモヨロヲゴゾドボポ"],
];
const KANA_LIPS = "まみむめもばびぶべぼぱぴぷぺぽマミムメモバビブベボパピプペポ";
const SMALL_OPEN = "ゃャぁァゎヮ", SMALL_ROUND = "ゅュょョぅゥぉォ", SMALL_WIDE = "ぃィぇェ";

function kanaShape(char: string): MouthShape | null {
  for (const [shape, row] of KANA_ROWS) if (row.includes(char)) return shape;
  return null;
}

// Chinese: the character's pinyin, once it is loaded (it is a large table).
let readChinese: ((char: string) => string | null) | null = null;
let loadingChinese: Promise<void> | null = null;
/** Starts loading Chinese readings; the mouth guesses until they come. */
export function loadChinese(): Promise<void> {
  loadingChinese ??= import("@/lib/pinyin")
    .then(({ toPinyin }) => { readChinese = toPinyin; })
    .catch(() => { loadingChinese = null; });
  return loadingChinese;
}

const CJK = /[㐀-鿿豈-﫿]/u;

/** A pinyin syllable's shape: its initial for the lips, its final for the vowel. */
export function pinyinSyllable(reading: string): Pick<MouthSyllable, "shape" | "lips" | "shut"> {
  const plain = reading.normalize("NFD").replace(/[̀-ͯ]/gu, (mark) => (mark === "̈" ? "v" : "")).toLowerCase().replace(/[^a-zv]/g, "");
  const initial = plain.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?/)![0];
  let final = plain.slice(initial.length);
  // After j, q, x and y a u is a ü.
  if (/^[jqxy]$/.test(initial)) final = final.replace(/^u/, "v");
  const shape: MouthShape =
    /^i?an$|^ian/.test(final) && final.startsWith("i") ? "wide"
      : final.includes("a") ? "open"
        : /[ouv]/.test(final) ? "round"
          : final === "e" || final === "er" || final === "en" || final === "eng" ? "open"
            : "wide";
  return { shape, lips: /^[bpm]$/.test(initial), shut: false };
}

/** A steady guess for a character whose reading is not to hand: the same one every time. */
function guessed(char: string): MouthShape {
  const shapes: MouthShape[] = ["open", "wide", "round", "open", "wide"];
  return shapes[(char.codePointAt(0) ?? 0) % shapes.length];
}

const PAUSE = /[,.;:!?，。、；：！？…]/u;

/** What `text` is said as, syllable by syllable, for the mouth. */
export function mouthPlan(text: string, lang: SpeechLanguage): MouthSyllable[] {
  const out: MouthSyllable[] = [];
  const chars = Array.from(text);
  let offset = 0;
  let latin = "", latinAt = 0;
  const flushLatin = () => {
    if (latin) latinWord(latin, latinAt, out);
    latin = "";
  };
  const chinese = lang.startsWith("zh");
  chars.forEach((char) => {
    const at = offset;
    offset += char.length;
    const kana = kanaShape(char);
    const korean = hangul(char, at);
    if (korean || kana || CJK.test(char) || "ゃゅょャュョぁぃぅぇぉァィゥェォゎヮっッーんン".includes(char)) flushLatin();
    if (korean) { out.push(korean); return; }
    if (kana) { out.push({ at, shape: kana, lips: KANA_LIPS.includes(char), shut: false, weight: 1 }); return; }
    const before = out[out.length - 1];
    if (SMALL_OPEN.includes(char) || SMALL_ROUND.includes(char) || SMALL_WIDE.includes(char)) {
      if (before) before.shape = SMALL_OPEN.includes(char) ? "open" : SMALL_ROUND.includes(char) ? "round" : "wide";
      return;
    }
    if (char === "っ" || char === "ッ") { if (before) { before.shut = true; before.weight += 0.6; } return; }
    if (char === "ー") { if (before) before.weight += 0.9; return; }
    if (char === "ん" || char === "ン") { out.push({ at, shape: "closed", lips: false, shut: false, weight: 0.9 }); return; }
    if (CJK.test(char)) {
      const reading = chinese || !lang.startsWith("ja") ? readChinese?.(char) ?? null : null;
      out.push(reading
        ? { at, ...pinyinSyllable(reading), weight: 1 }
        // A kanji is often two morae; its reading needs the server.
        : { at, shape: guessed(char), lips: false, shut: false, weight: lang.startsWith("ja") ? 1.6 : 1 });
      return;
    }
    if (/\p{L}/u.test(char)) {
      if (!latin) latinAt = at;
      latin += char;
      return;
    }
    flushLatin();
    // Between sentences and clauses the mouth closes for a moment.
    if (PAUSE.test(char) && out.length) out.push({ at, shape: "closed", lips: false, shut: true, weight: 0.7 });
  });
  flushLatin();
  // A pause at the very end is only silence: the engine's end closes it.
  if (out.length > 1 && out[out.length - 1].shape === "closed" && PAUSE.test(chars[chars.length - 1] ?? "")) out.pop();
  return out.length ? out : [{ at: 0, shape: "open", lips: false, shut: false, weight: 1 }];
}

// ------------------------------------------------------------------- pace

/** How long a syllable of weight 1 takes at the reader's rate of 1, ms, per language, until learned. */
const PACE: Record<string, number> = { zh: 330, ja: 170, ko: 250, en: 260, es: 210, fr: 230, it: 220 };
const PACE_KEY = "exchange-notes.pet-mouth-pace";
/** The silence a voice leaves after its last syllable before it says it has ended, ms. */
const TAIL_MS = 110;
/** From `start` to the first sound, where the engine sends no boundary to say so, ms (measured: 128–170). */
export const ONSET_MS = 150;

const langOf = (lang: SpeechLanguage) => lang.slice(0, 2).toLowerCase();
let learned: Record<string, number> | null = null;
function paces(): Record<string, number> {
  if (learned) return learned;
  learned = {};
  try {
    const kept = JSON.parse(window.localStorage.getItem(PACE_KEY) ?? "{}") as Record<string, unknown>;
    for (const [key, value] of Object.entries(kept)) if (typeof value === "number" && value > 60 && value < 900) learned[key] = value;
  } catch { /* Nothing kept, or nothing readable: the defaults. */ }
  return learned;
}

/** How long a syllable of weight 1 takes in `lang` at rate 1, ms. */
export function paceOf(lang: SpeechLanguage): number {
  const key = langOf(lang);
  return paces()[key] ?? PACE[key] ?? 240;
}

/** A word said: `weight` of syllables in `ms` at `rate`. The pace moves a third of the way toward it. */
export function learnPace(lang: SpeechLanguage, weight: number, ms: number, rate: number) {
  if (weight < 0.8 || ms < 80) return;
  const measured = ((ms - TAIL_MS) / weight) * rate;
  // Far outside what a voice does (an engine that said it had ended seconds late): not learned.
  if (!(measured > 30 && measured < 1500)) return;
  const each = Math.min(900, Math.max(80, measured));
  const key = langOf(lang);
  const all = paces();
  all[key] = Math.round((all[key] ?? PACE[key] ?? 240) * 0.66 + each * 0.34);
  try { window.localStorage.setItem(PACE_KEY, JSON.stringify(all)); } catch { /* Not kept: learned again next visit. */ }
}

/** Forgets what was learned (tests). */
export function forgetPace() {
  learned = null;
}

// ------------------------------------------------------------------ track

/**
 * The mouth laid over the voice: told the engine's moments, it sends each
 * syllable as it is heard, and null when the voice stops.
 */
export class MouthTrack {
  private timer: number | null = null;
  /** The syllables of the utterance being said: [from, to). */
  private from = 0;
  private to = 0;
  private next = 0;
  private soundAt = -1;
  /** Begun on the guess (ONSET_MS after `start`), not on a boundary. */
  private guessed = false;
  private stopped = false;

  constructor(
    private readonly plan: readonly MouthSyllable[],
    private readonly lang: SpeechLanguage,
    /** The voice's rate (the reader's times its own). */
    private readonly rate: number,
    /** Each syllable as it is heard (`last`: the utterance's last), and null when the voice stops. */
    private readonly send: (beat: MouthBeat | null, last: boolean) => void,
    private readonly now: () => number = () => performance.now(),
  ) {}

  private clear() {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
  }

  /** The first syllable at or after `char`. */
  private indexAt(char: number) {
    const found = this.plan.findIndex((syllable) => syllable.at >= char);
    return found < 0 ? this.plan.length : found;
  }

  /** Says syllables from `index` on, one after another, from now. */
  private run(index: number) {
    this.clear();
    if (this.stopped || index >= this.to) return;
    if (this.soundAt < 0) this.soundAt = this.now();
    const syllable = this.plan[index];
    const last = index === this.to - 1;
    const ms = Math.max(70, (paceOf(this.lang) * syllable.weight) / this.rate);
    this.next = index + 1;
    this.send({ shape: syllable.shape, lips: syllable.lips, shut: syllable.shut, ms, open: OPENING[syllable.shape], hold: last }, last);
    // After the last, should the voice never say it has ended: shut a little after it should have.
    this.timer = window.setTimeout(() => (last ? this.end(false) : this.run(index + 1)), last ? ms + 1500 : ms);
  }

  /**
   * An utterance begun, saying the text from `char` to `till` (the end of
   * the text, or of one word): the sound follows ONSET_MS later, unless a
   * boundary says so first.
   */
  start(char: number, till = Infinity) {
    if (this.stopped) return;
    this.clear();
    this.soundAt = -1;
    this.guessed = false;
    this.from = this.next = this.indexAt(char);
    this.to = Math.max(this.from, this.indexAt(till));
    const from = this.from;
    this.timer = window.setTimeout(() => { this.guessed = true; this.run(from); }, ONSET_MS);
  }

  /** The engine has reached `char`: that syllable is heard now. */
  boundary(char: number) {
    if (this.stopped) return;
    const index = Math.max(this.from, Math.min(this.indexAt(char), this.to - 1));
    /* The first boundary is when the sound began. A mouth that began on the
       guess starts again from it: a voice still loading (its first word of a
       visit) can take two seconds after `start` (measured, Chrome on a Mac). */
    if (this.guessed) {
      this.guessed = false;
      this.soundAt = -1;
      this.run(index);
      return;
    }
    // Behind where the mouth already is (an engine's one boundary for a whole Chinese word): nothing changes.
    if (this.soundAt >= 0 && index < this.next) return;
    this.run(index);
  }

  /**
   * An utterance ended: the mouth shuts. When the engine said so (`heard`),
   * how long its syllables really took is learned.
   */
  end(heard = true) {
    this.clear();
    if (this.stopped) return;
    /* Shut on its own (the voice far slower than the pace): when the voice
       does end, that is still learned from, so the next word is right. */
    if (heard && this.soundAt >= 0) {
      const weight = this.plan.slice(this.from, this.to).reduce((sum, syllable) => sum + syllable.weight, 0);
      learnPace(this.lang, weight, this.now() - this.soundAt, this.rate);
      this.soundAt = -1;
    }
    this.send(null, true);
  }

  /** The voice was stopped or replaced: shut, learning nothing. */
  stop() {
    this.clear();
    if (this.stopped) return;
    this.stopped = true;
    this.send(null, true);
  }
}
