import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { forgetPace, learnPace, mouthPlan, MouthTrack, ONSET_MS, paceOf, pinyinSyllable, type MouthBeat } from "@/lib/shop/petMouth";

/* A little one's mouth follows the voice (Chi, 2026-12-20: 對準真實聲音＋依字母換嘴型). */

const shapes = (text: string, lang: Parameters<typeof mouthPlan>[1]) => mouthPlan(text, lang).map((s) => `${s.lips ? "m" : ""}${s.shape}${s.shut ? "." : ""}`);

describe("mouthPlan", () => {
  it("gives each Latin syllable its vowel's shape, the lips for m, b and p", () => {
    expect(shapes("dolphin", "en-US")).toEqual(["round", "wide"]);
    expect(shapes("banana", "en-US")).toEqual(["mopen", "open", "open"]);
    expect(shapes("make", "en-US")).toEqual(["mopen"]);
    expect(shapes("jump", "en-US")).toEqual(["round."]);
    expect(shapes("bonjour", "fr-FR")).toEqual(["mround", "round"]);
    expect(shapes("bateau", "fr-FR")).toEqual(["mopen", "round"]);
  });

  it("reads Hangul by its parts", () => {
    // 돌 round, 고 round, 래 wide; 밥: lips, open, shut.
    expect(shapes("돌고래", "ko-KR")).toEqual(["round", "round", "wide"]);
    expect(shapes("밥", "ko-KR")).toEqual(["mopen."]);
  });

  it("reads kana by row, small kana joining the one before", () => {
    expect(shapes("いるか", "ja-JP")).toEqual(["wide", "round", "open"]);
    expect(shapes("きょう", "ja-JP")).toEqual(["round", "round"]);
    expect(shapes("まんま", "ja-JP")).toEqual(["mopen", "closed", "mopen"]);
  });

  it("reads Chinese by pinyin, and guesses the same way each time until it is loaded", () => {
    expect(pinyinSyllable("hǎi").shape).toBe("open");
    expect(pinyinSyllable("tún").shape).toBe("round");
    expect(pinyinSyllable("biān")).toMatchObject({ shape: "wide", lips: true });
    expect(pinyinSyllable("xué").shape).toBe("round");
    expect(pinyinSyllable("mǐ")).toMatchObject({ shape: "wide", lips: true });
    expect(mouthPlan("海豚", "zh-TW")).toHaveLength(2);
    expect(shapes("海豚", "zh-TW")).toEqual(shapes("海豚", "zh-TW"));
  });

  it("closes between clauses, and gives each syllable its place in the text", () => {
    const plan = mouthPlan("Hi, Mama", "en-US");
    expect(plan.map((s) => s.shape)).toEqual(["wide", "closed", "open", "open"]);
    expect(plan.map((s) => s.at)).toEqual([0, 2, 4, 6]);
  });
});

describe("MouthTrack", () => {
  // The fake clock moves as each timer fires, so each syllable is sent at its own time.
  beforeEach(() => {
    vi.useFakeTimers({ now: 0 });
    window.localStorage.clear();
    forgetPace();
  });
  afterEach(() => vi.useRealTimers());
  const advance = (ms: number) => vi.advanceTimersByTime(ms);

  const record = (text: string, lang: Parameters<typeof mouthPlan>[1], rate = 1) => {
    const sent: Array<{ t: number; beat: MouthBeat | null }> = [];
    const track = new MouthTrack(mouthPlan(text, lang), lang, rate, (beat) => sent.push({ t: Date.now(), beat }), () => Date.now());
    return { track, sent };
  };

  it("opens when the sound does, not at start, and shuts at the end", () => {
    const { track, sent } = record("dolphin", "en-US");
    track.start(0);
    advance(ONSET_MS - 10);
    expect(sent).toHaveLength(0);
    advance(10);
    expect(sent[0]).toMatchObject({ t: ONSET_MS, beat: { shape: "round" } });
    advance(paceOf("en-US"));
    expect(sent[1].beat).toMatchObject({ shape: "wide", hold: true });
    // Longer than the guess: it holds until the voice ends.
    advance(400);
    expect(sent).toHaveLength(2);
    track.end();
    expect(sent[2].beat).toBeNull();
  });

  it("starts at the first boundary where the engine sends one, and follows each", () => {
    const { track, sent } = record("big red dog", "en-US");
    track.start(0);
    advance(60);
    track.boundary(0);
    expect(sent.map((s) => s.t)).toEqual([60]);
    advance(500);
    track.boundary(8);
    expect(sent[sent.length - 1]).toMatchObject({ t: 560, beat: { shape: "round", hold: true } });
  });

  it("starts again from a first boundary that comes after the guess (a voice still loading)", () => {
    const { track, sent } = record("butterfly", "en-US");
    track.start(0);
    advance(1_800);
    const early = sent.length;
    expect(early).toBeGreaterThan(0);
    track.boundary(0);
    expect(sent[early]).toMatchObject({ t: 1_800, beat: { shape: "round" } });
    // From then on, boundaries only move it on.
    track.boundary(0);
    expect(sent).toHaveLength(early + 1);
  });

  it("learns the voice's pace from the words it finishes", () => {
    const before = paceOf("en-US");
    const { track } = record("dolphin", "en-US");
    track.start(0);
    advance(ONSET_MS + 1000);
    track.end();
    const learned = paceOf("en-US");
    expect(learned).toBeGreaterThan(before);
    // Kept for the next visit.
    forgetPace();
    expect(paceOf("en-US")).toBe(learned);
    // A quicker voice brings it down again.
    learnPace("en-US", 2, 300, 1);
    expect(paceOf("en-US")).toBeLessThan(learned);
  });

  it("learns from a voice far slower than its pace, though the mouth shut first", () => {
    const before = paceOf("en-US");
    const { track, sent } = record("dolphin", "en-US");
    track.start(0);
    advance(2_300);
    expect(sent[sent.length - 1].beat).toBeNull();
    track.end();
    expect(paceOf("en-US")).toBeGreaterThan(before + 100);
  });

  it("says one word of a word-by-word run and stops there", () => {
    const { track, sent } = record("big dog", "en-US");
    track.start(0, 3);
    advance(ONSET_MS + 2000);
    expect(sent.filter((s) => s.beat).map((s) => s.beat!.shape)).toEqual(["wide"]);
    expect(sent[sent.length - 1].beat).toBeNull();
  });

  it("stopped, it shuts and says nothing more", () => {
    const { track, sent } = record("banana", "en-US");
    track.start(0);
    advance(ONSET_MS + 10);
    track.stop();
    advance(2000);
    expect(sent.map((s) => s.beat?.shape ?? null)).toEqual(["open", null]);
  });
});
