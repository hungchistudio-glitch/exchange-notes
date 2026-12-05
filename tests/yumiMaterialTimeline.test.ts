import { describe, expect, it } from "vitest";

import {
  MATERIAL_BEATS,
  MATERIAL_SOUND_CUES,
  YUMI_CUT_MS,
  YUMI_MATERIAL_CHECKPOINTS,
  YUMI_MATERIAL_DURATION_MS,
  YUMI_MATERIAL_HOLD_MS,
  buildYumiMaterialTracks,
  computeYumiMaterialFrame,
  cuesPassed,
  markAt,
  yumiMaterial3dFrame,
} from "@/components/launch/yumiMaterialTimeline";

/** The beat the handoff begins on, named here so the hold can be measured. */
const EXIT_AT_MS = 2380;

describe("Yumi Material tracks", () => {
  it.each([false, true])("uses compositable properties on one valid clock (reduced=%s)", reduced => {
    const tracks = buildYumiMaterialTracks(reduced);
    const allowed = new Set(["offset", "opacity", "transform"]);
    for (const [name, frames] of Object.entries(tracks)) {
      expect(frames[0].offset, name).toBe(0);
      expect(frames.at(-1)?.offset, name).toBe(1);
      for (let index = 0; index < frames.length; index += 1) {
        const frame = frames[index];
        expect(Object.keys(frame).every(property => allowed.has(property)), name).toBe(true);
        if (index > 0) expect(frame.offset!, name).toBeGreaterThan(frames[index - 1].offset!);
        if (frame.opacity !== undefined) {
          expect(Number(frame.opacity), name).toBeGreaterThanOrEqual(0);
          expect(Number(frame.opacity), name).toBeLessThanOrEqual(1);
        }
        expect(JSON.stringify(frame), name).not.toMatch(/NaN|Infinity/);
      }
    }
  });

  it("lands on every checkpoint and hands over completely", () => {
    const tracks = buildYumiMaterialTracks();
    const times = tracks.brandScene.map(frame => frame.offset! * YUMI_MATERIAL_DURATION_MS);
    for (const [checkpoint] of YUMI_MATERIAL_CHECKPOINTS) {
      expect(times.some(time => Math.abs(time - checkpoint) < 0.001), `${checkpoint}ms`).toBe(true);
    }
    expect(tracks.sceneWash.at(-1)?.opacity).toBe("0");
    expect(tracks.brandScene.at(-1)?.opacity).toBe("0");
    expect(tracks.handoffPreview.at(-1)?.opacity).toBe("1");
  });

  it("keeps the keyframe budget small enough to build at mount", () => {
    for (const reduced of [false, true]) {
      const tracks = buildYumiMaterialTracks(reduced);
      const longest = Math.max(...Object.values(tracks).map(frames => frames.length));
      expect(longest, `reduced=${reduced}`).toBeLessThanOrEqual(120);
    }
  });

  /*
   * The cut is the film, and it is not the compositor's. Given to it, the
   * cut landed a frame before the main thread's shader and 3D canvas had
   * changed, and that frame showed her eye floating on the glass. The
   * film loop makes it instead; the compositor keeps only her settle.
   */
  it("leaves Yumi's opacity to the film loop and settles her from the cut", () => {
    const actor = buildYumiMaterialTracks().actor;
    for (const frame of actor) expect(frame.opacity).toBeUndefined();
    const at = (time: number) => actor.find(frame => Math.abs(frame.offset! * YUMI_MATERIAL_DURATION_MS - time) < 0.001);
    expect(at(YUMI_CUT_MS)?.transform).toBe("scale(1.035)");
    expect(computeYumiMaterialFrame(YUMI_CUT_MS - 1)["--actor-opacity"]).toBe("0");
    expect(computeYumiMaterialFrame(YUMI_CUT_MS)["--actor-opacity"]).toBe("1");
  });
});

describe("Yumi Material beats", () => {
  it("plays halftone, layers and glass in order, then Yumi, never two at once", () => {
    const seen: number[] = [];
    for (let t = 0; t <= YUMI_MATERIAL_DURATION_MS; t += 5) {
      const beat = markAt(t).beat;
      if (seen.at(-1) !== beat) seen.push(beat);
      // The shader's mark and the 3D Yumi are never on screen together.
      const yumi = computeYumiMaterialFrame(t)["--actor-opacity"] === "1";
      if (beat >= 0 && beat < 3) expect(yumi, `${t}ms`).toBe(false);
      if (beat === 3) expect(yumi, `${t}ms`).toBe(true);
    }
    expect(seen).toEqual([-1, 0, 1, 2, 3]);
    expect(MATERIAL_BEATS.map(beat => beat.name)).toEqual(["halftone", "layers", "glass"]);
    expect(MATERIAL_BEATS[2].to).toBe(YUMI_CUT_MS);
  });

  it("grows and turns each material into place before its cut", () => {
    for (const beat of [0, 1, 2] as const) {
      const { from, to } = MATERIAL_BEATS[beat];
      const first = markAt(from, false, beat);
      const last = markAt(to - 1, false, beat);
      expect(Math.abs(last.scale - 1), `beat ${beat} lands at full size`).toBeLessThan(0.01);
      expect(Math.abs(last.rotation), `beat ${beat} lands square`).toBeLessThan(0.01);
      // It arrives: either from smaller, turned, or (the glass) a touch large.
      expect(first.scale !== 1 || first.rotation !== 0, `beat ${beat} moves`).toBe(true);
    }
    expect(markAt(MATERIAL_BEATS[1].to - 1).lift).toBeGreaterThan(0.99);
    expect(markAt(MATERIAL_BEATS[2].to - 1).wobble).toBeLessThan(0.01);
  });

  it("asks for the shape a moment ago without borrowing another material", () => {
    // Motion blur at the start of a beat samples that beat's first frame.
    const before = markAt(MATERIAL_BEATS[1].from - 16, false, 1);
    expect(before.beat).toBe(1);
    expect(before.lift).toBe(0);
  });

  it("draws no material in reduced motion", () => {
    for (let t = 0; t <= 650; t += 10) expect(markAt(t, true).beat).toBe(-1);
  });
});

describe("Yumi Material frames", () => {
  /*
   * The hold is the design: the moment the motion before it reads as
   * deliberate. Nothing may move inside it, Yumi included.
   */
  it("holds every track and Yumi still between the blink and the handoff", () => {
    const still = computeYumiMaterialFrame(YUMI_MATERIAL_HOLD_MS);
    const yumi = yumiMaterial3dFrame(YUMI_MATERIAL_HOLD_MS);
    for (const time of [2200, 2300, EXIT_AT_MS]) {
      expect(computeYumiMaterialFrame(time), `${time}ms`).toEqual(still);
      expect(yumiMaterial3dFrame(time), `${time}ms`).toEqual(yumi);
    }
    expect(still["--dawn-opacity"]).toBe("0");
    expect(still["--actor-opacity"]).toBe("1");
    expect(still["--actor-scale"]).toBe("1");
    expect(still["--wordmark-opacity"]).toBe("1");
    expect(still["--caption-opacity"]).toBe("1");
    expect(still["--rule-scale"]).toBe("1");
    expect(still["--scene-opacity"]).toBe("1");
    expect(yumi).toMatchObject({ actor: 1, blink: 0, glow: 0, look: null });
  });

  it("closes the eye fully once, for long enough that a frame lands on it", () => {
    const shut = [];
    for (let t = 1900; t <= 2200; t += 5) if (yumiMaterial3dFrame(t).blink === 1) shut.push(t);
    expect(shut.length).toBeGreaterThan(0);
    expect(shut.at(-1)! - shut[0]).toBeGreaterThanOrEqual(25);
    expect(yumiMaterial3dFrame(YUMI_CUT_MS).blink).toBe(0);
  });

  it("keeps Yumi hidden until the cut, and there in full from it", () => {
    expect(yumiMaterial3dFrame(YUMI_CUT_MS - 1).actor).toBe(0);
    expect(yumiMaterial3dFrame(YUMI_CUT_MS).actor).toBe(1);
    expect(yumiMaterial3dFrame(YUMI_CUT_MS).glow).toBeGreaterThan(1);
  });

  /*
   * The white the OS painted is graded away under the mark, and gone
   * before the halftone has grown in: the first material is not to be
   * seen through a veil.
   */
  it("lifts the OS splash colour off the ground early", () => {
    expect(computeYumiMaterialFrame(0)["--dawn-opacity"]).toBe("1");
    expect(computeYumiMaterialFrame(0, true)["--dawn-opacity"]).toBe("1");
    for (const time of [160, 270, 900, YUMI_MATERIAL_HOLD_MS]) {
      expect(computeYumiMaterialFrame(time)["--dawn-opacity"], `${time}ms`).toBe("0");
    }
  });

  it("holds all geometry still in reduced motion", () => {
    const tracks = buildYumiMaterialTracks(true);
    for (const [name, frames] of Object.entries(tracks)) {
      const transforms = frames.filter(frame => frame.transform !== undefined).map(frame => frame.transform);
      expect(new Set(transforms).size, name).toBeLessThanOrEqual(1);
    }
  });
});

describe("Yumi Material sounds", () => {
  it("ticks on each cut, a step higher each time, and lands on Yumi", () => {
    expect(MATERIAL_SOUND_CUES).toEqual([
      { at: 60, sound: "cut", step: 0 },
      { at: 480, sound: "cut", step: 1 },
      { at: 900, sound: "cut", step: 2 },
      { at: YUMI_CUT_MS, sound: "settle", step: 0 },
    ]);
  });

  it("sounds a cue as the clock passes it going forward", () => {
    expect(cuesPassed(40, 70).map(cue => cue.at)).toEqual([60]);
    expect(cuesPassed(1300, 1330).map(cue => cue.sound)).toEqual(["settle"]);
    expect(cuesPassed(70, 470)).toEqual([]);
  });

  it("stays silent for a seek, a replay or a stale cue", () => {
    expect(cuesPassed(2800, 0)).toEqual([]);
    expect(cuesPassed(500, 500)).toEqual([]);
    // A first frame that lands long after the film began hears nothing old.
    expect(cuesPassed(0, 1200).map(cue => cue.at)).toEqual([]);
    expect(cuesPassed(0, 1000).map(cue => cue.at)).toEqual([900]);
  });

  it("keeps only the landing in reduced motion", () => {
    expect(cuesPassed(0, 130, true).map(cue => cue.sound)).toEqual(["settle"]);
    expect(cuesPassed(0, 70, true)).toEqual([]);
  });
});
