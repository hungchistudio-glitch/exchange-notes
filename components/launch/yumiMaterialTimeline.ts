import type { YumiFilmFrame } from "@/lib/yumi3d/scene";

/**
 * Yumi Material: one mark, three materials, then Yumi herself (Chi,
 * 2026-12-05, after brandnewschool's 2026 type loop: 參考這支影片細微的動畫
 * 質感 → 三拍材質).
 *
 * ── What the reference does, and what was taken from it ────────────────
 *
 * One glyph in the middle of an empty ground, and a hard cut about every
 * 0.4 seconds that keeps the shape and changes what it is made of. Inside
 * each cut the shape is never still: it grows and turns into place on an
 * exponential curve, so it reads as arriving, and what moves fast is smeared
 * the way a camera would smear it. Every surface carries a fine grain.
 *
 * Here the glyph is Yumi's mark, the C with its bridge and eye, and it is
 * cut three times: dot halftone, stacked contour layers, liquid glass. Then
 * the cut that matters, to the 3D Yumi the reader is about to touch, at the
 * same place and size, so the film's last material is her. The wordmark,
 * the caption, one blink and a still hold finish it as Prism did.
 *
 *    0 –  160   the white the OS painted lifts off the ground, under the mark
 *   60 –  480   halftone: grows from 78% and turns 14° into place
 *  480 –  900   contour layers: the stack lifts out of the face and swings
 *  900 – 1320   liquid glass: lands a touch large, wobbles, a light passes
 * 1320          cut to the 3D Yumi, who settles from 103.5%
 * 1380 – 1800   the wordmark rises
 * 1580 – 1900   the caption's hairlines draw outward
 * 1700 – 2020   the caption fades up between them
 * 2000 – 2140   one blink
 * 2140 – 2380   the hold, where nothing moves
 * 2380 – 2800   the handoff
 *
 * The cuts are cuts. Nothing cross-fades between materials: a dissolve
 * would make the three beats one soft blur, and the hard edge between them
 * is what the reference is made of.
 */
export const YUMI_MATERIAL_DURATION_MS = 2800;
export const YUMI_MATERIAL_REDUCED_DURATION_MS = 650;

/** The three materials, in order, with when each is on screen. */
export const MATERIAL_BEATS = [
  { name: "halftone", from: 60, to: 480 },
  { name: "layers", from: 480, to: 900 },
  { name: "glass", from: 900, to: 1320 },
] as const;

/** The cut from the last material to the 3D Yumi. */
export const YUMI_CUT_MS = 1320;

/** The still frame: everything landed, the blink over. */
export const YUMI_MATERIAL_HOLD_MS = 2140;
const EXIT_MS = 2380;

/** The named frames the review route offers, and the film's structure. */
export const YUMI_MATERIAL_CHECKPOINTS = [
  [0, "純光"],
  [270, "網點"],
  [690, "層疊"],
  [1110, "液態玻璃"],
  [YUMI_CUT_MS, "Yumi"],
  [YUMI_MATERIAL_HOLD_MS, "定格"],
  [EXIT_MS, "交接"],
  [YUMI_MATERIAL_DURATION_MS, "App"],
] as const;

export type MaterialFrame = Record<string, string>;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const phase = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const smooth = (n: number) => n * n * (3 - 2 * n);
/** Exponential out, pinned at 1 so an opacity really reaches full. */
const expo = (n: number) => (n >= 1 ? 1 : 1 - 2 ** (-10 * n));
/** A damped overshoot, for scale only: about 1% past, ringing down. */
const settle = (n: number) => (n >= 1 ? 1 : 1 - Math.exp(-6 * n) * Math.cos(7.4 * n));
const value = (n: number) => `${Math.round(n * 10000) / 10000}`;

/**
 * Where the mark is in its material beats, for the shader.
 *
 * `beat` is −1 before the first and after the last (the shader then draws
 * nothing, or the solid stand-in while the 3D Yumi is late). `rotation` is
 * in radians, anticlockwise. `lift` is how far the contour layers have come
 * out of the face, `swing` the direction they fall in (radians), `wobble`
 * the glass's liquid, still settling, and `sweep` 0–1 for a light passing.
 */
export type MarkState = {
  beat: -1 | 0 | 1 | 2 | 3;
  scale: number;
  rotation: number;
  lift: number;
  swing: number;
  wobble: number;
  sweep: number;
};

export const NO_MARK: MarkState = { beat: -1, scale: 1, rotation: 0, lift: 0, swing: 0, wobble: 0, sweep: 0 };

/** The length of a beat the motion below was drawn for, in ms. */
export const MATERIAL_BEAT_MS = 420;

/**
 * The mark `u` of the way through material `beat` (0 at its cut, 1 at the
 * next), whatever the beat's length: the landing's title and logo run the
 * same motion in shorter beats. Before the cut it is the beat's first
 * frame, which is what motion blur asks for there.
 */
export function beatMotion(beat: 0 | 1 | 2, u: number): MarkState {
  const ms = (Number.isFinite(u) ? Math.max(0, u) : 0) * MATERIAL_BEAT_MS;
  if (beat === 0) {
    const grow = expo(phase(ms, 0, 320));
    const turn = expo(phase(ms, 0, 360));
    return { ...NO_MARK, beat: 0, scale: 0.78 + 0.22 * grow, rotation: -0.245 * (1 - turn) };
  }
  if (beat === 1) {
    return {
      beat: 1,
      scale: 0.9 + 0.1 * expo(phase(ms, 0, 300)),
      rotation: 0.12 * (1 - expo(phase(ms, 0, 340))),
      lift: expo(phase(ms, 0, 280)),
      /* The layers fall down and to the right, swinging in from straight
         down as the stack lifts, the way a turning slab shows its side. */
      swing: -1.35 + 0.55 * smooth(phase(ms, 0, 420)),
      wobble: 0,
      sweep: phase(ms, 40, 420),
    };
  }
  return {
    beat: 2,
    scale: 1 + 0.08 * (1 - settle(phase(ms, 0, 360))),
    rotation: 0,
    lift: 0,
    swing: 0,
    wobble: 1 - expo(phase(ms, 0, 350)),
    sweep: smooth(phase(ms, 50, 410)),
  };
}

/**
 * The mark at `time`, for beat `beat` (by default the one on screen).
 *
 * Asking for a beat by number is how the shader's motion blur works: it
 * wants this beat's shape a moment ago, and a moment ago may be before the
 * beat began, where the answer is its first frame rather than the last
 * frame of another material.
 */
export function markAt(time: number, reduced = false, beat?: 0 | 1 | 2 | 3): MarkState {
  if (reduced) return NO_MARK;
  const t = Number.isFinite(time) ? Math.max(0, time) : 0;
  const which = beat ?? (t < MATERIAL_BEATS[0].from ? -1
    : t < MATERIAL_BEATS[1].from ? 0
      : t < MATERIAL_BEATS[2].from ? 1
        : t < YUMI_CUT_MS ? 2
          : 3);
  if (which === -1) return NO_MARK;
  /* The solid stand-in, drawn only while the 3D Yumi has not arrived. */
  if (which === 3) return { ...NO_MARK, beat: 3, sweep: 1 };
  const { from, to } = MATERIAL_BEATS[which];
  return beatMotion(which, (t - from) / (to - from));
}

/*
 * What is heard, and when (Chi: a tick per cut and a landing, following the
 * interface-sounds switch). A tick on each material's cut, each a step
 * higher, and the landing as Yumi arrives; reduced motion keeps only the
 * landing, as she fades in.
 */
export type SoundCue = { at: number; sound: "cut" | "settle"; step: number };

export const MATERIAL_SOUND_CUES: readonly SoundCue[] = [
  ...MATERIAL_BEATS.map((beat, step): SoundCue => ({ at: beat.from, sound: "cut", step })),
  { at: YUMI_CUT_MS, sound: "settle", step: 0 },
];
const REDUCED_SOUND_CUES: readonly SoundCue[] = [{ at: 120, sound: "settle", step: 0 }];

/** Older than this when the clock passes it, a cue stays silent. */
const STALE_CUE_MS = 150;

/**
 * The cues the clock passed going from `from` to `to`. Only forward, and
 * only cues it passed a moment ago: a seek, a replay or a late first frame
 * never sets off a burst of stale ones.
 */
export function cuesPassed(from: number, to: number, reduced = false): SoundCue[] {
  if (!(to > from)) return [];
  return (reduced ? REDUCED_SOUND_CUES : MATERIAL_SOUND_CUES)
    .filter(cue => cue.at > from && cue.at <= to && to - cue.at < STALE_CUE_MS);
}

/** A cross fade with no geometry in it, on its own shorter clock. */
function reducedFrame(t: number): MaterialFrame {
  const arrive = smooth(phase(t, 0, 180));
  const leave = smooth(phase(t, 470, YUMI_MATERIAL_REDUCED_DURATION_MS));
  return {
    "--dawn-opacity": value(1 - smooth(phase(t, 0, 120))),
    "--scene-opacity": value(1 - leave),
    "--scene-y": "0px",
    "--actor-opacity": value(arrive),
    "--actor-scale": "1",
    "--wordmark-opacity": value(arrive),
    "--wordmark-y": "0px",
    "--rule-scale": "1",
    "--caption-opacity": value(arrive),
    "--caption-y": "0px",
    "--handoff-opacity": value(leave),
  };
}

export function computeYumiMaterialFrame(time: number, reduced = false): MaterialFrame {
  const t = Number.isFinite(time) ? Math.max(0, time) : 0;
  if (reduced) return reducedFrame(t);

  const dawn = smooth(phase(t, 0, 160));
  const land = settle(phase(t, YUMI_CUT_MS, 1600));
  const word = expo(phase(t, 1380, 1800));
  const rule = expo(phase(t, 1580, 1900));
  const caption = smooth(phase(t, 1700, 2020));
  const exit = smooth(phase(t, EXIT_MS, YUMI_MATERIAL_DURATION_MS));

  return {
    "--dawn-opacity": value(1 - dawn),
    "--scene-opacity": value(1 - exit),
    "--scene-y": `${value(-6 * exit)}px`,
    /* A cut, not a fade: she is there in full on the frame the glass goes. */
    "--actor-opacity": t < YUMI_CUT_MS ? "0" : "1",
    "--actor-scale": value(1.035 - 0.035 * land),
    "--wordmark-opacity": value(word),
    "--wordmark-y": `${value(10 * (1 - word))}px`,
    "--rule-scale": value(rule),
    "--caption-opacity": value(caption),
    "--caption-y": `${value(5 * (1 - caption))}px`,
    "--handoff-opacity": value(exit),
  };
}

/** CSS uses these exact compositions for scrubbing. Only opacity/transform animate; --actor-opacity is written by the film loop. */
export const MATERIAL_TRACKS: Record<string, (f: MaterialFrame) => Keyframe> = {
  sceneWash: f => ({ opacity: f["--scene-opacity"] }),
  dawn: f => ({ opacity: f["--dawn-opacity"] }),
  brandScene: f => ({ opacity: f["--scene-opacity"], transform: `translate3d(0, ${f["--scene-y"]}, 0)` }),
  /* Scale only. Her opacity is the cut, and the cut is made on the main
     thread, in the frame the shader and her canvas change on: given to the
     compositor it landed a frame ahead of them, and that frame showed her
     eye floating on the glass (YumiMaterialLaunch's film loop). */
  actor: f => ({ transform: `scale(${f["--actor-scale"]})` }),
  wordmark: f => ({ opacity: f["--wordmark-opacity"], transform: `translate3d(0, ${f["--wordmark-y"]}, 0)` }),
  captionRule: f => ({ transform: `scaleX(${f["--rule-scale"]})` }),
  caption: f => ({ opacity: f["--caption-opacity"], transform: `translate3d(0, ${f["--caption-y"]}, 0)` }),
  handoffPreview: f => ({ opacity: f["--handoff-opacity"] }),
};

/** Where a phase begins or ends, so a keyframe lands exactly there. */
const FULL_MOTION_BEATS = [60, 160, 480, 900, 1380, 1580, 1600, 1700, 1800, 1900, 2020, 2140, EXIT_MS];

/** 30Hz, as Prism measured: half the keyframes of 60 and the same film. */
const SAMPLE_HZ = 30;

export function buildYumiMaterialTracks(reduced = false): Record<string, Keyframe[]> {
  const duration = reduced ? YUMI_MATERIAL_REDUCED_DURATION_MS : YUMI_MATERIAL_DURATION_MS;
  const times = new Set<number>([0, duration]);
  for (let t = 0; t < duration; t += 1000 / SAMPLE_HZ) times.add(t);
  for (const t of reduced ? [120, 180, 470] : FULL_MOTION_BEATS) times.add(t);
  /* And every named frame, so the review's checkpoints are keyframes too. */
  if (!reduced) for (const [t] of YUMI_MATERIAL_CHECKPOINTS) times.add(t);
  /* Her settle starts on the cut, so a keyframe lands exactly there. */
  if (!reduced) times.add(YUMI_CUT_MS);
  const tracks: Record<string, Keyframe[]> = {};
  for (const name of Object.keys(MATERIAL_TRACKS)) tracks[name] = [];
  for (const t of [...times].sort((a, b) => a - b)) {
    const frame = computeYumiMaterialFrame(t, reduced);
    for (const [name, compose] of Object.entries(MATERIAL_TRACKS)) {
      tracks[name].push({ offset: t / duration, ...compose(frame) });
    }
  }
  return tracks;
}

/**
 * The blink: shut for 30ms rather than an instant, so a frame always lands
 * on it (Prism measured a slow device sampling an instant's peak at half).
 */
function blinkAt(ms: number): number {
  if (ms < 2000) return 0;
  if (ms < 2060) return smooth(phase(ms, 2000, 2060));
  if (ms < 2090) return 1;
  if (ms < 2140) return 1 - smooth(phase(ms, 2090, 2140));
  return 0;
}

/** The film's frame, as the things the 3D scene knows how to be. */
export function yumiMaterial3dFrame(time: number, reduced = false): YumiFilmFrame {
  const t = Number.isFinite(time) ? Math.max(0, time) : 0;
  if (reduced) {
    const arrive = smooth(phase(t, 0, 180));
    return { actor: arrive, actorY: 0, actorScale: 1, light: arrive, glow: 0, blink: 0, look: null };
  }
  const here = t >= YUMI_CUT_MS ? 1 : 0;
  return {
    actor: here,
    actorY: 0,
    /* The element carries the settle; she is drawn at her own size in it. */
    actorScale: 1,
    light: here,
    /* Her eye is lit as she lands, from the glass's light, and out by the
       time the wordmark is up, so the hold is a lockup, not a glow. */
    glow: here * 1.3 * (1 - expo(phase(t, YUMI_CUT_MS, 1760))),
    blink: blinkAt(t),
    /* A glance while she lands; still from the wordmark on. */
    look: here && t < 1800 ? { x: Math.sin(((t - YUMI_CUT_MS) / 1000) * 5.2) * 4.5, y: 1 } : null,
  };
}
