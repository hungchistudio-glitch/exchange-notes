import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { shopItem, type ShopSlot } from "@/lib/shop/catalog";
import { COMPANION_ITEMS, EGG_CLUES, HATCHLING_ITEMS } from "@/lib/shop/companionCollection";
import { PET_VOICES, petVoice, syllables } from "@/lib/shop/petVoices";
import { createOutfitRig } from "@/lib/yumi3d/outfit";
import { getSpeechSettings } from "@/lib/speech";
import { loadAllSouls } from "@/lib/yumi3d/souls/registry";

/* =========================================================
   Each little one's own voice (Chi, 2026-12-11: 可愛嗓音＋叫聲＋獨自聲音 ·
   身體跟著音節動 · 說新字前叫，重聽同一字不叫).

   Held here: every pet has a voice, a hatchling's call is the one it made
   in its shell; a word is counted in syllables in all seven languages; a
   word is said with its pitch, pace and call (and no call when it is said
   again); and on each syllable its body moves, while what holds it to her
   does not, and it is exactly as it was once it has finished talking.
   ========================================================= */

const playSpoken = vi.hoisted(() => vi.fn());
vi.mock("@/lib/spokenWords", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/spokenWords")>()), playSpoken }));
const petCall = vi.hoisted(() => vi.fn(() => 400));
vi.mock("@/lib/sound/interfaceSounds", async importOriginal => ({ ...(await importOriginal<typeof import("@/lib/sound/interfaceSounds")>()), petCall }));

const { sayAsPet } = await import("@/lib/shop/petSpeech");
const { petCallNotes } = await import("@/lib/sound/interfaceSounds");
const { ONSET_MS } = await import("@/lib/shop/petMouth");

afterEach(() => { vi.clearAllMocks(); vi.useRealTimers(); });
beforeAll(() => loadAllSouls());

const PETS = [...COMPANION_ITEMS, ...HATCHLING_ITEMS].filter(item => item.id.startsWith("pal-") || item.id.startsWith("hatch-"));

describe("A voice of its own", () => {
  it("is every pet's, and only theirs; a hatchling calls as it did in its shell", () => {
    expect(PETS).toHaveLength(19);
    expect(Object.keys(PET_VOICES).sort()).toEqual(PETS.map(item => item.id).sort());
    for (const { id } of PETS) {
      const voice = petVoice(id)!;
      expect(voice.pitch, id).toBeGreaterThanOrEqual(0.5);
      expect(voice.pitch, id).toBeLessThanOrEqual(2);
      expect(voice.volume, id).toBeGreaterThan(0);
      expect(voice.volume, id).toBeLessThanOrEqual(1);
      if (EGG_CLUES[id]) expect(voice.call, id).toBe(EGG_CLUES[id].voice);
    }
    // Chi's three: the fawn soft, the axolotl high, the dragon low.
    expect(petVoice("hatch-forest-fawn")!.volume).toBeLessThan(0.8);
    expect(petVoice("hatch-axolotl")!.pitch).toBeGreaterThan(1.8);
    expect(petVoice("hatch-dragon")!.pitch).toBeLessThan(1);
    expect(petVoice("word-locket")).toBeNull();
  });

  it("counts syllables in all seven languages", () => {
    expect(syllables("mariposa")).toBe(4);
    expect(syllables("make")).toBe(1);
    expect(syllables("serendipity")).toBe(5);
    expect(syllables("蝴蝶")).toBe(2);
    expect(syllables("ちょうちょ")).toBe(3);
    expect(syllables("고맙습니다")).toBe(5);
    expect(syllables("")).toBe(1);
  });
});

describe("Saying a word", () => {
  it("calls first, then says it in its own pitch and pace; said again, there is no call", () => {
    sayAsPet("hatch-axolotl", "mariposa", "es-ES", { call: true });
    const first = playSpoken.mock.calls[0][0];
    expect(first.tone).toEqual({ pitch: petVoice("hatch-axolotl")!.pitch, volume: 1 });
    // Its pace on top of the reader's own.
    expect(first.rate("es-ES")).toBeCloseTo((getSpeechSettings().rate || 1) * petVoice("hatch-axolotl")!.rate, 5);
    expect(first.prelude()).toBe(400);
    expect(petCall).toHaveBeenCalledWith("bubbles");

    sayAsPet("hatch-axolotl", "mariposa", "es-ES", { call: false });
    expect(playSpoken.mock.calls[1][0].prelude).toBeUndefined();
    expect(playSpoken.mock.calls[1][0].tone.pitch).toBe(petVoice("hatch-axolotl")!.pitch);
  });

  it("opens its mouth when the sound does, a syllable at a time in its vowel's shape, and shuts when the voice ends", () => {
    vi.useFakeTimers();
    const onSyllable = vi.fn();
    sayAsPet("pal-goldfish", "mariposa", "es-ES", { call: false, onSyllable });
    const run = playSpoken.mock.calls[0][0];
    run.onStart();
    run.onSound("start", "mariposa", 0, 8);
    // `start` comes before anything is heard.
    vi.advanceTimersByTime(ONSET_MS - 1);
    expect(onSyllable).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onSyllable).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1_500);
    const said = onSyllable.mock.calls.filter(([, mouth]) => mouth);
    expect(said.map(([, mouth]) => mouth.shape)).toEqual(["open", "wide", "round", "open"]);
    expect(said[0][0]).toBe(petVoice("pal-goldfish")!.bounce);
    expect(said[0][1].lips).toBe(true);
    // The last holds open until the voice says it has ended.
    expect(said[3][1].hold).toBe(true);
    run.onSound("end", "mariposa", 8, 8);
    expect(onSyllable).toHaveBeenLastCalledWith(0, null);

    // Stopped mid-word: it shuts and says no more.
    onSyllable.mockClear();
    sayAsPet("pal-goldfish", "desafortunadamente", "es-ES", { call: false, onSyllable });
    const second = playSpoken.mock.calls[1][0];
    second.onSound("start", "desafortunadamente", 0, 18);
    vi.advanceTimersByTime(400);
    second.onCancel();
    const heard = onSyllable.mock.calls.length;
    vi.advanceTimersByTime(5_000);
    expect(onSyllable).toHaveBeenCalledTimes(heard);
    expect(onSyllable).toHaveBeenLastCalledWith(0, null);
  });

  it("opens its mouth on each note of its call, in the note's shape", () => {
    vi.useFakeTimers();
    const onSyllable = vi.fn();
    sayAsPet("hatch-axolotl", "hola", "es-ES", { call: true, onSyllable });
    playSpoken.mock.calls[0][0].prelude();
    vi.advanceTimersByTime(700);
    // The axolotl's bubbles: five, rising from low and round to open.
    expect(onSyllable.mock.calls.map(([, mouth]) => mouth.shape)).toEqual(["round", "round", "open", "open", "open"]);
    expect(onSyllable.mock.calls[0][0]).toBeGreaterThan(onSyllable.mock.calls[1][0]);
  });
});

describe("A call's notes", () => {
  it("are read from its score, quick notes as one opening, none after the word begins", () => {
    // The hummingbird's wings are one opening, then its peep.
    expect(petCallNotes("whirr").map(note => note.at)).toEqual([0, 300]);
    // The lamb's bleat shakes: seven.
    expect(petCallNotes("bleat")).toHaveLength(7);
    // The whale's song is long: only what the word waits for.
    expect(petCallNotes("song").every(note => note.at < 700)).toBe(true);
    for (const call of ["yawn", "snore", "squeak", "puff", "chatter"] as const) {
      const notes = petCallNotes(call);
      expect(notes.length).toBeGreaterThan(0);
      expect(Math.max(...notes.map(note => note.loud))).toBe(1);
    }
  });
});

/** jsdom has no 2D canvas: every call is accepted and nothing is drawn. */
function canvas() {
  const gradient = { addColorStop() {} };
  const context: Record<string | symbol, unknown> = new Proxy({}, {
    get: (_target, name) =>
      name === "createRadialGradient" || name === "createLinearGradient" ? () => gradient
        : name === "getImageData" || name === "createImageData" ? () => ({ data: new Uint8ClampedArray(4) })
          : name === "measureText" ? () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 })
            : () => {},
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
}

function stand(id: string) {
  const parts = {
    model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(),
    pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial(),
  };
  const her = new THREE.Group();
  parts.eyeGroup.add(parts.lookGroup);
  her.add(parts.model, parts.eyeGroup);
  const rig = createOutfitRig(parts);
  rig.apply({ [shopItem(id)!.slot as ShopSlot]: id });
  rig.sync(1 / 60, true);
  return { her, rig };
}

/** The scale of what moves as it talks (keepsakes.ts, grows). */
function talking(her: THREE.Object3D): number[] {
  const scales: number[] = [];
  her.traverse(object => {
    const talks = object.userData.talks as { size?: THREE.Object3D[] } | undefined;
    if (talks) for (const part of talks.size ?? [object]) scales.push(part.scale.y);
  });
  return scales;
}

describe("Awake for the reader's answer (Chi, 2026-12-11: 說字時牠會醒來看著你)", () => {
  it("does not nap while its word waits, and naps again once answered", async () => {
    const { Piece, Soul } = await import("@/lib/yumi3d/souls/soul");
    let awake = 0;
    const soul = new Soul(new Piece("pal-test", [new THREE.Group()]), () => f => { awake = f.awake; });
    type Around = Parameters<InstanceType<typeof Soul>["update"]>[3];
    const around = {
      world: { rain: 0, snow: 0, moon: 0, hour: 12, study: 0, word: null, tongues: {}, egg: 0, eggTone: null, eggVoice: null, grown: {} },
      look: null, cloth: null, eye: { pupil: 1 }, tones: [], friend: () => null, friendOf: () => null,
    } as unknown as Around;
    const step = 1 / 30;
    let t = 0, least = 1;
    const run = (seconds: number, from = Infinity) => {
      for (const end = t + seconds; t < end; t += step) {
        soul.update(t, step, 0, around);
        if (t >= from) least = Math.min(least, awake);
      }
    };
    soul.attending = true;
    run(40, 2);
    expect(least).toBeGreaterThan(0.95);
    soul.attending = false;
    least = 1;
    run(40, 0);
    expect(least).toBeLessThan(0.3);
  });
});

describe("Its body, as it talks", () => {
  it("bounces on each syllable and is as it was once it has finished, in every pet", () => {
    canvas();
    for (const { id } of PETS) {
      const quiet = stand(id), said = stand(id);
      const step = 1 / 30;
      const run = (seconds: number) => {
        for (let n = 0; n < Math.round(seconds / step); n += 1) { quiet.rig.sync(step, false); said.rig.sync(step, false); }
      };
      run(0.5);
      expect(talking(said.her).length, id).toBeGreaterThan(0);
      said.rig.speak(id, petVoice(id)!.bounce);
      run(2 / 30);
      const during = talking(said.her), still = talking(quiet.her);
      expect(during.some((scale, i) => Math.abs(scale / still[i] - 1) > 0.01), `${id} bounces`).toBe(true);
      run(2.5);
      const after = talking(said.her), rested = talking(quiet.her);
      after.forEach((scale, i) => expect(scale, `${id} is as it was`).toBeCloseTo(rested[i], 4));
      quiet.rig.dispose(); said.rig.dispose();
    }
  }, 120_000);

  it("is put back as built under reduced motion even mid-word, and talks again after", () => {
    canvas();
    const { her, rig } = stand("pal-fox");
    const rest = talking(her);
    rig.sync(1 / 30, false);
    rig.speak("pal-fox", 0.6);
    rig.sync(1 / 30, false);
    rig.sync(1 / 30, true);
    talking(her).forEach((scale, i) => expect(scale).toBeCloseTo(rest[i], 6));
    rig.sync(1 / 30, false);
    for (let n = 0; n < 90; n += 1) rig.sync(1 / 30, false);
    talking(her).forEach((scale, i) => expect(scale).toBeCloseTo(rest[i], 4));
    rig.dispose();
  });
});
