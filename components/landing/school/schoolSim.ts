import * as THREE from "three";
import { GPUComputationRenderer, type Variable } from "three/examples/jsm/misc/GPUComputationRenderer.js";

import { isLand } from "@/components/landing/globe/landMask";

import { CAUSTIC_GLSL } from "./causticLight";
import type { DolphinMotion, DolphinPose } from "./dolphin";
import { LENS_LIGHT, LENS_OBJECTS, LENS_VIEW, type LensPoints } from "./lensObjects";

/* =========================================================
   A school of fish of light (Chi, 2026-12-01: 魚群 — after a sardine run
   in Magdalena Bay: the school that is one creature, parting round a sea
   lion and closing behind it)

   What a school is, as the research tells it: no fish leads; each keeps
   near its neighbours, turns as they turn, and the whole moves as one.
   Under attack it splits round the predator and closes behind it (the
   fountain effect), turns all at once in a flash that runs across it
   faster than any fish swims, and, at the last, packs into a ball. That
   is the app's meaning too: every fibre a language, every one only
   exchanging with those beside it, and between them a shape no one of
   them made.

   Drawing and swimming only; FishSchool.tsx says where the school is to
   be (its formation, in two slots it moves between), where the finger is,
   and how fast the page is scrolling.

   Every fish is simulated on the GPU (GPUComputationRenderer: a position
   and a velocity texture, ping-ponged), so the page's own thread does
   nothing per fish. Each frame a fish:
   - steers for its place in the formation (the Earth, a ring round a card,
     a stream, a mill round Yumi, a sweep, a ball), never stopping, so it
     circles its place the way a schooling fish does;
   - is carried by a slow current that differs from place to place, which
     keeps neighbours turning together;
   - parts round the finger (away from it, and to the side it is not
     moving toward), or, when the finger rests, comes to circle it;
   - turns away as a flash wave passes, and flashes silver as it does.
   Part of it, or all of it, may be a dolphin and her calf (dolphin.ts):
   each fish a point of their bodies in three dimensions, which turn round
   their long axes, arch and stroke, and whose fish are dark along the
   backs and silver along the bellies (2026-12-06).
   The fish of a dolphin that dived go home by a lane: under the card to
   the screen's right edge, up it, and only then to their places (Chi,
   2026-12-06: 沿右邊緣浮上去; went straight, they piled up at the end of
   the plain line, on "share").
   In the Lens's viewfinder the school is a thing (Chi, 2026-12-13: 魚群拼出
   寫實物品): each fish keeps a point of a teacup, a notebook or a plant
   (lensObjects.ts), turned and lit as the thing is, and takes that
   point's colour, a small round fish held close to its place; the near
   side covers the far because the fish are drawn far to near as it rests.
   Drawn as one streak each, longer the faster it swims, in a single draw.
   Behind the first screen's words a fish is faint and soft, as though it
   had gone deeper (the text mask, textMask.ts); under the sea's surface
   (the card's top edge) it is darker and wavers; and the phone's tilt
   moves the near fish with it and the far against it (Chi, 2026-12-06:
   魚在字後變淡, 活的海面, 傾斜手機有景深).
   ========================================================= */

export type Formation = {
  /** 0 Earth, 1 ring round a card, 2 a stream across a card, 3 a mill round a point, 4 a sweep across, 5 a ball, 6 + k the Lens's thing k in a frame (LENS_OBJECTS; once `setObjects` has been given them). (The dolphin is `SchoolFrame.dolphin`, over any of them.) */
  type: number;
  /** In CSS px of the viewport: x, y, width, height. */
  rect: [number, number, number, number];
};

export type SchoolFrame = {
  time: number;
  dt: number;
  a: Formation;
  b: Formation;
  /** 0..1: how far the school has moved from `a` to `b`. */
  mix: number;
  /** The Earth's turn and tilt, radians. */
  yaw: number;
  pitch: number;
  pointer: { x: number; y: number; vx: number; vy: number; on: boolean; idle: boolean };
  /** Flash waves: where, when (seconds, the same clock as `time`), how strong. */
  waves: Array<{ x: number; y: number; t: number; strength: number }>;
  /** Px per second, down positive. */
  scroll: number;
  /** 0..1: how much of the school is drawn (the opening's swim in fades from nothing). */
  alpha: number;
  /** 0..1: how strongly the school is drawn over the page's ground (--landing-fish; 1 if unsaid). A dolphin and a thing in the Lens stay whole. */
  strength?: number;
  /**
   * A dolphin made of the school, and her calf (dolphin.ts): the share of
   * the fish they are made of (1: all of them), how far they have joined
   * (0..1, dolphinJoin), the calf's part of that share (0: no calf), and
   * each body's pose and motion, the mother's first. The rest keep the
   * formation.
   */
  dolphin?: { share: number; join: number; calf: number; bodies: DolphinBody[] };
  /** Boxes the fish swim round while crossing the screen (the first screen's lines of words), px of the view; twelve at most. */
  keepOut?: Array<[number, number, number, number]>;
  /**
   * The first screen's words as a soft picture (textMask.ts) and where it
   * lies, px of the view: a fish behind a letter looks deeper, faint and
   * soft, so the words always read. Uploaded again when `version` changes.
   */
  words?: { canvas: HTMLCanvasElement; rect: [number, number, number, number]; version: number };
  /**
   * The sea's surface, seen edge on (the card's top edge), px of the view,
   * and how much of it there is (0..1, gone as it leaves the screen): a
   * fish under it is darker, and wavers as the water bends the light.
   */
  surface?: { y: number; on: number };
  /** The phone's tilt (tilt.ts), -1..1 each way: the near fish move with it, the far against it. */
  tilt?: { x: number; y: number };
  /**
   * The way home for the fish of a dolphin that dived (Chi, 2026-12-06:
   * 沿右邊緣浮上去): under the card to the lane at `x`, then up it to
   * `top`, and only then to their places. Went straight, they were held
   * against the words over the card, piled at the plain line's end.
   * `floor`: the top of the words over the card; a fish below it goes
   * under first. `share`: which of the school were the dolphin (0: none
   * going home).
   */
  lane?: { x: number; surface: number; top: number; floor: number; share: number };
};

/** One dolphin of the school: where it is (dolphin.ts DolphinPose) and how its body moves (DolphinMotion). */
export type DolphinBody = DolphinPose & DolphinMotion;

export type SchoolOptions = {
  /** Where the fish set out from: a cloud round a point, already swimming at a velocity. Seven directions round the screen by default. */
  enter?: { x: number; y: number; spreadX: number; spreadY: number; vx: number; vy: number };
  /** The places in a dolphin's body, four numbers a fish (dolphin.ts dolphinBodyPoints), for `SchoolFrame.dolphin`. */
  shape?: Float32Array;
  /** Whether the light from above lies under the fish (causticLight.ts): fish crossing its lines catch it. */
  caustics?: boolean;
};

export type FishSchool = {
  /** The Lens's things, a point for each fish (lensObjectPoints, in LENS_OBJECTS' order), made when first wanted. */
  setObjects(objects: LensPoints[]): void;
  resize(width: number, height: number, pixelRatio: number): void;
  frame(frame: SchoolFrame): void;
  dispose(): void;
};

const WAVES = 4;
const KEEP = 12;

const f = (n: number) => n.toFixed(5);
const KINDS = LENS_OBJECTS.length;
/* The Lens's things, as lensObjects.ts has them: a fish's point of thing
   `kind`, turned and tipped as it is seen now, in px of the view; its
   colour as lit there. One texture holds all three, a band each. */
const LENS = /* glsl */ `
  uniform sampler2D tObject;
  uniform sampler2D tObjectSurface;
  vec2 objectUv(vec2 uv, float kind) { return vec2(uv.x, (uv.y + kind) / ${f(KINDS)}); }
  float lensYaw(float kind, float t) {
    ${LENS_VIEW.map((v, k) => `if (kind < ${f(k + 0.5)}) return ${f(v.yaw)} + sin(t * ${f(v.rate)}) * ${f(v.sway)} + t * ${f(v.spin)};`).join("\n    ")}
    return 0.0;
  }
  float lensPitch(float kind) {
    ${LENS_VIEW.map((v, k) => `if (kind < ${f(k + 0.5)}) return ${f(v.pitch)};`).join("\n    ")}
    return 0.0;
  }
  float lensSize(float kind) {
    ${LENS_VIEW.map((v, k) => `if (kind < ${f(k + 0.5)}) return ${f(v.size)};`).join("\n    ")}
    return 1.0;
  }
  vec3 lensTurn(vec3 p, float yaw, float pitch) {
    float cy = cos(yaw), sy = sin(yaw);
    vec3 q = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
    float cp = cos(pitch), sp = sin(pitch);
    return vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp);
  }
  // Where the fish's point is: px of the view, and its depth (px, toward us).
  vec3 lensPlace(vec4 rect, float kind, vec2 uv, float t) {
    vec4 P = texture2D(tObject, objectUv(uv, kind));
    vec4 S = texture2D(tObjectSurface, objectUv(uv, kind));
    // What it stands on is tipped with it, never turned.
    vec3 q = lensTurn(P.xyz, S.w >= 2.0 ? 0.0 : lensYaw(kind, t), lensPitch(kind));
    vec2 c = rect.xy + rect.zw * 0.5;
    float s = min(rect.z, rect.w) * lensSize(kind) * 0.9;
    return vec3(c.x + q.x * s, c.y - q.y * s, q.z * s);
  }
  vec3 unpackColour(float w) {
    float r = floor(w / 65536.0);
    float g = floor((w - r * 65536.0) / 256.0);
    float b = w - r * 65536.0 - g * 256.0;
    return vec3(r, g, b) / 255.0;
  }
  // Its colour as lit, and how much of it shows (its far side none): the light of lensObjects.ts litColour.
  vec4 lensColour(float kind, vec2 uv, float t) {
    vec4 P = texture2D(tObject, objectUv(uv, kind));
    vec4 S = texture2D(tObjectSurface, objectUv(uv, kind));
    vec3 albedo = unpackColour(P.w);
    if (S.w >= 2.0) return vec4(albedo, S.w - 2.0);
    vec3 n = normalize(lensTurn(S.xyz, lensYaw(kind, t), lensPitch(kind)));
    bool both = S.w >= 1.0;
    float shown = both ? 1.0 : smoothstep(-0.14, 0.06, n.z);
    if (both && n.z < 0.0) n = -n;
    float shine = both ? S.w - 1.0 : S.w;
    vec3 L = vec3(${f(LENS_LIGHT[0])}, ${f(LENS_LIGHT[1])}, ${f(LENS_LIGHT[2])});
    float diffuse = max(dot(n, L), 0.0);
    float k = 0.5 + 0.1 * n.y + 0.62 * diffuse;
    float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 40.0) * shine;
    return vec4(albedo * k + spec * 0.85, shown);
  }
`;

const TARGETS = /* glsl */ `
  uniform float uTime;
  uniform vec4 uRectA;
  uniform vec4 uRectB;
  uniform float uTypeA;
  uniform float uTypeB;
  uniform float uYaw;
  uniform float uPitch;
  uniform vec2 uView;
  uniform vec4 uBody[2];
  uniform vec4 uMotion[2];
  uniform vec4 uBodyBefore[2];
  uniform vec4 uMotionBefore[2];
  uniform vec2 uFlip;
  uniform float uCalf;
  uniform float uDolphinShare;
  uniform float uDolphinJoin;
  const float TAU = 6.2831853;
  // This fish's texel, for the Lens's things (set first thing in main).
  vec2 fishUv;

  // The Earth: each fish keeps to a place on it, over land mostly; land
  // fish circle their place closely, sea fish roam the parallels.
  vec3 earth(vec4 rect, vec4 home, float seed) {
    vec2 c = rect.xy + rect.zw * 0.5;
    float R = min(rect.z, rect.w) * 0.5;
    bool land = home.w > 0.5;
    // Land fish hold their place closely; sea fish swim a current round
    // the outside of the world, along its turn.
    float roam = land ? 0.025 : 0.0;
    float lon = land ? home.y + sin(uTime * (0.35 + seed * 0.5) + seed * 30.0) * roam : home.y + uTime * (0.25 + 0.2 * seed);
    float lat = land ? home.x + cos(uTime * (0.3 + seed * 0.4) + seed * 17.0) * roam * 0.5 : home.x * 0.35;
    vec3 v = vec3(cos(lat) * sin(lon - uYaw), sin(lat), cos(lat) * cos(lon - uYaw));
    float cp = cos(uPitch), sp = sin(uPitch);
    v = vec3(v.x, v.y * cp - v.z * sp, v.y * sp + v.z * cp);
    float r = R * (land ? 1.0 + 0.012 * sin(seed * 91.0 + uTime * 0.8) : 1.16 + 0.06 * seed);
    return vec3(c.x + v.x * r, c.y - v.y * r, v.z * r);
  }

  // Round a card's edge, a little way out, all going the same way round.
  vec3 ring(vec4 rect, float seed, float band) {
    float m = 22.0 + band * 46.0;
    vec4 r = vec4(rect.xy - m, rect.zw + 2.0 * m);
    float per = 2.0 * (r.z + r.w);
    float u = fract(seed * 7.13 + uTime * (0.018 + 0.022 * fract(seed * 3.1))) * per;
    vec2 p;
    if (u < r.z) p = vec2(r.x + u, r.y);
    else if (u < r.z + r.w) p = vec2(r.x + r.z, r.y + u - r.z);
    else if (u < 2.0 * r.z + r.w) p = vec2(r.x + r.z - (u - r.z - r.w), r.y + r.w);
    else p = vec2(r.x, r.y + r.w - (u - 2.0 * r.z - r.w));
    return vec3(p, sin(seed * 50.0 + uTime) * 60.0);
  }

  // A mill: round and round a centre, wide (2: a stream across a card,
  // its top lane running left to right) or round (3: round Yumi).
  vec3 mill(vec4 rect, float seed, float band, float wide) {
    vec2 c = rect.xy + rect.zw * 0.5;
    // Outside the card it circles, where it can be seen.
    float rx = wide > 0.5 ? rect.z * (0.6 + band * 0.12) : rect.z * (0.56 + band * 0.16);
    float ry = wide > 0.5 ? rect.w * (0.6 + band * 0.14) : rect.w * (0.56 + band * 0.14);
    float a = seed * TAU + uTime * (0.32 + 0.3 * fract(seed * 5.0)) * (wide > 0.5 ? 0.7 : 1.0);
    return vec3(c.x + cos(a) * rx, c.y + sin(a) * ry + (fract(seed * 9.0) - 0.5) * 26.0, sin(a) * rx * 0.6);
  }

  // A sweep: bands streaming across, left to right, as if through a lens.
  vec3 sweep(vec4 rect, float seed, float band) {
    // From the left edge of the screen, in through the viewfinder and out
    // just past it, so the words beside it stay clear.
    float from = -120.0;
    float to = rect.x + rect.z * 1.08;
    float x = from + fract(seed * 11.0 + uTime * (0.035 + 0.03 * fract(seed * 7.0))) * (to - from);
    float y = rect.y - 40.0 + (rect.w + 80.0) * fract(seed * 3.7) + sin(uTime + seed * 20.0) * 8.0;
    return vec3(x, y, (band - 0.5) * 120.0);
  }

  // A ball, the last defence: a tight sphere milling round its centre.
  vec3 ball(vec4 rect, float seed, float band) {
    vec2 c = rect.xy + rect.zw * 0.5;
    float lat = asin(2.0 * fract(seed * 5.1) - 1.0);
    float lon = seed * TAU + uTime * (0.8 + 0.5 * band);
    float r = 46.0 + 52.0 * band;
    vec3 v = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
    return vec3(c.x + v.x * r, c.y - v.y * r * 0.8, v.z * r);
  }

  // A fish's place in a dolphin (dolphin.ts placeInBody): its point of
  // the body (x along, up and across from the axis, the axis's height)
  // arched and stroked up and down, turned round the long axis, then to
  // the pose. Nearer the viewer the nearer side, so the far side is a
  // ghost (FISH_VERTEX's depth) and a turn shows.
  vec3 dolphin(vec4 point, vec4 pose, vec4 motion, float flip) {
    float tail = clamp((0.15 - point.x) / 0.67, 0.0, 1.0);
    float bend = -motion.y * point.x * point.x * 0.7 + motion.z * 0.1 * tail * tail * sin(motion.w + point.x * 4.5);
    float rc = cos(motion.x), rs = sin(motion.x);
    float up = point.w + bend + point.y * rc - point.z * rs;
    float near = point.y * rs + point.z * rc;
    bool left = flip > 0.5;
    float h = left ? pose.w - 3.14159265 : pose.w;
    float c = cos(h), s = sin(h);
    vec2 p = vec2(left ? -point.x : point.x, -up) * pose.z;
    return vec3(pose.x + p.x * c - p.y * s, pose.y + p.x * s + p.y * c, 28.0 + clamp(near / 0.075, -1.3, 1.3) * 40.0);
  }

  vec3 targetOf(float type, vec4 rect, vec4 home, float seed, float band) {
    if (type > 5.5) return lensPlace(rect, type - 6.0, fishUv, uTime);
    if (type < 0.5) return earth(rect, home, seed);
    if (type < 1.5) return ring(rect, seed, band);
    if (type < 2.5) return mill(rect, seed, band, 1.0);
    if (type < 3.5) return mill(rect, seed, band, 0.0);
    if (type < 4.5) return sweep(rect, seed, band);
    return ball(rect, seed, band);
  }
`;

const VELOCITY = /* glsl */ `
  ${LENS}
  ${TARGETS}
  uniform float uDt;
  uniform float uMix;
  uniform sampler2D tHome;
  uniform sampler2D tShape;
  uniform vec4 uKeep[${KEEP}];
  uniform float uKeepCount;
  uniform vec2 uPointer;
  uniform vec2 uPointerVel;
  uniform float uPointerOn;
  uniform float uIdle;
  uniform vec4 uWaves[${WAVES}];
  uniform float uScroll;
  uniform vec4 uLane;
  uniform float uReturnShare;

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    fishUv = uv;
    vec4 P = texture2D(tPos, uv);
    vec4 V = texture2D(tVel, uv);
    vec4 H = texture2D(tHome, uv);
    vec4 S = texture2D(tShape, uv);
    float seed = H.z;
    float band = fract(seed * 5.3);
    // Each fish leaves for the next formation at its own moment, so the
    // school moves between them in streams, not all at once.
    float leave = fract(seed * 13.7);
    float type = uMix > leave ? uTypeB : uTypeA;
    // The dolphin's share of the school, each fish joining and leaving it
    // at its own moment, so they come and go in streams.
    float pick = fract(seed * 17.31);
    bool inDolphin = uDolphinShare > 0.0 && pick < uDolphinShare && uDolphinJoin > pick / uDolphinShare;
    // A part of it, mixed through, is the calf.
    bool calf = fract(pick * 53.7) < uCalf;
    vec3 target = inDolphin
      ? calf ? dolphin(S, uBody[1], uMotion[1], uFlip.y) : dolphin(S, uBody[0], uMotion[0], uFlip.x)
      : uMix > leave ? targetOf(uTypeB, uRectB, H, seed, band) : targetOf(uTypeA, uRectA, H, seed, band);
    // Home from a dive: under the card (under water) to the lane by its
    // right edge, up the lane, and only then to its place. Which stage a
    // fish is at is where it is, so it holds at any frame rate. A fish let
    // go of the dolphin above the water but below the words over the card
    // (uLane.w) goes down under first: let go straight home there, it was
    // caught in the corner of the plain line and the title (2026-12-06).
    // On the lane the words do not push it: it passes behind them.
    bool onLane = false;
    if (!inDolphin && uReturnShare > 0.0 && pick < uReturnShare) {
      vec3 pos0 = P.xyz;
      if (pos0.y > uLane.w && pos0.x < uLane.x - 30.0) {
        target = vec3(uLane.x + 10.0, max(pos0.y, uLane.y + 40.0), 0.0);
        onLane = true;
      } else if (pos0.y > uLane.z && pos0.x > uLane.x - 40.0) {
        target = vec3(uLane.x, uLane.z - 50.0, 0.0);
        onLane = true;
      }
    }
    // On the Earth the fish keep close to their places and so swim the way
    // it turns, together: a school milling round the world. In the dolphin
    // closer still, so its outline reads.
    bool onEarth = !inDolphin && type < 0.5;
    // In a thing in the Lens, held closest of all: it is a picture.
    bool onThing = !inDolphin && !onLane && type > 5.5;
    bool held = onEarth || inDolphin || onThing;

    vec3 pos = P.xyz;
    vec3 vel = V.xyz;
    vec3 to = target - pos;
    float dist = length(to);
    float top = 360.0 + 240.0 * fract(seed * 2.9);
    float reach = inDolphin ? top * 2.2 : top;
    // In a dolphin a fish swims as its place in it moves, and closes on
    // it besides: a leaping dolphin is fast, and a fish only chasing its
    // place trails it, smearing the shape (2026-12-06).
    vec3 lead = vec3(0.0);
    if (inDolphin) {
      vec3 before = calf ? dolphin(S, uBodyBefore[1], uMotionBefore[1], uFlip.y) : dolphin(S, uBodyBefore[0], uMotionBefore[0], uFlip.x);
      lead = (target - before) / max(uDt, 1e-3);
      float fast = length(lead);
      if (fast > 2400.0) lead *= 2400.0 / fast;
    }
    vec3 desired = lead + to / max(dist, 1e-3) * min(reach * (onThing ? 1.4 : 1.0), dist * (inDolphin ? 9.0 : onThing ? 7.0 : onEarth ? 4.0 : 2.4));
    vec3 acc = (desired - vel) * (inDolphin ? 16.0 : onThing ? 11.0 : onEarth ? 4.5 : 2.6);

    // The current: slow, and the same for neighbours, so they turn together.
    vec2 q = pos.xy * 0.0035 + uTime * 0.06;
    acc.xy += vec2(sin(q.y * 3.1 + q.x * 0.7), cos(q.x * 2.7 - q.y * 0.9)) * (inDolphin ? 3.0 : onThing ? 1.5 : onEarth ? 6.0 : 70.0);

    // Crossing the screen, the fish go round the first screen's words
    // rather than through them (Chi, 2026-12-05); near their places they
    // may lie behind them. Not the dolphin, whose leap is over the title,
    // and never off a fish's own place: a line its place is behind lets it
    // through (2026-12-06: fish bound for the Earth behind the title were
    // held above it, and slid to and fro in a line by the language pill).
    if (!inDolphin && !onLane && uKeepCount > 0.5) {
      float transit = smoothstep(90.0, 220.0, dist);
      for (int k = 0; k < ${KEEP}; k++) {
        if (float(k) >= uKeepCount || transit <= 0.0) break;
        vec4 r = uKeep[k];
        vec2 home = abs(target.xy - (r.xy + r.zw * 0.5)) - (r.zw * 0.5 + 16.0);
        if (max(home.x, home.y) < 36.0) continue;
        vec2 d = pos.xy - (r.xy + r.zw * 0.5);
        vec2 qd = abs(d) - (r.zw * 0.5 + 16.0);
        float outside = max(qd.x, qd.y);
        if (outside < 36.0) {
          vec2 n = qd.x > qd.y ? vec2(sign(d.x), 0.0) : vec2(0.0, sign(d.y));
          // Out, and along the box toward where it is going.
          vec2 along = vec2(-n.y, n.x) * sign(dot(vec2(-n.y, n.x), to.xy) + 1e-4);
          float f = smoothstep(36.0, -24.0, outside) * transit;
          acc.xy += (n * 1500.0 + along * 700.0) * f;
          acc.xy -= n * min(0.0, dot(vel.xy, n)) * 6.0 * f;
        }
      }
    }

    float flash = V.w * pow(0.02, uDt);

    if (uPointerOn > 0.5) {
      vec2 d = pos.xy - uPointer;
      float r = length(d);
      // The predator: away, and to the side it is not swimming toward —
      // the school parts round it and closes behind (the fountain). A
      // thing in the Lens only ripples round it, and closes again.
      float reach = onThing ? 46.0 : 150.0;
      if (r < reach) {
        float f = 1.0 - r / reach;
        f *= f;
        vec2 away = d / max(r, 1.0);
        float sp = length(uPointerVel);
        vec2 side = away;
        if (sp > 20.0) {
          vec2 perp = vec2(-uPointerVel.y, uPointerVel.x) / sp;
          side = perp * sign(dot(perp, d) + 1e-4);
        }
        acc.xy += (away * 0.55 + side * 0.9) * f * (2200.0 + sp * 2.5) * (onThing ? 0.45 : 1.0);
        flash = max(flash, f * min(1.0, sp / 900.0));
      }
      // Curiosity: a finger at rest gathers the fish near it to circle it.
      if (uIdle > 0.5 && r < 280.0 && !onThing) {
        float a = atan(d.y, d.x) + 0.9;
        vec2 round = uPointer + vec2(cos(a), sin(a)) * (64.0 + 70.0 * band);
        acc.xy += ((round - pos.xy) * 3.0 - vel.xy * 0.6) * (1.0 - r / 280.0) * 1.4;
      }
    }

    // Flash waves: a ring running out faster than any fish swims; the fish
    // it reaches turn away and catch the light.
    for (int i = 0; i < ${WAVES}; i++) {
      vec4 w = uWaves[i];
      if (w.w <= 0.0) continue;
      float age = uTime - w.z;
      if (age < 0.0 || age > 1.8) continue;
      vec2 d = pos.xy - w.xy;
      float r = length(d);
      float hit = smoothstep(46.0, 0.0, abs(r - age * 760.0)) * w.w * (1.0 - age / 1.8);
      flash = max(flash, hit);
      acc.xy += d / max(r, 1.0) * hit * 1100.0;
    }

    // The page's own current: scrolled, the school is carried with it.
    acc.y -= uScroll * 0.9;

    vec3 next = vel + acc * uDt;
    float speed = length(next);
    // Never still: a schooling fish swims on and circles back.
    float least = onThing ? 4.0 : held ? 10.0 : 46.0 + 40.0 * band;
    if (speed < least) next = (speed > 1e-3 ? next / speed : vec3(cos(seed * 40.0), sin(seed * 40.0), 0.0)) * least;
    if (speed > 1400.0) next = next / speed * 1400.0;
    // A sharp turn catches the light too.
    if (speed > 60.0 && length(vel) > 60.0) {
      float turn = 1.0 - dot(normalize(vel.xy + 1e-4), normalize(next.xy + 1e-4));
      flash = max(flash, smoothstep(0.05, 0.4, turn) * 0.8);
    }
    gl_FragColor = vec4(next, min(flash, 1.0));
  }
`;

const POSITION = /* glsl */ `
  uniform float uDt;
  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 P = texture2D(tPos, uv);
    vec4 V = texture2D(tVel, uv);
    gl_FragColor = vec4(P.xyz + V.xyz * uDt, 1.0);
  }
`;

/* A fish, drawn in its own quad (Chi, 2026-12-01: 魚要更像魚): a rounded
   head with an eye, a body swelling and tapering to the tail's root, a
   forked tail, and the body and tail swinging side to side as it swims,
   faster the faster it goes; dark along the back and silver along the
   belly, all silver when it turns to the light. Behind it, a thin trail of
   light, longer the faster it swims: a fish that is also a fibre. */
const FISH_VERTEX = /* glsl */ `
  ${CAUSTIC_GLSL}
  ${LENS}
  uniform float uMix;
  uniform float uTypeA;
  uniform float uTypeB;
  uniform vec4 uRectA;
  uniform vec4 uRectB;
  uniform sampler2D tPos;
  uniform sampler2D tVel;
  uniform vec2 uView;
  uniform float uTime;
  uniform float uLight;
  uniform float uDolphinShare;
  uniform float uDolphinJoin;
  uniform float uStrength;
  uniform sampler2D tShape;
  uniform sampler2D tMask;
  uniform vec4 uMaskRect;
  uniform float uMaskOn;
  uniform vec2 uSurface;
  uniform vec2 uTilt;
  attribute vec2 aCorner;
  attribute vec2 aRef;
  attribute float aTone;
  varying float vWords;    // behind the first screen's words (0..1)
  varying float vUnder;    // under the sea's surface (0..1)
  varying vec2 vLocal;     // px from the head, along and across
  varying float vBody;     // the body's length, px
  varying float vTrail;    // the trail's length, px
  varying float vHalf;     // the quad's half-width, px
  varying float vFlash;
  varying float vNear;
  varying float vTone;
  varying float vWag;
  varying float vBack;     // which side of the fish is its back, -1 or 1
  varying float vLit;      // the light from above where it swims
  varying float vDim;      // the rest of the school, dimmed while part of it is a dolphin
  varying float vCounter;  // in a dolphin, toward its back (1) or its belly (-1)
  varying float vThing;    // at its place in a thing in the Lens (0..1)
  varying vec4 vThingColour; // that place's colour as lit, and how much shows

  void main() {
    vec4 P = texture2D(tPos, aRef);
    // While part of the school is a dolphin (its fish chosen as in the
    // velocity pass: aTone is the fish's seed), the rest dims and the
    // dolphin's fish are a little larger, so its shape reads over the Earth.
    float pick = fract(aTone * 17.31);
    bool mine = uDolphinShare > 0.0 && pick < uDolphinShare && uDolphinJoin > pick / uDolphinShare;
    float partial = uDolphinShare > 0.0 && uDolphinShare < 0.999 ? uDolphinJoin : 0.0;
    vDim = mine ? mix(uStrength, 1.0, uDolphinJoin) : uStrength * (1.0 - 0.6 * partial);
    // Its place in the body: up from the axis is toward the back. The
    // back's fins dark too; the flukes as the back.
    vec4 S = texture2D(tShape, aRef);
    vCounter = mine ? clamp(S.y / 0.05, -1.0, 1.0) * uDolphinJoin : 0.0;
    // A fish swimming through a line of light catches it.
    vLit = uLight > 0.0 ? causticWeb(P.xy, uTime) * uLight * (1.0 - 0.6 * clamp(P.y / uView.y, 0.0, 1.0)) : 0.0;
    vec4 V = texture2D(tVel, aRef);
    // In a thing in the Lens (its formation chosen as in the velocity
    // pass): how near its place it is, and that place's colour.
    float leave = fract(aTone * 13.7);
    float typeNow = uMix > leave ? uTypeB : uTypeA;
    vThing = 0.0;
    vThingColour = vec4(0.0);
    float thingSize = 0.0;
    if (typeNow > 5.5 && !mine) {
      vec4 rect = uMix > leave ? uRectB : uRectA;
      float kind = typeNow - 6.0;
      vec3 goal = lensPlace(rect, kind, aRef, uTime);
      vThing = 1.0 - smoothstep(4.0, 70.0, length(goal.xy - P.xy));
      vThingColour = lensColour(kind, aRef, uTime);
      // Round fish, small enough for the thing's detail to read.
      thingSize = clamp(min(rect.z, rect.w) / 430.0, 0.18, 0.46);
    }
    float speed = length(V.xy);
    vec2 dir = speed > 1e-3 ? V.xy / speed : vec2(1.0, 0.0);
    vec2 side = vec2(-dir.y, dir.x);
    float near = clamp(P.z / 240.0 * 0.5 + 0.5, 0.0, 1.0);
    // Behind a letter of the first screen, as though deeper: smaller,
    // fainter and softer (the fragment), so the words read (2026-12-06).
    vec2 m = (P.xy - uMaskRect.xy) / uMaskRect.zw;
    vWords = uMaskOn > 0.5 && m.x > 0.0 && m.y > 0.0 && m.x < 1.0 && m.y < 1.0 ? texture2D(tMask, m).r : 0.0;
    // Under the sea's surface (the card's top edge), and how far.
    vUnder = uSurface.y * smoothstep(-2.0, 30.0, P.y - uSurface.x);
    float size = mix(0.62, 1.15, near) * (0.85 + 0.3 * aTone) * (mine ? 1.0 + 0.14 * partial : 1.0) * (1.0 - 0.18 * vWords);
    size = mix(size, thingSize, vThing);
    float body = 12.0 * size;
    // A dolphin's fish swim with it, still against its body: no streak
    // behind them, or the whole dolphin smears along its leap.
    float trail = clamp(speed * 0.05, 0.0, 34.0) * size * (mine ? 1.0 - 0.9 * uDolphinJoin : 1.0) * (1.0 - vThing);
    float halfW = mix(body * 0.36 + V.w * 4.0, body * 0.5, vThing);
    // The quad runs from the trail's end (x = -1) to the head (x = 1).
    float total = body + trail;
    vec2 head = P.xy + dir * body * 0.45;
    vec2 centre = head - dir * total * 0.5;
    vec2 p = centre + dir * aCorner.x * total * 0.5 + side * aCorner.y * halfW;
    // The phone tipped: the near fish move with it, the far against it,
    // so the school has depth (Chi, 2026-12-06: 傾斜手機有景深).
    p += uTilt * (near - 0.45) * 26.0;
    // Under water the light is bent: the fish waver a little.
    p.x += sin(P.y * 0.045 + uTime * 2.4 + aTone * 6.0) * 2.4 * vUnder;
    vLocal = vec2((1.0 - aCorner.x) * 0.5 * total, aCorner.y * halfW);
    vBody = body;
    vTrail = trail;
    vHalf = halfW;
    vFlash = V.w;
    vNear = near;
    vTone = aTone;
    // Tail beats: faster when swimming hard, each fish on its own beat.
    vWag = uTime * (5.0 + speed * 0.025) + aTone * 40.0;
    // Its back is the side that faces up the screen (countershading).
    vBack = side.y < 0.0 ? 1.0 : -1.0;
    vec2 clip = p / uView * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  }
`;

const FISH_FRAGMENT = /* glsl */ `
  uniform float uAlpha;
  varying float vDim;
  varying float vCounter;
  varying vec2 vLocal;
  varying float vBody;
  varying float vTrail;
  varying float vHalf;
  varying float vFlash;
  varying float vNear;
  varying float vTone;
  varying float vWag;
  varying float vBack;
  varying float vLit;
  varying float vWords;
  varying float vUnder;
  varying float vThing;
  varying vec4 vThingColour;

  void main() {
    float s = vLocal.x;            // px back from the head
    float across = vLocal.y;       // px to the side
    vec3 deep = vec3(0.06, 0.14, 0.3);
    vec3 ice = vec3(0.42, 0.8, 0.98);
    vec3 silver = vec3(0.93, 0.98, 1.0);
    // One fish in eight is cobalt (gold until 2026-12-05, navy and ice).
    vec3 cobalt = vec3(0.24, 0.45, 0.92);
    // The far side all but gone, so the near side's oceans stay open and
    // its continents read; only a ghost of the far side shows through.
    // Behind a letter, a fish is a tenth of itself (a quarter until
    // 2026-12-25: 最好讀的); under the surface, a little less than itself.
    float depthAlpha = mix(0.035, 1.0, smoothstep(0.4, 0.62, vNear)) * (1.0 - 0.9 * vWords) * (1.0 - 0.22 * vUnder);
    // Softer behind the words, as though seen through more water.
    float soft = 1.0 + 2.6 * vWords;

    if (s > vBody) {
      // The trail of light behind it.
      float t = (s - vBody) / max(vTrail, 1e-3);
      float line = exp(-across * across * 1.6 / soft) * (1.0 - t) * (1.0 - t);
      vec3 c = mix(ice, silver, vFlash);
      gl_FragColor = vec4(c, line * 0.55 * depthAlpha * uAlpha * vDim);
      return;
    }

    float t = s / vBody;           // 0 at the head, 1 at the tail's tip
    float maxW = vBody * 0.145;
    // The body bends: more towards the tail.
    float bend = sin(vWag - t * 4.0) * maxW * 0.55 * t * t;
    float y = across - bend;
    // Its outline: a rounded head, swelling, tapering to the tail's root.
    // A sardine's: a pointed snout, deepest a third of the way back, then a
    // long taper to a slim root for the tail.
    float w = t < 0.34 ? maxW * pow(sin(t / 0.34 * 1.5707963), 0.85) : mix(maxW, maxW * 0.18, smoothstep(0.34, 0.78, t));
    float bodyIn = smoothstep(w + 0.7 * soft, w - 0.3 * soft, abs(y)) * step(t, 0.8);
    // The tail: a fork, wide at the tip, notched in the middle.
    float fin = 0.0;
    if (t > 0.7) {
      float f = smoothstep(0.7, 1.0, t);
      float outer = maxW * (0.22 + 1.35 * f);
      float notch = maxW * 1.15 * smoothstep(0.84, 1.0, t);
      fin = smoothstep(outer + 0.6, outer - 0.4, abs(y)) * smoothstep(notch - 0.4, notch + 0.6, abs(y));
    }
    float shape = max(bodyIn, fin);
    // In a thing in the Lens, a round fish of its place's colour.
    if (vThing > 0.0) {
      float r = vBody * 0.45;
      float roundFish = smoothstep(r + 0.6, r - 0.6, length(vec2(s - vBody * 0.45, across)));
      shape = mix(shape, roundFish, vThing);
    }
    if (shape <= 0.0) discard;

    // Dark along the back, silver along the belly; silver all over in a flash.
    float belly = clamp(0.5 - y / max(w, 0.5) * 0.5 * vBack, 0.0, 1.0);
    vec3 skin = mix(deep, vTone > 0.88 ? cobalt : ice, 0.35 + 0.65 * vNear);
    vec3 c = mix(skin * 0.75, mix(skin, silver, 0.55), belly);
    // In a dolphin, its back slate blue and its belly silver
    // (countershading): which way up it is shows as it turns.
    vec3 slate = vec3(0.17, 0.3, 0.55);
    c = mix(c, slate * (0.8 + 0.4 * vNear), max(vCounter, 0.0) * 0.8);
    c = mix(c, silver, max(-vCounter, 0.0) * 0.7);
    c = mix(c, silver, vFlash * 0.9);
    c = mix(c, silver, vLit * 0.55);
    // Under the surface, the water's own blue over it.
    c = mix(c, vec3(0.16, 0.3, 0.55), 0.38 * vUnder);
    // The eye, near the head, toward its back.
    float eye = smoothstep(0.75, 0.2, length(vec2(s - vBody * 0.13, across + vBack * maxW * 0.3)));
    c = mix(c, vec3(0.05, 0.1, 0.2), eye * 0.6 * smoothstep(0.7, 0.9, vNear) * (1.0 - vFlash));
    // A rim of light, so the fish still reads as light.
    float rim = smoothstep(w - 1.2, w, abs(y)) * bodyIn;
    c = mix(c, ice, rim * 0.35);
    float alpha = shape * depthAlpha * uAlpha * vDim;
    if (vThing > 0.0) {
      c = mix(c, mix(vThingColour.rgb, silver, vFlash * 0.4), vThing);
      alpha = mix(alpha, shape * vThingColour.a * uAlpha, vThing);
    }
    gl_FragColor = vec4(c, alpha);
  }
`;

function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createFishSchool(
  canvas: HTMLCanvasElement,
  side: number,
  view: { width: number; height: number },
  options: SchoolOptions = {},
): FishSchool | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  if (!renderer.capabilities.isWebGL2) {
    renderer.dispose();
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  const count = side * side;
  const gpu = new GPUComputationRenderer(side, side, renderer);
  // Half floats where a device cannot render to full ones (some phones).
  if (!renderer.extensions.has("EXT_color_buffer_float")) gpu.setDataType(THREE.HalfFloatType);

  const random = rand(23);
  // Where each fish belongs on the Earth: mostly over land, so the
  // continents are where the school is thickest.
  const home = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    // Nearly all over land, and coasts first, so each continent has an
    // edge; the few sea fish swim a current round the outside instead of
    // filling the oceans (Chi, 2026-12-01: 讓大陸形狀更清楚).
    const seaFish = random() < 0.05;
    let lat = 0;
    let lon = 0;
    for (let tries = 0; tries < 120; tries += 1) {
      lat = Math.asin(2 * random() - 1) * (180 / Math.PI);
      lon = random() * 360 - 180;
      if (seaFish) break;
      if (!isLand(lat, lon)) continue;
      const coast = !isLand(lat + 2, lon) || !isLand(lat - 2, lon) || !isLand(lat, lon + 2.5) || !isLand(lat, lon - 2.5);
      if (coast || random() < 0.45) break;
    }
    const land = !seaFish && isLand(lat, lon);
    home.set([(lat * Math.PI) / 180, (lon * Math.PI) / 180, random(), land ? 1 : 0], i * 4);
  }
  const homeTexture = new THREE.DataTexture(home, side, side, THREE.RGBAFormat, THREE.FloatType);
  homeTexture.needsUpdate = true;

  // They begin out of sight, one bundle per language from each of seven
  // directions, already swimming in.
  const pos0 = gpu.createTexture();
  const vel0 = gpu.createTexture();
  const p = pos0.image.data as Float32Array;
  const v = vel0.image.data as Float32Array;
  const cx = view.width / 2;
  const cy = view.height * 0.4;
  const far = Math.max(view.width, view.height) * 0.75;
  const enter = options.enter;
  for (let i = 0; i < count; i += 1) {
    if (enter) {
      // A cloud off the screen's edge, all swimming one way, each a little its own.
      const r = Math.sqrt(random());
      const a = random() * Math.PI * 2;
      p.set([enter.x + Math.cos(a) * r * enter.spreadX, enter.y + Math.sin(a) * r * enter.spreadY, (random() - 0.5) * 200, 1], i * 4);
      v.set([enter.vx * (0.7 + random() * 0.6), enter.vy * (0.7 + random() * 0.6) + (random() - 0.5) * 80, 0, 0], i * 4);
      continue;
    }
    const group = Math.floor(home[i * 4 + 2] * 7);
    const a = (group / 7) * Math.PI * 2 + (random() - 0.5) * 0.35;
    const out = far + random() * 260;
    p.set([cx + Math.cos(a) * out, cy + Math.sin(a) * out, (random() - 0.5) * 200, 1], i * 4);
    v.set([-Math.cos(a + 0.6) * 300, -Math.sin(a + 0.6) * 300, 0, 0], i * 4);
  }

  // Each fish's place in a dolphin's body (SchoolFrame.dolphin), if there is one.
  const shapeData = new Float32Array(count * 4);
  if (options.shape) {
    const points = options.shape.length / 4;
    for (let i = 0; i < count && points; i += 1) {
      const k = i % points;
      shapeData.set(options.shape.subarray(k * 4, k * 4 + 4), i * 4);
    }
  }
  const shapeTexture = new THREE.DataTexture(shapeData, side, side, THREE.RGBAFormat, THREE.FloatType);
  shapeTexture.needsUpdate = true;

  // The Lens's things, a band of the texture each; empty until they are wanted (setObjects).
  const objectTexture = new THREE.DataTexture(new Float32Array(count * 4 * KINDS), side, side * KINDS, THREE.RGBAFormat, THREE.FloatType);
  const objectSurfaceTexture = new THREE.DataTexture(new Float32Array(count * 4 * KINDS), side, side * KINDS, THREE.RGBAFormat, THREE.FloatType);
  objectTexture.needsUpdate = true;
  objectSurfaceTexture.needsUpdate = true;

  const velocity: Variable = gpu.addVariable("tVel", VELOCITY, vel0);
  const position: Variable = gpu.addVariable("tPos", POSITION, pos0);
  gpu.setVariableDependencies(velocity, [position, velocity]);
  gpu.setVariableDependencies(position, [position, velocity]);
  const vu = velocity.material.uniforms;
  Object.assign(vu, {
    uTime: { value: 0 },
    uDt: { value: 0.016 },
    uMix: { value: 0 },
    uRectA: { value: new THREE.Vector4() },
    uRectB: { value: new THREE.Vector4() },
    uTypeA: { value: 0 },
    uTypeB: { value: 0 },
    uYaw: { value: 0 },
    uPitch: { value: 0.42 },
    tHome: { value: homeTexture },
    tShape: { value: shapeTexture },
    tObject: { value: objectTexture },
    tObjectSurface: { value: objectSurfaceTexture },
    uBody: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uMotion: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uBodyBefore: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uMotionBefore: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uFlip: { value: new THREE.Vector2() },
    uCalf: { value: 0 },
    uDolphinShare: { value: 0 },
    uDolphinJoin: { value: 0 },
    uKeep: { value: Array.from({ length: KEEP }, () => new THREE.Vector4()) },
    uKeepCount: { value: 0 },
    uPointer: { value: new THREE.Vector2() },
    uPointerVel: { value: new THREE.Vector2() },
    uPointerOn: { value: 0 },
    uIdle: { value: 0 },
    uWaves: { value: Array.from({ length: WAVES }, () => new THREE.Vector4()) },
    uScroll: { value: 0 },
    uView: { value: new THREE.Vector2(view.width, view.height) },
    uLane: { value: new THREE.Vector4() },
    uReturnShare: { value: 0 },
  });
  position.material.uniforms.uDt = { value: 0.016 };
  const failed = gpu.init();
  if (failed) {
    gpu.dispose();
    homeTexture.dispose();
    shapeTexture.dispose();
    objectTexture.dispose();
    objectSurfaceTexture.dispose();
    renderer.dispose();
    return null;
  }

  // One streak per fish, in a single draw.
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(18), 3));
  geometry.setAttribute("aCorner", new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), 2));
  const ref = new Float32Array(count * 2);
  const tone = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    ref[i * 2] = ((i % side) + 0.5) / side;
    ref[i * 2 + 1] = (Math.floor(i / side) + 0.5) / side;
    tone[i] = home[i * 4 + 2];
  }
  geometry.setAttribute("aRef", new THREE.InstancedBufferAttribute(ref, 2));
  geometry.setAttribute("aTone", new THREE.InstancedBufferAttribute(tone, 1));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tPos: { value: null },
      tVel: { value: null },
      uView: { value: new THREE.Vector2(view.width, view.height) },
      uAlpha: { value: 1 },
      uStrength: { value: 1 },
      uTime: { value: 0 },
      uDolphinShare: { value: 0 },
      uDolphinJoin: { value: 0 },
      tShape: { value: shapeTexture },
      uLight: { value: options.caustics ? 1 : 0 },
      tMask: { value: null },
      uMaskRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uMaskOn: { value: 0 },
      uSurface: { value: new THREE.Vector2() },
      uTilt: { value: new THREE.Vector2() },
      tObject: { value: objectTexture },
      tObjectSurface: { value: objectSurfaceTexture },
      uMix: { value: 0 },
      uTypeA: { value: 0 },
      uTypeB: { value: 0 },
      uRectA: { value: new THREE.Vector4() },
      uRectB: { value: new THREE.Vector4() },
    },
    vertexShader: FISH_VERTEX,
    fragmentShader: FISH_FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // The y flip to clip space reverses every streak's winding.
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const camera = new THREE.Camera();


  let hadDolphin = false;
  // The words' picture, made when it is first given.
  let maskTexture: THREE.CanvasTexture | null = null;
  let maskVersion = -1;
  return {
    setObjects(objects) {
      const place = objectTexture.image.data as Float32Array;
      const surface = objectSurfaceTexture.image.data as Float32Array;
      objects.slice(0, KINDS).forEach((points, k) => {
        place.set(points.place.subarray(0, count * 4), k * count * 4);
        surface.set(points.surface.subarray(0, count * 4), k * count * 4);
      });
      objectTexture.needsUpdate = true;
      objectSurfaceTexture.needsUpdate = true;
    },
    resize(width, height, pixelRatio) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      material.uniforms.uView.value.set(width, height);
      vu.uView.value.set(width, height);
    },
    frame(frame) {
      const dt = Math.min(0.05, Math.max(0.001, frame.dt));
      vu.uTime.value = frame.time;
      vu.uDt.value = dt;
      position.material.uniforms.uDt.value = dt;
      vu.uMix.value = frame.mix;
      vu.uRectA.value.set(...frame.a.rect);
      vu.uRectB.value.set(...frame.b.rect);
      vu.uTypeA.value = frame.a.type;
      vu.uTypeB.value = frame.b.type;
      vu.uYaw.value = frame.yaw;
      vu.uPitch.value = frame.pitch;
      vu.uPointer.value.set(frame.pointer.x, frame.pointer.y);
      vu.uPointerVel.value.set(frame.pointer.vx, frame.pointer.vy);
      vu.uPointerOn.value = frame.pointer.on ? 1 : 0;
      vu.uIdle.value = frame.pointer.idle ? 1 : 0;
      (vu.uWaves.value as THREE.Vector4[]).forEach((wave, i) => {
        const w = frame.waves[i];
        if (w) wave.set(w.x, w.y, w.t, w.strength);
        else wave.set(0, 0, 0, 0);
      });
      vu.uScroll.value = frame.scroll;
      const pod = frame.dolphin;
      if (pod) {
        const flips = vu.uFlip.value as THREE.Vector2;
        const body = vu.uBody.value as THREE.Vector4[];
        const motion = vu.uMotion.value as THREE.Vector4[];
        pod.bodies.slice(0, 2).forEach((b, i) => {
          // Where it was last frame, so its fish move with it; none, as it sets out.
          (vu.uBodyBefore.value as THREE.Vector4[])[i].copy(hadDolphin ? body[i] : body[i].set(b.x, b.y, b.length, b.heading));
          (vu.uMotionBefore.value as THREE.Vector4[])[i].copy(hadDolphin ? motion[i] : motion[i].set(b.roll, b.flex, b.stroke, b.beat));
          body[i].set(b.x, b.y, b.length, b.heading);
          motion[i].set(b.roll, b.flex, b.stroke, b.beat);
          flips.setComponent(i, b.flip ? 1 : 0);
        });
      }
      hadDolphin = !!pod;
      vu.uCalf.value = pod && pod.bodies.length > 1 ? pod.calf : 0;
      vu.uDolphinShare.value = pod ? pod.share : 0;
      vu.uDolphinJoin.value = pod ? pod.join : 0;
      const keep = frame.keepOut ?? [];
      (vu.uKeep.value as THREE.Vector4[]).forEach((box, i) => {
        const k = keep[i];
        if (k) box.set(k[0], k[1], k[2], k[3]);
        else box.set(0, 0, 0, 0);
      });
      vu.uKeepCount.value = Math.min(KEEP, keep.length);
      const lane = frame.lane;
      (vu.uLane.value as THREE.Vector4).set(lane?.x ?? 0, lane?.surface ?? 0, lane?.top ?? 0, lane?.floor ?? 0);
      vu.uReturnShare.value = lane?.share ?? 0;
      gpu.compute();
      const mu = material.uniforms;
      const words = frame.words;
      if (words && words.canvas.width > 1) {
        // A texture keeps the size it was made at: a picture of another size is a new one.
        const size = `${words.canvas.width}x${words.canvas.height}`;
        if (!maskTexture || maskTexture.image !== words.canvas || maskTexture.name !== size) {
          maskTexture?.dispose();
          maskTexture = new THREE.CanvasTexture(words.canvas);
          maskTexture.name = size;
          maskTexture.flipY = false;
          maskTexture.generateMipmaps = false;
          maskTexture.minFilter = THREE.LinearFilter;
          maskTexture.magFilter = THREE.LinearFilter;
          maskVersion = -1;
        }
        if (words.version !== maskVersion) {
          maskVersion = words.version;
          maskTexture.needsUpdate = true;
        }
        mu.tMask.value = maskTexture;
        (mu.uMaskRect.value as THREE.Vector4).set(words.rect[0], words.rect[1], Math.max(1, words.rect[2]), Math.max(1, words.rect[3]));
        mu.uMaskOn.value = 1;
      } else {
        mu.uMaskOn.value = 0;
      }
      (mu.uSurface.value as THREE.Vector2).set(frame.surface?.y ?? 0, frame.surface?.on ?? 0);
      (mu.uTilt.value as THREE.Vector2).set(frame.tilt?.x ?? 0, frame.tilt?.y ?? 0);
      material.uniforms.tPos.value = gpu.getCurrentRenderTarget(position).texture;
      material.uniforms.tVel.value = gpu.getCurrentRenderTarget(velocity).texture;
      material.uniforms.uAlpha.value = frame.alpha;
      material.uniforms.uStrength.value = frame.strength ?? 1;
      material.uniforms.uDolphinShare.value = vu.uDolphinShare.value;
      material.uniforms.uDolphinJoin.value = vu.uDolphinJoin.value;
      material.uniforms.uTime.value = frame.time;
      material.uniforms.uMix.value = frame.mix;
      material.uniforms.uTypeA.value = frame.a.type;
      material.uniforms.uTypeB.value = frame.b.type;
      (material.uniforms.uRectA.value as THREE.Vector4).set(...frame.a.rect);
      (material.uniforms.uRectB.value as THREE.Vector4).set(...frame.b.rect);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    dispose() {
      gpu.dispose();
      maskTexture?.dispose();
      homeTexture.dispose();
      shapeTexture.dispose();
      objectTexture.dispose();
      objectSurfaceTexture.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
