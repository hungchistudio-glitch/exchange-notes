import * as THREE from "three";

import {
  FLOOR_LIFE,
  FLOOR_SPEED,
  FLOOR_TILT,
  floorDepth,
  floorLineWave,
  floorWaterChunk,
  ringBounds,
  type FloorRipple,
  type FloorView,
} from "./floorWater";
import { IN_MIRROR } from "./realism/layers";

/* =========================================================
   The ground under Yumi (Chi, 2026-11-21)

   Standard: a contact shadow under her that breathes as she floats, and her
   own silhouette cast by a lamp at the upper left, falling soft across the
   paper to the lower right (her hat and charms with it, turning as she
   turns). Cosmic: her mirror image in an obsidian floor, fading and
   blurring as it goes down, the way the reference's black hole sits on its
   horizon.

   Chi then chose the reflection for both modes (2026-11-21: 全部統一像
   cosmic 一樣倒影): the Standard paper reads as lacquer, with a warm gold
   tint. The shadow kind stays here, unused, should a screen want it.

   Both are drawn inside her own WebGL context: one small extra render of
   her into a texture, then one quad over the region the effect covers.
   Nothing is ever read back to the CPU — the plinth's old reflection did
   that (copying each frame into a 2D canvas), and on an iPhone it was the
   costliest thing the shop did (PR #165).

   The camera looks at her straight on, so a real floor would be seen edge
   on. The floor here is the page's: the radar pad and the plinth are
   ellipses pressed to about a quarter of their width, so the floor is
   drawn as if seen from about fifteen degrees above, by the same pressing
   (TILT). The shadow is therefore not a shadow map: it is her silhouette
   pushed along the lamp onto the floor plane and pressed the same way,
   which is a single affine matrix applied in the pass's camera.
   ========================================================= */

export type YumiGround = {
  kind: "shadow" | "reflection";
  /** The floor line under her, in CSS px from the canvas's top. */
  floorY: number;
  /** Only on a plinth's top face: an ellipse in canvas CSS px. */
  clip?: { x: number; y: number; rx: number; ry: number } | null;
  /** 1 is the default weight; 0 draws nothing. */
  strength?: number;
  /** The contact shadow under her (Standard). The shop's plinth paints its own. */
  contact?: boolean;
  /**
   * Where the light is, as how far her shadow falls per unit of her height:
   * `x` to the right (− to the left), `z` toward the reader. The Standard
   * home follows the reader's clock (lib/home/sunlight.ts); without it, the
   * lamp at the upper left.
   */
  lamp?: { x: number; z: number } | null;
  /** The shadow's colour, 0xRRGGBB. */
  ink?: number;
  /** A reflection's touch of the room's light, 0xRRGGBB: ice in Cosmic,
      warm gold on the Standard paper's lacquer. */
  tint?: number;
  /** How much darker than she is her reflection is: 0.82 on obsidian; on
      pale lacquer it wants to be deeper to read at all. */
  shade?: number;
  /** How far below the floor the reflection reaches, in her radii (1.55). */
  reach?: number;
  /**
   * The water on a plinth's face (needs `clip`): its crests' light and its
   * troughs' shade, 0xRRGGBB, and how strongly each shows. Without it, the
   * rings are only the old glint in the reflection.
   */
  water?: { crest: number; trough: number; light: number; shade: number } | null;
  /** A faint ring from under her every few seconds as she floats (not under reduced motion). */
  breathing?: boolean;
  /**
   * The homes' floor as endless water (Chi, 2026-12-07: 透視無邊地面; see
   * floorWater.ts): rings run across a floor seen in perspective, back to
   * the horizon (CSS px from the canvas's top, at her eye) and off the
   * screen, lit on their crests and shaded in their troughs, and glow where
   * they meet the screen's edge. Not with `clip`.
   */
  endless?: { horizon: number; crest: number; trough: number; light: number; shade: number } | null;
};

/** The most ripples on the floor at once. */
const RIPPLES = 6;
/** A ripple's life, seconds, and how fast its ring runs out, px/s. */
const RIPPLE_LIFE = 1.6;
const RIPPLE_SPEED = 150;
/* On a plinth's water a ring lives long enough to reach the rim, come back
   off it and cross the face again. */
const WATER_LIFE = 2.6;
/* Her breath on the water while she floats: a faint ring every few seconds. */
const BREATH_STRENGTH = 0.2;
const BREATH_EVERY = [2.6, 4.4] as const;

/** How the floor is pressed on screen: the radar pad's scaleY(0.26). */
const TILT = FLOOR_TILT;
/* The lamp: up and to the left, a little behind her, so her silhouette
   falls to the lower right (the sketch Chi chose). Per unit of height, the
   shadow moves LAMP_X to the right and LAMP_Z toward the reader. */
const LAMP_X = 0.62;
const LAMP_Z = 1.05;
/* Below the floor, how far the reflection reaches, in shell radii. */
const REFLECTION_REACH = 1.55;
/*
 * A true mirror on the plinth (Chi, 2026-12-08: 真實鏡面（從下往上看）).
 * The plinth's face is drawn as if seen from about fifteen degrees above
 * (TILT), so the floor mirrors her as seen from as far below: twice that
 * angle from where she is drawn. A straight flip of her as drawn showed the
 * same face of her upside down, and on the narrow face of the plinth only a
 * slice of it (her fur's hanging hairs as a row of bright bars). The pass
 * camera orbits the point under her on the floor, which keeps that point
 * where it is on screen, so the mirrored region still lines up there.
 */
const MIRROR_PITCH = 2 * Math.asin(TILT);
const X_AXIS = new THREE.Vector3(1, 0, 0);

/* The passes' resolution, as a share of the canvas's own pixels. */
const SHADOW_SCALE = 0.42;
const REFLECTION_SCALE = 0.6;

const vertexShader = /* glsl */ `
  uniform vec4 uRectNdc;
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(mix(uRectNdc.xy, uRectNdc.zw, vUv), 0.0, 1.0);
  }
`;

/*
 * The water on a plinth's face (Chi, 2026-12-07: 完整水環＋邊緣反彈). The
 * rings used to be drawn only inside her reflection, in front of the line
 * she stands on and within a box her width, so their back halves and their
 * sides were never there. Now each is a whole ring across the face, front,
 * back and sides, with its echo off the rim. It is worked in the floor's own
 * plane: the face is a circle pressed into the ellipse uClip, so a pixel is
 * first taken back onto that circle. Each ring is a short train of waves
 * (two crests and the trough between), a little longer and slower to curl
 * the further it has run, and weaker as it spreads and ages. The echo takes
 * the rim, where it is nearest the pixel, as a straight wall and mirrors the
 * ring's source in it: from the middle of the face that is exactly a ring
 * coming back in, and near enough elsewhere.
 */
/* A ring's train of waves (floorWater.ts's packet, the same arithmetic). */
const packetChunk = /* glsl */ `
  vec2 packet(float d, float f) {
    float w = 8.0 + f * 0.035;
    float k = 0.46 - min(f, 300.0) * 0.0005;
    float x = d - f;
    float g = exp(-x * x / (w * w));
    return vec2(g * cos(x * k), g * (-2.0 * x / (w * w) * cos(x * k) - k * sin(x * k)));
  }
`;

const waterChunk = /* glsl */ `
  /* Height and slope (along the screen's x and y) at px, CSS px. */
  vec3 water(vec2 px) {
    float radius = max(uClip.z, 1.0);
    vec2 squash = vec2(1.0, uClip.z / max(uClip.w, 1.0));
    vec2 q = (px - uClip.xy) * squash;
    float qLength = length(q);
    vec2 n = qLength > 0.001 ? q / qLength : vec2(0.0, 1.0);
    vec3 sum = vec3(0.0);
    for (int i = 0; i < ${RIPPLES}; i++) {
      vec3 ripple = uRipples[i];
      if (ripple.z <= 0.0) continue;
      float f = ripple.y * ${RIPPLE_SPEED.toFixed(1)};
      float weight = ripple.z * pow(max(0.0, 1.0 - ripple.y / uLife), 1.5) * inversesqrt(1.0 + f / 70.0);
      vec2 s = (vec2(ripple.x, uFloorY) - uClip.xy) * squash;
      vec2 away = q - s;
      float d = length(away);
      vec2 wave = packet(d, f) * weight;
      sum += vec3(wave.x, (d > 0.001 ? away / d : vec2(0.0)) * wave.y);
      vec2 image = s + 2.0 * (radius - dot(s, n)) * n;
      vec2 back = q - image;
      float e = length(back);
      vec2 echo = packet(e, f) * weight * 0.55;
      sum += vec3(echo.x, (e > 0.001 ? back / e : vec2(0.0)) * echo.y);
    }
    return vec3(sum.x, sum.y, sum.z * squash.y);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uTexel;
  uniform vec4 uRect;      // x, y, w, h in CSS px (y down)
  uniform vec2 uCanvasPx;  // device px of the drawing buffer
  uniform float uPixelRatio;
  uniform int uKind;       // 0 shadow, 1 reflection
  uniform float uFloorY;
  uniform float uMirrorY;  // the line the reflection is mirrored about (her foot, on a plinth)
  uniform vec3 uAnchor;    // x, y, r in CSS px
  uniform float uReachRight; // how far right of her the mirror fades out, in her radii
  uniform float uStrength;
  uniform float uLift;     // 0 on the floor .. 1 well above it
  uniform float uContact;
  uniform vec4 uClip;      // x, y, rx, ry; rx <= 0 for none
  uniform vec3 uShadowInk;
  uniform vec3 uTint;
  uniform vec2 uCastTip;   // where the shadow of her top lands, CSS px
  uniform float uShade;
  uniform float uReach;
  uniform vec3 uRipples[${RIPPLES}]; // x (CSS px), age (s), strength
  uniform float uLife;
  uniform int uEndless;    // 1: the homes' endless floor
  uniform float uHorizon;
  uniform float uVanishX;
  varying vec2 vUv;
${packetChunk}
${waterChunk}
${floorWaterChunk(RIPPLES)}
  vec4 tap(vec2 uv) { return texture2D(uMap, clamp(uv, uTexel * 0.5, 1.0 - uTexel * 0.5)); }

  /* The pass holds what the screen shows: tone mapped already, in sRGB,
     premultiplied. It is taken back to the light she was lit with, so the
     reflection is darkened, tinted and faded before it is tone mapped, as
     it always was: faded after, the obsidian floor came out a little
     lighter (ACES's toe). three.js's ACES undone: its output matrix, its
     curve (a quadratic for each channel), its input matrix, the exposure.
     What it clipped to white stays as bright as the curve allows. */
  uniform mat3 uUnOut;     // the inverse of ACESOutputMat
  uniform mat3 uUnIn;      // the inverse of ACESInputMat
  #if defined(TONE_MAPPING) && UNMAP_ACES == 1
    vec3 unmapped(vec3 shownLinear) {
      vec3 y = clamp(uUnOut * shownLinear, 0.0, 0.999);
      vec3 a = y * 0.983729 - 1.0;
      vec3 b = y * 0.4329510 - 0.0245786;
      vec3 c = y * 0.238081 + 0.000090537;
      vec3 v = (-b - sqrt(b * b - 4.0 * a * c)) / (2.0 * a);
      return max(uUnIn * v, 0.0) / (toneMappingExposure / 0.6);
    }
  #else
    vec3 unmapped(vec3 shownLinear) { return shownLinear; }
  #endif
  vec4 shown(vec4 seen) {
    if (seen.a <= 0.0) return vec4(0.0);
    vec3 linear = sRGBTransferEOTF(vec4(seen.rgb / seen.a, 1.0)).rgb;
    return vec4(unmapped(linear) * seen.a, seen.a);
  }

  /* A soft 3x3 Gaussian whose reach grows with distance from her. */
  vec4 soft(vec2 uv, float reach) {
    vec2 d = uTexel * reach;
    vec4 sum = tap(uv) * 0.25;
    sum += (tap(uv + vec2(d.x, 0.0)) + tap(uv - vec2(d.x, 0.0)) + tap(uv + vec2(0.0, d.y)) + tap(uv - vec2(0.0, d.y))) * 0.125;
    sum += (tap(uv + d) + tap(uv - d) + tap(uv + vec2(d.x, -d.y)) + tap(uv + vec2(-d.x, d.y))) * 0.0625;
    return sum;
  }

  /* A finer blur for the reflection: twelve taps on two rings, turned a
     little each pixel, so it melts rather than smearing in a square. */
  vec4 melt(vec2 uv, float reach) {
    vec4 sum = tap(uv) * 0.16;
    float turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
    for (int i = 0; i < 6; i++) {
      float a = turn + float(i) * 1.0471976;
      vec2 d = vec2(cos(a), sin(a)) * uTexel;
      sum += tap(uv + d * reach * 0.5) * 0.08;
      sum += tap(uv + d * reach) * 0.06;
    }
    return sum;
  }

  void main() {
    vec2 px = vec2(gl_FragCoord.x, uCanvasPx.y - gl_FragCoord.y) / uPixelRatio;
    float clipMask = 1.0;
    if (uClip.z > 0.0) {
      vec2 e = (px - uClip.xy) / uClip.zw;
      clipMask = 1.0 - smoothstep(0.93, 1.0, dot(e, e));
    }
    float r = max(uAnchor.z, 1.0);

    if (uKind == 0) {
      /* Her silhouette on the floor: sharpest where it leaves her, softer
         and lighter the further it falls. The pass shares this quad's
         region and orientation, so its texture is read as is. */
      vec2 uv = vUv;
      /* How far along the shadow, from her foot toward its tip. */
      vec2 foot = vec2(uAnchor.x, uFloorY);
      vec2 reach = uCastTip - foot;
      float along = clamp(dot(px - foot, reach) / max(dot(reach, reach), r * r), 0.0, 1.0);
      float silhouette = soft(uv, mix(1.2, 4.5, along)).a * (1.0 - 0.55 * along) * 0.34 * (1.0 - uLift);

      /* Where she meets the floor: tighter and darker as she comes down. */
      vec2 c = (px - vec2(uAnchor.x + 0.06 * r, uFloorY)) / (vec2(1.02, 1.02 * ${TILT.toFixed(2)} * 1.25) * r * (0.82 + 0.5 * uLift));
      float contact = pow(1.0 - smoothstep(0.0, 1.0, length(c)), 1.7) * 0.5 * (1.0 - 0.8 * uLift) * uContact;

      float alpha = (1.0 - (1.0 - silhouette) * (1.0 - contact)) * uStrength * clipMask;
      gl_FragColor = vec4(uShadowInk * alpha, alpha);
    } else {
      float below = px.y - uMirrorY;
      if (below < 0.0) discard;
      float depth = clamp(below / (uReach * r), 0.0, 1.0);
      /* Ripples (Chi, 2026-11-22: 地板漣漪): rings running out across the
         floor from where it was touched, pressed as the floor is, bending
         the reflection and catching a little light as they pass. */
      vec2 bend = vec2(0.0);
      float shine = 0.0;
      if (uClip.z > 0.0) {
        /* On a plinth the water draws its own light (waterShader); here it
           only bends what the floor mirrors. */
        bend = water(px).yz * 6.0;
      } else if (uEndless == 1) {
        /* On the endless floor too (floorShader draws its light): the
           slope of the water on the floor, taken back onto the screen. */
        float rise = max(40.0, uFloorY - uHorizon);
        float z0 = rise / ${TILT.toFixed(2)};
        vec3 at = floorAt(px);
        vec3 w = floorWave(at.xy, z0);
        float along = -at.y * at.y / (z0 * rise);
        bend = vec2(w.y * at.y / z0, (w.y * (px.x - uVanishX) / z0 + w.z) * along) * 6.0;
      } else for (int i = 0; i < ${RIPPLES}; i++) {
        vec3 ripple = uRipples[i];
        if (ripple.z <= 0.0) continue;
        vec2 off = (px - vec2(ripple.x, uFloorY)) / vec2(1.0, ${TILT.toFixed(2)});
        float dist = length(off);
        float front = ripple.y * ${RIPPLE_SPEED.toFixed(1)};
        float ring = exp(-pow((dist - front) / 12.0, 2.0)) * ripple.z * (1.0 - ripple.y / ${RIPPLE_LIFE.toFixed(1)});
        bend += normalize(off + 0.0001) * sin((dist - front) * 0.45) * ring * 3.0;
        shine += ring;
      }
      /* The mirrored pass is upside down relative to this quad. */
      vec2 uv = vec2(vUv.x, 1.0 - vUv.y) + vec2(bend.x, -bend.y) / uRect.zw;
      vec4 seen = shown(melt(uv, mix(0.8, 5.0, depth)));
      /* Faded at the sides too, round, so the reflection never shows the
         square it is drawn in (Chi, 2026-12-01: 高質感). */
      float side = abs(px.x - uAnchor.x) / ((px.x > uAnchor.x ? uReachRight : 1.7) * r);
      float rounded = 1.0 - smoothstep(0.42, 0.98, side + depth * 0.35);
      /* On a plinth the whole of her is mirrored down to its front rim, so it
         thins only a little toward the rim rather than fading out half way. */
      float fall = uClip.z > 0.0 ? (1.0 - 0.4 * depth) * 1.4 : pow(1.0 - depth, 1.6);
      float fade = min(1.0, fall * 0.62) * uStrength * clipMask * rounded;
      /* Obsidian: darker than she is, and a little of the room's ice in it. */
      vec3 colour = mix(seen.rgb * uShade, uTint * seen.a, 0.12);
      float glint = clamp(shine, 0.0, 1.0) * 0.22 * uStrength * clipMask * (1.0 - depth);
      /* Where she meets the floor, a soft contact shade under her reflection,
         so she stands on it rather than hanging over a picture of herself. */
      vec2 c = (px - vec2(uAnchor.x, uFloorY)) / (vec2(0.95, 0.95 * ${TILT.toFixed(2)} * 1.4) * r);
      float contact = pow(1.0 - smoothstep(0.0, 1.0, length(c)), 2.2) * 0.32 * uContact * uStrength * clipMask;
      vec4 mirror = vec4(colour * fade + uTint * glint, seen.a * fade + glint);
      vec4 shade = vec4(uShadowInk * contact, contact);
      gl_FragColor = mirror + shade * (1.0 - mirror.a);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* The water's own light, over the whole face, drawn after her reflection and
   before her, so she stands in front of the rings behind her. */
const waterShader = /* glsl */ `
  uniform vec2 uCanvasPx;
  uniform float uPixelRatio;
  uniform float uFloorY;
  uniform vec4 uClip;
  uniform vec3 uRipples[${RIPPLES}];
  uniform float uLife;
  uniform float uStrength;
  uniform vec3 uCrest;
  uniform vec3 uTrough;
  uniform float uLight;
  uniform float uShadeOf;
${packetChunk}
${waterChunk}
  void main() {
    vec2 px = vec2(gl_FragCoord.x, uCanvasPx.y - gl_FragCoord.y) / uPixelRatio;
    vec2 e = (px - uClip.xy) / uClip.zw;
    float face = 1.0 - smoothstep(0.84, 1.0, dot(e, e));
    if (face <= 0.0) discard;
    vec3 w = water(px);
    /* A crest catches the stand's light; the slope on its near side, which
       faces the reader, glints; the trough behind it is a soft shade. */
    float crest = max(w.x, 0.0);
    float glint = pow(clamp(w.z * 2.2, 0.0, 1.0), 2.0);
    float light = clamp((crest * 0.75 + glint * 0.6) * uLight * uStrength * face, 0.0, 1.0);
    float shade = clamp(max(-w.x, 0.0) * uShadeOf * uStrength * face, 0.0, 0.6);
    gl_FragColor = vec4(uCrest * light + uTrough * shade, shade);
  }
`;

/*
 * The homes' endless floor (floorWater.ts): every ring whole, back to the
 * horizon and off the screen, drawn after her reflection and before her.
 * Far away a ring's waves grow finer than a pixel; there they become one
 * soft line (floorEnvelope) rather than shimmer, and it runs on, thinning,
 * toward the horizon. Where a ring meets the screen's
 * own edge it leaves a line of light there that fades (Chi: 出畫面前留下
 * 餘光), running along the edge as the ring does. Where the canvas ends
 * before the screen does (the Cosmic stage's foot), the water fades out
 * before the cut instead.
 */
const floorShader = /* glsl */ `
  uniform vec2 uCanvasPx;
  uniform float uPixelRatio;
  uniform float uFloorY;
  uniform float uHorizon;
  uniform float uVanishX;
  uniform vec3 uRipples[${RIPPLES}];
  uniform float uLife;
  uniform float uStrength;
  uniform vec3 uCrest;
  uniform vec3 uTrough;
  uniform float uLight;
  uniform float uShadeOf;
  uniform vec4 uView;        // what of the canvas is on screen: x0, y0, x1, y1, CSS px
  uniform vec4 uScreenEdge;  // per side (left, top, right, bottom): 1 if it is the screen's own edge
${packetChunk}
${floorWaterChunk(RIPPLES)}
  /* How bright the screen's edge is at \`edge\` (a point on it) from one ring. */
  float touch(vec2 edge, float away, vec3 ripple, float z0) {
    if (away > 40.0 || edge.y <= uHorizon + 1.0) return 0.0;
    vec3 at = floorAt(edge);
    float d = length(at.xy - vec2(ripple.x - uVanishX, z0));
    float since = ripple.y - d / ${FLOOR_SPEED.toFixed(1)};
    if (since <= 0.0) return 0.0;
    float weight = ripple.z * pow(max(0.0, 1.0 - (d / ${FLOOR_SPEED.toFixed(1)}) / uLife), 1.5) * inversesqrt(1.0 + d / 70.0);
    float near = 1.0 - smoothstep(0.18, 0.45, at.z / 14.0);
    return weight * near * smoothstep(0.0, 0.12, since) * exp(-since / 0.7) * exp(-away / 7.0);
  }

  void main() {
    vec2 px = vec2(gl_FragCoord.x, uCanvasPx.y - gl_FragCoord.y) / uPixelRatio;
    float rise = max(40.0, uFloorY - uHorizon);
    if (px.y <= uFloorY - rise + 0.5) discard;
    float z0 = rise / ${TILT.toFixed(2)};
    vec3 at = floorAt(px);
    vec3 w = floorWave(at.xy, z0);
    /* One wave is about 14 floor px: fade it once a screen px covers a
       good part of one. */
    float fine = 1.0 - smoothstep(0.18, 0.45, at.z / 14.0);
    /* A little brighter as it goes back: the floor mirrors more at a glance. */
    float back = clamp((at.y / z0 - 1.0) * 0.5, 0.0, 1.0);
    float cut = mix(smoothstep(uView.x, uView.x + 36.0, px.x), 1.0, uScreenEdge.x)
      * mix(1.0 - smoothstep(uView.z - 36.0, uView.z, px.x), 1.0, uScreenEdge.z)
      * mix(1.0 - smoothstep(uView.w - 36.0, uView.w, px.y), 1.0, uScreenEdge.w);
    float crest = max(w.x, 0.0);
    float glint = pow(clamp(-w.z * 2.2, 0.0, 1.0), 2.0);
    float light = (crest * 0.75 + glint * 0.6) * uLight * fine * mix(1.0, 1.45, back);
    float shade = clamp(max(-w.x, 0.0) * uShadeOf * fine, 0.0, 0.6);
    /* Too fine to draw as waves: the ring as a line, light on obsidian and
       a darker line on the lacquer, thinning toward the horizon. */
    float line = floorEnvelope(at.xy, z0) * (1.0 - fine);
    light += line * 0.55 * uLight * mix(1.0, 1.45, back);
    shade += line * 0.45 * uShadeOf;
    float glow = 0.0;
    for (int i = 0; i < ${RIPPLES}; i++) {
      vec3 ripple = uRipples[i];
      if (ripple.z <= 0.0) continue;
      if (uScreenEdge.x > 0.5) glow += touch(vec2(uView.x, px.y), px.x - uView.x, ripple, z0);
      if (uScreenEdge.z > 0.5) glow += touch(vec2(uView.z, px.y), uView.z - px.x, ripple, z0);
      if (uScreenEdge.w > 0.5) glow += touch(vec2(px.x, uView.w), uView.w - px.y, ripple, z0);
    }
    light = clamp((light + glow * uLight * 1.3) * uStrength * cut, 0.0, 1.0);
    shade = clamp(shade * uStrength * cut, 0.0, 0.6);
    if (light + shade < 0.002) discard;
    gl_FragColor = vec4(uCrest * light + uTrough * shade, shade);
  }
`;

export type GroundFrame = {
  /** The canvas's layout size, CSS px. */
  width: number;
  height: number;
  /** Where she is drawn this frame. */
  anchor: { x: number; y: number; r: number };
  /** World units per CSS px on her plane. */
  unitsPerPixel: number;
  /**
   * What of the canvas is on screen, CSS px, and which of its sides are the
   * screen's own edges (where a ring leaves its light) rather than the
   * canvas ending first. Without it: all of the canvas, every side an edge.
   */
  view?: { x0: number; y0: number; x1: number; y1: number; screen: [boolean, boolean, boolean, boolean] };
  /**
   * How far to her right, in her radii, her mirror reaches before it has
   * faded away (1.7 on her left, and without this): further when something
   * stands on her floor beside her (the egg, scene.ts setBeside).
   */
  reachRight?: number;
};

/* three.js's ACES matrices (tonemapping_pars_fragment, written there as
   columns), inverted once, for the composite's unmapped(). */
const ACES_UNDO = (() => {
  const columns = (c: number[][]) =>
    new THREE.Matrix3().set(c[0][0], c[1][0], c[2][0], c[0][1], c[1][1], c[2][1], c[0][2], c[1][2], c[2][2]);
  return {
    in: columns([[0.59719, 0.076, 0.0284], [0.35458, 0.90834, 0.13383], [0.04823, 0.01566, 0.83777]]).invert(),
    out: columns([[1.60475, -0.10208, -0.00327], [-0.53108, 1.10813, -0.07276], [-0.07367, -0.00605, 1.07602]]).invert(),
  };
})();

export function createYumiGround(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  model: THREE.Object3D,
) {
  let ground: YumiGround | null = null;

  const target = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType,
    depthBuffer: true,
  });
  target.texture.minFilter = THREE.LinearFilter;
  target.texture.magFilter = THREE.LinearFilter;
  target.texture.generateMipmaps = false;
  /* The pass draws with the screen's own programs (2026-12-18). Into any
     other target three.js leaves out tone mapping and draws in linear
     colour: a second program for every material, linked the first time she
     was reflected in it, and every pass switched each of her materials to it
     and back. A target marked as WebXR's is drawn as the screen is (tone
     mapped, in the texture's colour space; WebGLRenderer setProgram,
     WebGLPrograms getParameters), so it holds what the screen would show,
     sRGB in a half float, and the composite below takes it back to linear.
     Nothing else in three.js reads the mark on a target it did not make
     (its internal format, which half float settles, and the fog's and the
     clear colour's space, which then match the screen's too). */
  target.texture.colorSpace = THREE.SRGBColorSpace;
  (target as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  /** A small one of the same kind, for what is drawn once before it is seen (scene.ts, `drawnFirst`). */
  const corner = target.clone();
  corner.setSize(8, 8);
  (corner as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;

  const passCamera = new THREE.PerspectiveCamera();
  passCamera.matrixWorldAutoUpdate = false;
  passCamera.matrixAutoUpdate = false;
  passCamera.layers.enable(IN_MIRROR);
  const pivot = new THREE.Vector3();
  const orbit = new THREE.Quaternion().setFromAxisAngle(X_AXIS, MIRROR_PITCH);

  const uniforms = {
    uMap: { value: target.texture },
    uTexel: { value: new THREE.Vector2(0.25, 0.25) },
    uRect: { value: new THREE.Vector4() },
    uRectNdc: { value: new THREE.Vector4() },
    uCanvasPx: { value: new THREE.Vector2() },
    uPixelRatio: { value: 1 },
    uKind: { value: 0 },
    uFloorY: { value: 0 },
    uMirrorY: { value: 0 },
    uAnchor: { value: new THREE.Vector3() },
    uReachRight: { value: 1.7 },
    uStrength: { value: 1 },
    uLift: { value: 0 },
    uContact: { value: 1 },
    uClip: { value: new THREE.Vector4(0, 0, 0, 0) },
    uShadowInk: { value: new THREE.Color(0x2e2418) },
    uCastTip: { value: new THREE.Vector2() },
    uShade: { value: 0.82 },
    uReach: { value: REFLECTION_REACH },
    uRipples: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector3()) },
    uLife: { value: RIPPLE_LIFE },
    uTint: { value: new THREE.Color(0xb8e8e5) },
    uEndless: { value: 0 },
    uHorizon: { value: 0 },
    uVanishX: { value: 0 },
    uUnOut: { value: ACES_UNDO.out },
    uUnIn: { value: ACES_UNDO.in },
  };
  /* Drawn first of everything (in the opaque list, so before her), with
     premultiplied blending of its own: a transparent material would be
     sorted after her and painted over her. */
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    defines: { UNMAP_ACES: renderer.toneMapping === THREE.ACESFilmicToneMapping ? 1 : 0 },
    transparent: false,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  quad.renderOrder = -100;
  quad.visible = false;
  scene.add(quad);

  /* The water's light over the plinth's whole face. It shares the ripples,
     the floor and the face with the reflection; only its region is its own.
     It is in the scene from the start, so the scene's first compile
     (ready) builds its program and the first touch never waits on one. */
  const waterUniforms = {
    uRectNdc: { value: new THREE.Vector4() },
    uCanvasPx: uniforms.uCanvasPx,
    uPixelRatio: uniforms.uPixelRatio,
    uFloorY: uniforms.uFloorY,
    uClip: uniforms.uClip,
    uRipples: uniforms.uRipples,
    uLife: uniforms.uLife,
    uStrength: uniforms.uStrength,
    uCrest: { value: new THREE.Color(0xd8fbff) },
    uTrough: { value: new THREE.Color(0x02060a) },
    uLight: { value: 0.5 },
    uShadeOf: { value: 0.3 },
  };
  const waterMaterial = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader,
    fragmentShader: waterShader,
    transparent: false,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const waterQuad = new THREE.Mesh(quad.geometry, waterMaterial);
  waterQuad.frustumCulled = false;
  waterQuad.renderOrder = -99;
  waterQuad.visible = false;
  scene.add(waterQuad);

  /* The homes' endless floor: the rings' light, over only the part of the
     screen the living rings reach (ringBounds). In the scene from the
     start, for the same reason as the plinth's. */
  const floorUniforms = {
    uRectNdc: { value: new THREE.Vector4() },
    uCanvasPx: uniforms.uCanvasPx,
    uPixelRatio: uniforms.uPixelRatio,
    uFloorY: uniforms.uFloorY,
    uHorizon: uniforms.uHorizon,
    uVanishX: uniforms.uVanishX,
    uRipples: uniforms.uRipples,
    uLife: uniforms.uLife,
    uStrength: uniforms.uStrength,
    uCrest: { value: new THREE.Color(0xd8fbff) },
    uTrough: { value: new THREE.Color(0x02060a) },
    uLight: { value: 0.5 },
    uShadeOf: { value: 0.3 },
    uView: { value: new THREE.Vector4() },
    uScreenEdge: { value: new THREE.Vector4(1, 1, 1, 1) },
  };
  const floorMaterial = new THREE.ShaderMaterial({
    uniforms: floorUniforms,
    vertexShader,
    fragmentShader: floorShader,
    transparent: false,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const floorQuad = new THREE.Mesh(quad.geometry, floorMaterial);
  floorQuad.frustumCulled = false;
  floorQuad.renderOrder = -99;
  floorQuad.visible = false;
  scene.add(floorQuad);
  /* The floor as the last frame saw it, for floorLine() between frames. */
  let floorView: FloorView | null = null;
  const floorRipples: FloorRipple[] = [];
  let floorStamp = 0;
  let breathAt = 0;

  const projection = new THREE.Matrix4();
  /* Ripples on the floor: where (CSS px), when (s), how hard. */
  const ripples: { x: number; at: number; strength: number }[] = [];
  /* The reflection's pass is drawn every other frame (it moves a few px a
     second); the frame between composites the last one. Until 2026-12-18
     each pass also switched every one of her materials to its render-target
     program and back, most of what it cost; now it draws with the screen's
     own (the target, above). */
  let passFrame = 0;
  let lastRegion: { x: number; y: number; w: number; h: number } | null = null;
  const hidden: THREE.Object3D[] = [];
  const clearColor = new THREE.Color();
  const bufferSize = new THREE.Vector2();

  /* A glow or a halo throws no shadow: anything added rather than laid on. */
  function hideGlows() {
    model.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (!mesh.visible || !mesh.material) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (materials.every(m => m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.2))) {
        mesh.visible = false;
        hidden.push(mesh);
      }
    });
  }

  /** What is not to be drawn in it yet. */
  function leaveOut(objects: Iterable<THREE.Object3D>) {
    for (const object of objects) if (object.visible) { object.visible = false; hidden.push(object); }
  }

  function restore() {
    for (const object of hidden) object.visible = true;
    hidden.length = 0;
  }

  /** Bucketed, so a region easing in size does not reallocate every frame. */
  function sizeTarget(width: number, height: number) {
    const w = Math.max(8, Math.ceil(width / 32) * 32);
    const h = Math.max(8, Math.ceil(height / 32) * 32);
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    uniforms.uTexel.value.set(1 / w, 1 / h);
  }

  function renderPass(frame: GroundFrame, region: { x: number; y: number; w: number; h: number }, scale: number) {
    const ratio = renderer.getPixelRatio();
    sizeTarget(region.w * ratio * scale, region.h * ratio * scale);

    passCamera.fov = camera.fov;
    passCamera.aspect = camera.aspect;
    passCamera.near = camera.near;
    passCamera.far = camera.far;
    passCamera.setViewOffset(frame.width, frame.height, region.x, region.y, region.w, region.h);
    passCamera.updateProjectionMatrix();

    const previous = renderer.getRenderTarget();
    renderer.getClearColor(clearColor);
    const previousAlpha = renderer.getClearAlpha();
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, passCamera);
    renderer.setRenderTarget(previous);
    renderer.setClearColor(clearColor, previousAlpha);
  }

  function addRipple(x: number, strength = 1) {
    ripples.push({ x, at: performance.now() / 1000, strength: Math.max(0.15, Math.min(1, strength)) });
    while (ripples.length > RIPPLES) ripples.shift();
  }

  function clampRegion(frame: GroundFrame, x0: number, y0: number, x1: number, y1: number) {
    const x = Math.max(0, Math.floor(x0));
    const y = Math.max(0, Math.floor(y0));
    const w = Math.min(frame.width, Math.ceil(x1)) - x;
    const h = Math.min(frame.height, Math.ceil(y1)) - y;
    return w > 2 && h > 2 ? { x, y, w, h } : null;
  }

  return {
    corner,
    set(next: YumiGround | null) {
      ground = next ? { ...next } : null;
      if (!ground) { quad.visible = false; waterQuad.visible = false; floorQuad.visible = false; floorView = null; }
    },

    /** Not this frame (the film, or YU and MI apart); kept for the next. */
    skip() {
      quad.visible = false;
      waterQuad.visible = false;
      floorQuad.visible = false;
    },

    /** A ripple across the floor from this point (CSS px along it). */
    ripple: addRipple,

    /**
     * She has come back down to the endless floor from a flight (Chi,
     * 2026-12-07: 她回到地板時): a ring from where she lands, if she is on
     * it. Nothing on a plinth (its own landing is the beam's).
     */
    landed(anchor: { x: number; y: number; r: number }) {
      const g = ground;
      if (!g?.endless || g.clip || anchor.r < 2) return;
      const lift = (g.floorY - (anchor.y + anchor.r)) / anchor.r - 0.12;
      if (lift < 0.5) addRipple(anchor.x, 0.7);
    },

    /**
     * The endless floor's height and slope at a point of the line she stands
     * on (x in canvas CSS px), for a key that floats on it (Chi, 2026-12-07:
     * 周圍按鍵跟著浮起). Null while no ring is running.
     */
    floorLine(x: number) {
      if (!floorView || !floorRipples.length) return null;
      const now = performance.now() / 1000;
      const alive = floorRipples.map(ripple => ({ ...ripple, age: ripple.age + (now - floorStamp) }));
      return floorLineWave(floorView, alive, x);
    },

    /**
     * Call after she is posed for the frame and before the main render.
     * `shown`: 0..1, fading it out as the reader comes close to a piece.
     * `without`: those on her that are not in it yet (scene.ts, `unmirrored`).
     */
    render(frame: GroundFrame, shown = 1, without: Iterable<THREE.Object3D> = []) {
      quad.visible = false;
      waterQuad.visible = false;
      floorQuad.visible = false;
      floorRipples.length = 0;
      const g = ground;
      if (!g || !frame.width || !frame.height) { floorView = null; return; }
      const strength = (g.strength ?? 1) * shown;
      if (strength <= 0) { floorView = null; return; }
      const { x, y, r } = frame.anchor;
      if (r < 2) return;

      renderer.getDrawingBufferSize(bufferSize);
      uniforms.uCanvasPx.value.copy(bufferSize);
      uniforms.uPixelRatio.value = bufferSize.x / frame.width;
      uniforms.uFloorY.value = g.floorY;
      uniforms.uStrength.value = strength;
      const clip = g.clip;
      if (clip) uniforms.uClip.value.set(clip.x, clip.y, clip.rx, clip.ry);
      else uniforms.uClip.value.set(0, 0, 0, 0);

      /* The rings: started, breathed, aged and handed to the shaders. */
      const now = performance.now() / 1000;
      const onWater = !!clip && !!g.water;
      const endless = !clip && g.kind === "reflection" ? g.endless ?? null : null;
      const life = onWater ? WATER_LIFE : endless ? FLOOR_LIFE : RIPPLE_LIFE;
      uniforms.uLife.value = life;
      if ((onWater || endless) && g.breathing) {
        /* Only while nothing else is running across the water. */
        if (!breathAt || ripples.length) breathAt = now + BREATH_EVERY[0] + Math.random() * (BREATH_EVERY[1] - BREATH_EVERY[0]);
        else if (now >= breathAt) {
          ripples.push({ x, at: now, strength: BREATH_STRENGTH });
          breathAt = 0;
        }
      }
      for (let i = ripples.length - 1; i >= 0; i -= 1) if (now - ripples[i].at > life) ripples.splice(i, 1);
      uniforms.uRipples.value.forEach((slot, i) => {
        const ripple = ripples[i];
        if (ripple) slot.set(ripple.x, now - ripple.at, ripple.strength);
        else slot.set(0, 0, 0);
      });

      /* The homes' endless floor: its rings, wherever they have got to,
         whether or not she is near enough to it to be reflected. */
      uniforms.uEndless.value = endless ? 1 : 0;
      if (endless) {
        const view = frame.view ?? { x0: 0, y0: 0, x1: frame.width, y1: frame.height, screen: [true, true, true, true] as const };
        floorView = { horizon: endless.horizon, floorY: g.floorY, vanishX: (view.x0 + view.x1) / 2 };
        uniforms.uHorizon.value = floorView.horizon;
        uniforms.uVanishX.value = floorView.vanishX;
        floorStamp = now;
        const { rise } = floorDepth(floorView);
        const clipTo = { x0: view.x0, y0: Math.max(view.y0, g.floorY - rise), x1: view.x1, y1: view.y1 };
        let box: { x0: number; y0: number; x1: number; y1: number } | null = null;
        for (const ripple of ripples) {
          const alive = { x: ripple.x, age: now - ripple.at, strength: ripple.strength };
          floorRipples.push(alive);
          const b = ringBounds(floorView, alive, clipTo);
          if (!b) continue;
          box = box
            ? { x0: Math.min(box.x0, b.x0), y0: Math.min(box.y0, b.y0), x1: Math.max(box.x1, b.x1), y1: Math.max(box.y1, b.y1) }
            : b;
        }
        if (box) {
          floorUniforms.uRectNdc.value.set(
            (box.x0 / frame.width) * 2 - 1,
            1 - (box.y1 / frame.height) * 2,
            (box.x1 / frame.width) * 2 - 1,
            1 - (box.y0 / frame.height) * 2,
          );
          floorUniforms.uView.value.set(view.x0, view.y0, view.x1, view.y1);
          const [left, top, right, bottom] = view.screen;
          floorUniforms.uScreenEdge.value.set(left ? 1 : 0, top ? 1 : 0, right ? 1 : 0, bottom ? 1 : 0);
          floorUniforms.uCrest.value.setHex(endless.crest);
          floorUniforms.uTrough.value.setHex(endless.trough);
          floorUniforms.uLight.value = endless.light * shown;
          floorUniforms.uShadeOf.value = endless.shade * shown;
          floorQuad.visible = true;
        }
      } else {
        floorView = null;
      }

      const upp = frame.unitsPerPixel;
      /* On a plinth the whole face is the mirror (Chi, 2026-12-08, after 怎麼
         少了一截 and 應該任何比例都要完整, she chose 整個台面當鏡子). She is
         mirrored about her foot, and the whole of her, head to foot, is
         pressed into the face from its back rim to its front rim: what she
         stands in front of she hides, and none of it is ever cut off, however
         large she is shown (her foot is at the face's middle on a phone, and
         past its front rim zoomed in, so a mirror only in front of her foot
         had no room). Elsewhere, the floor line. */
      const plinth = clip && g.kind === "reflection" ? clip : null;
      const mirrorY = plinth ? y + r : g.floorY;
      const faceTop = plinth ? plinth.y - plinth.ry * 0.92 : g.floorY;
      const faceBottom = plinth ? plinth.y + plinth.ry * 0.97 : g.floorY;
      uniforms.uMirrorY.value = faceTop;
      /* World y of the mirror, on her plane. */
      const floorWorld = -(mirrorY - frame.height / 2) * upp;
      /* How far her shell's foot is above the floor, in her own radii. */
      const lift = THREE.MathUtils.clamp((g.floorY - (y + r)) / r - 0.12, 0, 1.4) / 1.4;
      if (lift >= 1) return;

      let region: { x: number; y: number; w: number; h: number } | null;
      // Already worked out for this frame, when the scene has done it (scene.ts).
      if (scene.matrixWorldAutoUpdate) model.updateMatrixWorld();
      camera.updateMatrixWorld();

      if (g.kind === "shadow") {
        const a = g.lamp?.x ?? LAMP_X;
        const dz = g.lamp?.z ?? LAMP_Z;
        /* Her tallest (a hat, or the eye pulled up) is about three radii
           above the floor: the shadow's tip is that far along the lamp. */
        const tall = 3.1 * r;
        const tipX = x + a * tall;
        const tipY = g.floorY + TILT * dz * tall;
        region = clampRegion(
          frame,
          Math.min(x - 1.45 * r, tipX - 1.1 * r),
          g.floorY - 0.5 * r,
          Math.max(x + 1.45 * r, tipX + 1.1 * r),
          Math.max(g.floorY + 0.55 * r, tipY + 0.5 * r),
        );
        if (!region) return;
        uniforms.uCastTip.value.set(tipX, tipY);
        /*
         * Her silhouette pushed along the lamp onto the floor, then pressed:
         *   X = x + LAMP_X·(y − floor)
         *   Y = floor − TILT·(z + LAMP_Z·(y − floor))
         *   Z = −z            (kept invertible, and her winding kept)
         */
        const t = TILT, f = floorWorld;
        projection.set(
          1, a, 0, -a * f,
          0, -t * dz, -t, f + t * dz * f,
          0, 0, -1, 0,
          0, 0, 0, 1,
        );
        passCamera.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, projection);
        passCamera.matrixWorld.copy(passCamera.matrixWorldInverse).invert();
        hideGlows();
        leaveOut(without);
        renderPass(frame, region, SHADOW_SCALE);
        restore();
        uniforms.uKind.value = 0;
      } else {
        /* On a plinth the pass looks at her from her foot to the top of a
           hat, and that is drawn into the face from rim to rim (above).
           Elsewhere, her mirror image as it falls, fading. */
        const herSpan = plinth ? mirrorY - (y - 1.75 * r) : 0;
        const reach = plinth ? (faceBottom - faceTop) / r : g.reach ?? REFLECTION_REACH;
        const right = Math.max(1.7, frame.reachRight ?? 0);
        uniforms.uReachRight.value = right;
        const fresh = clampRegion(frame, x - 1.7 * r, faceTop, x + right * r, faceTop + reach * r);
        if (!fresh) return;
        passFrame += 1;
        const reuse = lastRegion !== null && passFrame % 2 === 0
          && Math.abs(lastRegion.w - fresh.w) < 2 && Math.abs(lastRegion.h - fresh.h) < 2;
        uniforms.uReach.value = reach;
        uniforms.uKind.value = 1;
        if (reuse && lastRegion) {
          region = lastRegion;
        } else {
          region = fresh;
          lastRegion = fresh;
          /* The camera mirrored in the floor sees her as the floor shows her,
             upside down about the screen's middle row; the region it is asked
             for is the mirror of the one drawn. */
          passCamera.position.set(camera.position.x, 2 * floorWorld - camera.position.y, camera.position.z);
          passCamera.quaternion.copy(camera.quaternion);
          if (clip) {
            // From below: round the point under her on the floor (MIRROR_PITCH).
            model.getWorldPosition(pivot);
            pivot.set(passCamera.position.x, floorWorld, pivot.z);
            passCamera.position.sub(pivot).applyQuaternion(orbit).add(pivot);
            passCamera.quaternion.premultiply(orbit);
          }
          passCamera.scale.set(1, 1, 1);
          passCamera.updateMatrix();
          passCamera.matrixWorld.copy(passCamera.matrix);
          passCamera.matrixWorldInverse.copy(passCamera.matrixWorld).invert();
          // On a plinth: her span above her foot, whichever rows it is drawn into.
          const mirrored = plinth
            ? { x: region.x, y: frame.height - (mirrorY + herSpan), w: region.w, h: herSpan }
            : { x: region.x, y: frame.height - (region.y + region.h), w: region.w, h: region.h };
          leaveOut(without);
          renderPass(frame, mirrored, REFLECTION_SCALE);
          restore();
        }
      }

      uniforms.uRect.value.set(region.x, region.y, region.w, region.h);
      uniforms.uRectNdc.value.set(
        (region.x / frame.width) * 2 - 1,
        1 - ((region.y + region.h) / frame.height) * 2,
        ((region.x + region.w) / frame.width) * 2 - 1,
        1 - (region.y / frame.height) * 2,
      );
      uniforms.uAnchor.value.set(x, y, r);
      uniforms.uLift.value = g.kind === "shadow" ? lift : 0;
      uniforms.uContact.value = g.contact === false ? 0 : 1;
      uniforms.uShadowInk.value.setHex(g.ink ?? 0x1c342e);
      uniforms.uTint.value.setHex(g.tint ?? 0xb8e8e5);
      uniforms.uShade.value = g.shade ?? 0.82;
      quad.visible = true;

      /* The water's light, while a ring is running across it. */
      const face = clip && g.water && g.kind === "reflection" && ripples.length
        ? clampRegion(frame, clip.x - clip.rx - 2, clip.y - clip.ry - 2, clip.x + clip.rx + 2, clip.y + clip.ry + 2)
        : null;
      if (face && g.water) {
        waterUniforms.uRectNdc.value.set(
          (face.x / frame.width) * 2 - 1,
          1 - ((face.y + face.h) / frame.height) * 2,
          ((face.x + face.w) / frame.width) * 2 - 1,
          1 - (face.y / frame.height) * 2,
        );
        waterUniforms.uCrest.value.setHex(g.water.crest);
        waterUniforms.uTrough.value.setHex(g.water.trough);
        waterUniforms.uLight.value = g.water.light;
        waterUniforms.uShadeOf.value = g.water.shade;
        waterQuad.visible = true;
      }
    },

    dispose() {
      scene.remove(quad);
      scene.remove(waterQuad);
      scene.remove(floorQuad);
      quad.geometry.dispose();
      material.dispose();
      waterMaterial.dispose();
      floorMaterial.dispose();
      target.dispose();
      corner.dispose();
    },
  };
}
