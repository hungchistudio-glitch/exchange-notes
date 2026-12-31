/* =========================================================
   Word Yumi's shaders (lib/yumi3d/wordSculpture.ts draws with them)

   Every card is one instance of one small box: a front with its word, a
   back, and four edges that catch the light as she turns (Chi, 2026-11-29:
   材質與光). Where it is and how it turns are worked out here, from its
   home (its instance matrix) and a few numbers per card, so the burst,
   the cyclone, the lock-on, the scan, the links, the status wave, the
   shockwave and the eye that follows you are all a handful of uniforms:
   no per-frame work on the main thread beyond writing them.
   ========================================================= */

import { STEP_ASIDE } from "./stepAside";

const EASING = /* glsl */ `
  const float PI = 3.141592653589793;
  float easeOut(float t) { return 1.0 - pow(1.0 - t, 3.0); }
  float easeOutExpo(float t) { return t >= 1.0 ? 1.0 : 1.0 - pow(2.0, -10.0 * t); }
  float easeBack(float t) { float c = 1.7; return 1.0 + (c + 1.0) * pow(t - 1.0, 3.0) + c * pow(t - 1.0, 2.0); }
  vec3 turnAbout(vec3 v, vec3 axis, float a) {
    float c = cos(a);
    float s = sin(a);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
  }
  /* The funnel leans toward the viewer, so its turning is seen, not edge-on. */
  vec3 lean(vec3 v) {
    float c = cos(0.52);
    float s = sin(0.52);
    return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
  }
`;

export const CARD_VERTEX = /* glsl */ `
  /* Packed four to an attribute: a GPU may have no more than 16, and the
     instance matrix alone takes four. */
  attribute vec4 aUv;     // its word's corner in the atlas, when it was drawn there (-1: it is not), a place no word has (1)
  attribute vec4 aOrbit;
  attribute vec4 aState;  // status, status before a review, kept by the filter, linked to the chosen
  attribute vec4 aTimes;  // turned over at, pulsed at, joined at (or -1), waiting for the server
  attribute vec4 aMeta;   // index, distance from the eye, when it leaves the cyclone, part (0 U, 1 I, 2 O)
  attribute vec4 aExtra;  // when it was saved (0 to 1), due today, drawn round by the lasso, how well it is remembered (0 to 1)
  attribute vec4 aFrom;   // where it stood before she was laid anew, and when that was (or -1)
  uniform float uTime;
  uniform float uArrive;
  uniform float uCyclone;
  uniform float uCycloneTime;
  uniform float uBurst;
  uniform vec3 uCore;
  uniform float uCosmic;
  uniform float uSelected;
  uniform float uSelectAt;
  uniform vec3 uSelPos;
  uniform float uPart;
  /* The one let go last: which, where, and how far it still is from being back in its place. */
  uniform float uWas;
  uniform vec3 uWasPos;
  uniform float uWasPart;
  uniform float uNear;
  uniform float uFilter;
  uniform float uScanY;
  uniform float uBreath;
  uniform float uLinkOn;
  uniform float uShockAt;
  uniform float uThick;
  uniform vec3 uEyeCentre;
  uniform mat3 uEyeTurn;
  uniform float uGrowth;
  /* CSS pixels to one of her units, a unit away: how large a card is on the screen. */
  uniform float uPixels;
  /* The reader's voice while the search listens (0–1): rings out from her eye. */
  uniform float uVoice;
  varying float vDue;
  varying float vLasso;
  varying vec2 vUv;
  varying vec2 vCorner;
  varying float vText;
  varying float vBlank;
  varying float vLight;
  varying float vStatus;
  varying float vMatch;
  varying float vSelect;
  varying float vPending;
  varying vec2 vAspect;
  varying float vScan;
  varying float vGlow;
  varying float vLink;
  varying float vFace;
  varying float vBlur;
  varying vec3 vNormal;
  varying vec3 vView;
  ${EASING}
  ${STEP_ASIDE}

  void main() {
    vUv = uv;
    vCorner = aUv.xy;
    vMatch = aState.z;
    vPending = aTimes.w;
    vLink = aState.w * uLinkOn;
    vLight = aExtra.w;
    float empty = aUv.w;
    vec3 sideFull = vec3(instanceMatrix[0].xyz);
    vec3 upFull = vec3(instanceMatrix[1].xyz);
    float w = length(sideFull);
    float h = length(upFull);
    vAspect = vec2(w, h);
    vec3 side = sideFull / w;
    vec3 up = upFull / h;
    vec3 nrm = normalize(cross(side, up));
    vec3 home = vec3(instanceMatrix[3].xyz);

    /* Her eye looks at you: its cards turn about the eye's centre. */
    if (aMeta.w > 1.5) {
      home = uEyeCentre + uEyeTurn * (home - uEyeCentre);
      side = uEyeTurn * side;
      up = uEyeTurn * up;
      nrm = uEyeTurn * nrm;
    }

    vec3 pos = home;
    float grow = 1.0;
    float flight = 0.0;

    /* The arrival (Chi, 2026-11-29: 旋風聚合, 進場更震撼): out of a core
       of light in a burst, onto a funnel round her that tightens and
       quickens; each card leaves the wind at its own moment (the outside
       of her first, the eye last) and lands with one overshoot. Paper
       tumbles; Cosmic's cards ride the flow flat, like data. The places no
       word has yet are not in the wind: they come up where they stand, from
       her eye outward, and the words land among them. */
    if (uCyclone < 1.0) {
      if (empty > 0.5) {
        grow = smoothstep(0.24 + aMeta.y * 0.22, 0.5 + aMeta.y * 0.22, uCyclone);
      } else {
        float e = clamp((uCyclone - aMeta.z) / 0.2, 0.0, 1.0);
        float tighten = smoothstep(0.0, max(aMeta.z, 0.05), uCyclone);
        float height = aOrbit.z * mix(2.5, 1.5, tighten);
        float radius = mix(3.0 + aOrbit.y * 1.1, 1.7 + aOrbit.y * 0.4, tighten) * (1.0 + 0.3 * height);
        float angle = aOrbit.x + height * 1.1 + uCycloneTime * (1.4 + 3.0 * tighten);
        vec3 orbit = lean(vec3(cos(angle) * radius, height + sin(uCycloneTime * 2.3 + aOrbit.x * 3.0) * 0.08, sin(angle) * radius * 0.62));
        vec3 along = lean(normalize(vec3(-sin(angle), 0.0, cos(angle) * 0.62)));
        vec3 outward = lean(normalize(vec3(cos(angle), 0.0, sin(angle) * 0.62)));
        vec3 flying = turnAbout(outward, along, uCycloneTime * aOrbit.w * mix(1.0, 0.18, uCosmic));
        float land = smoothstep(0.0, 1.0, e);
        pos = mix(orbit, home, easeBack(e));
        side = normalize(mix(along, side, land));
        nrm = normalize(mix(flying, nrm, land));
        up = normalize(cross(nrm, side));
        side = normalize(cross(up, nrm));
        flight = 1.0 - e;
        // The burst: thrown out of the core onto the wind.
        float b = clamp((uBurst - 0.62 - aOrbit.y * 0.1) / 0.28, 0.0, 1.0);
        pos = mix(uCore, pos, easeOutExpo(b));
        grow = smoothstep(0.0, 0.35, b);
      }
    }

    /* She was laid anew (a word joined, a collection was made): from where it stood to its new place, over the others. */
    float going = 0.0;
    if (aFrom.w >= 0.0) {
      float g = clamp((uTime - aFrom.w) / 0.9, 0.0, 1.0);
      float smoothG = g * g * (3.0 - 2.0 * g);
      pos = mix(aFrom.xyz, pos, smoothG);
      going = sin(PI * smoothG);
    }

    /* A status the review changed: one whole turn, the new colour from its first edge. */
    float turned = 0.0;
    vStatus = aState.x;
    if (aTimes.x >= 0.0) {
      float f = clamp((uTime - aTimes.x) / 0.5, 0.0, 1.0);
      turned = 2.0 * PI * (1.0 - pow(1.0 - f, 2.0));
      vStatus = (f <= 0.0 || turned < PI * 0.5) ? aState.y : aState.x;
    }
    float pulse = aTimes.y < 0.0 ? 0.0 : exp(-pow((uTime - aTimes.y) / 0.22, 2.0));
    /* The shockwave as she forms, from her eye outward. */
    float shock = uShockAt < 0.0 ? 0.0 : exp(-pow((uTime - uShockAt - aMeta.y * 0.32) / 0.1, 2.0));

    /* Her listening (Chi, 2026-11-29: 字卡隨聲波動): rings travel out from
       her eye as the reader speaks, each card lifted and lit as one passes. */
    float voiceRing = uVoice <= 0.0 ? 0.0 : pow(0.5 + 0.5 * sin(uTime * 9.0 - aMeta.y * 16.0), 3.0);
    float arrive = easeOut(clamp((uArrive - aMeta.y * 0.4) / 0.6, 0.0, 1.0));
    float born = aTimes.z < 0.0 ? 1.0 : clamp((uTime - aTimes.z) / 0.7, 0.0, 1.0);
    float chosen = abs(aMeta.x - uSelected) < 0.5 ? clamp((uTime - uSelectAt) / 0.25, 0.0, 1.0) : 0.0;
    // Let go, it comes down as the next one rises.
    float leaving = abs(aMeta.x - uWas) < 0.5 ? uWasPart : 0.0;
    vSelect = max(chosen, leaving);

    /* A place lights as its word is saved; in the growth timeline, as the time passes the day it was. */
    float there = uGrowth >= 1.0 ? 1.0 : smoothstep(aExtra.x - 0.012, aExtra.x, uGrowth);
    float lately = uGrowth >= 1.0 ? 0.0 : there * (1.0 - smoothstep(aExtra.x, aExtra.x + 0.05, uGrowth));
    vBlank = max(empty, 1.0 - min(there, smoothstep(0.0, 0.35, born)));
    vDue = aExtra.y * (1.0 - vBlank);
    vLasso = aExtra.z;

    /* The lock-on: the chosen card rises, the words round it step aside
       along her surface (stepAside.ts), and the rest fall out of focus with
       distance from it. How near is near goes by the size of a card (uNear).
       The places no word has stay where they are, a little lower: pushed
       along with the words, one of them stood over the next word's first
       letters. Round the one let go, all of it goes back the same way. */
    float toIt = length(home - uSelPos) / uNear;
    float toWas = length(home - uWasPos) / uNear;
    vec3 aside = stepAside(home, nrm, uSelPos, uNear) * uPart + stepAside(home, nrm, uWasPos, uNear) * uWasPart;
    float near = toIt < 0.0001 || toWas < 0.0001 ? 0.0
      : (1.0 - smoothstep(0.0, 0.62, toIt)) * uPart + (1.0 - smoothstep(0.0, 0.62, toWas)) * uWasPart;
    pos += aside * (1.0 - empty);
    vBlur = smoothstep(0.45, 2.0, toIt) * uPart + smoothstep(0.45, 2.0, toWas) * uWasPart;

    /* The scan: a band of light passing down her, each card lifted as it passes. */
    float band = 1.0 - smoothstep(0.0, 0.18, abs(home.y - uScanY));
    vScan = band * (1.0 - 0.6 * empty);

    float lift = (1.0 - arrive) * 0.32
      + (born < 1.0 ? (1.0 - easeBack(born)) * 0.3 : 0.0)
      + going * 0.35
      + max(easeOut(chosen), leaving) * 0.16 * uNear
      + aState.z * uFilter * 0.08 * uNear * (1.0 - empty)
      + aExtra.z * 0.07 * uNear
      + near * 0.04 * uNear * (1.0 - empty)
      - length(aside) * 0.5 * empty
      + band * 0.03
      + pulse * 0.06
      + lately * 0.05
      + shock * 0.1
      + sin(turned * 0.5) * 0.12
      + sin(uTime * 1.7 + aMeta.y * 9.0 + aMeta.x * 0.37) * 0.014 * uBreath * uNear
      + uVoice * (0.01 + 0.05 * voiceRing);
    pos += nrm * lift;
    if (turned > 0.0) {
      up = turnAbout(up, side, turned);
      nrm = turnAbout(nrm, side, turned);
    }

    float stretch = 1.0 + uCosmic * flight * 0.8;
    vec3 local = pos + side * position.x * w * grow * stretch + up * position.y * h * grow + nrm * position.z * uThick * uNear * grow;
    vFace = normal.z;
    vec4 world = modelMatrix * vec4(local, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normalize(side * normal.x + up * normal.y + nrm * normal.z));
    vView = normalize(cameraPosition - world.xyz);
    vGlow = max(max(max(max(flight * (0.35 + 0.65 * uCosmic), pulse), shock), uVoice * voiceRing * 0.5), max(lately, born < 1.0 ? 1.0 - born : 0.0));
    vec4 seen = viewMatrix * world;
    /* Its word: once it is drawn, and while the card is large enough to read it on. */
    float across = w * uPixels / max(0.1, -seen.z);
    vText = aUv.z < 0.0 ? 0.0 : clamp((uTime - aUv.z) / 0.28, 0.0, 1.0) * smoothstep(9.0, 15.0, across) * (1.0 - vBlank);
    gl_Position = projectionMatrix * seen;
  }
`;

export const CARD_FRAGMENT = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec2 uCell;
  uniform float uCellRatio;
  uniform vec3 uPaper[3];
  uniform vec3 uFaint[3];
  uniform vec3 uInk[3];
  uniform vec3 uInkOnLight[3];
  uniform vec3 uEdge[3];
  uniform vec3 uBlank;
  uniform vec3 uBlankEdge;
  uniform vec3 uGround;
  uniform vec3 uFrame;
  uniform vec3 uGlow;
  uniform vec3 uLightDir;
  uniform vec3 uLightColor;
  uniform vec2 uGloss;
  uniform float uCosmic;
  uniform float uTime;
  uniform float uBreath;
  uniform vec3 uDue;
  varying float vDue;
  varying float vLasso;
  varying vec2 vUv;
  varying vec2 vCorner;
  varying float vText;
  varying float vBlank;
  varying float vLight;
  varying float vStatus;
  varying float vMatch;
  varying float vSelect;
  varying float vPending;
  varying vec2 vAspect;
  varying float vScan;
  varying float vGlow;
  varying float vLink;
  varying float vFace;
  varying float vBlur;
  varying vec3 vNormal;
  varying vec3 vView;

  float box(vec2 p, vec2 extent, float r) {
    vec2 q = abs(p) - extent + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    int s = int(vStatus + 0.5);
    /* The colour says how far a word has come, its light how well it is
       remembered now (Chi, 2026-12-31: 亮度就是記憶). Chosen, it is read by the light of being chosen. */
    float light = max(vLight, vSelect * 0.7);
    vec3 full = s == 2 ? uPaper[2] : s == 1 ? uPaper[1] : uPaper[0];
    vec3 faint = s == 2 ? uFaint[2] : s == 1 ? uFaint[1] : uFaint[0];
    vec3 ink = s == 2 ? uInk[2] : s == 1 ? uInk[1] : uInk[0];
    vec3 rim = s == 2 ? uEdge[2] : s == 1 ? uEdge[1] : uEdge[0];
    vec3 paper = mix(faint, full, light);
    // Dark words on a light card, light ones on a dark one, wherever its light stands.
    vec3 dark = s == 2 ? uInkOnLight[2] : s == 1 ? uInkOnLight[1] : uInkOnLight[0];
    ink = dot(paper, vec3(0.2126, 0.7152, 0.0722)) > 0.17 ? dark : ink;
    vec3 n = normalize(vNormal);
    vec3 l = normalize(uLightDir);
    vec3 v = normalize(vView);
    float lit = max(dot(n, l), 0.0);
    float gloss = pow(max(dot(n, normalize(l + v)), 0.0), uGloss.y) * uGloss.x * (0.35 + 0.65 * light) * (1.0 - 0.55 * vBlank);
    float edgeLine = 0.0;
    vec3 color;
    vec3 blank;
    if (vFace > 0.5) {
      // Its face: round corners, its word, a hairline edge (dashed while it waits for the server).
      vec2 size = vAspect / max(vAspect.x, vAspect.y);
      vec2 p = (vUv - 0.5) * size;
      float d = box(p, size * 0.5, 0.12 * size.y);
      if (d > 0.0) discard;
      float pixel = max(fwidth(p.x), fwidth(p.y));
      /* The word as it was drawn, never stretched to the card: room beside it, or above and below. */
      float wide = (vAspect.x / vAspect.y) / uCellRatio;
      vec2 at = (vUv - 0.5) * vec2(max(wide, 1.0), max(1.0 / wide, 1.0)) + 0.5;
      vec2 inside = step(vec2(0.0), at) * step(at, vec2(1.0));
      at = clamp(at, 0.02, 0.98);
      // Out of focus, the word blurs (a softer level of the atlas) and fades into its paper.
      // A little sharper than the mipmaps alone would choose; softer out of focus.
      float text = texture2D(uAtlas, vCorner + vec2(at.x, 1.0 - at.y) * uCell, vBlur * 3.0 - 0.6).r * (1.0 - vBlur * 0.5);
      text = smoothstep(0.08, 0.72, text) * vText * inside.x * inside.y;
      color = mix(paper, ink, text);
      edgeLine = smoothstep(-max(0.05 * size.y, pixel), 0.0, d);
      float dash = vPending > 0.5 ? step(0.5, fract((vUv.x + vUv.y) * 7.0)) : 1.0;
      color = mix(color, rim, edgeLine * (0.22 + 0.5 * light) * dash);
      color *= 0.66 + 0.34 * lit;
      // In the dark a white card needs little shine, and none of it on its word: it burnt to a blank (2026-12-28).
      color += uLightColor * gloss * (s == 2 ? mix(1.5, 0.3, uCosmic) : mix(0.8, 0.5, uCosmic)) * (1.0 - 0.7 * text * uCosmic);
      float frame = smoothstep(-max(0.11 * size.y, 1.6 * pixel), -max(0.07 * size.y, 0.8 * pixel), d);
      // Due today: a frame in the due colour. Chosen, linked or drawn round: the mode's light.
      color = mix(color, uDue * (1.0 + 0.34 * uBreath * sin(uTime * 2.4)), frame * vDue * (1.0 - vSelect));
      color = mix(color, uFrame, frame * max(max(vSelect, vLink * 0.6), vLasso));
      blank = mix(uBlank, uBlankEdge, edgeLine * 0.8) * (0.72 + 0.28 * lit);
    } else if (vFace < -0.5) {
      color = paper * (0.55 + 0.25 * lit);
      blank = uBlank * 0.6;
    } else {
      // Its edges: they catch the light as she turns (gilt or ice), the more the better it is remembered.
      color = rim * (0.7 + 0.5 * lit) * (0.12 + 0.88 * light) + uLightColor * gloss * 1.4;
      color = mix(color, uDue, vDue * 0.6 * (1.0 - vSelect));
      color = mix(color, uFrame, max(max(vSelect, vLink * 0.5), vLasso) * 0.85);
      blank = uBlankEdge * (0.4 + 0.5 * lit);
      edgeLine = 1.0;
    }
    // The best remembered glow of themselves.
    color += rim * pow(light, 5.0) * (0.05 + 0.22 * edgeLine) * uCosmic;
    // A place no word has yet: there, and no more than that.
    blank += uLightColor * gloss * 0.2;
    blank = mix(blank, uFrame, vLasso * 0.4);
    color = mix(color, blank, vBlank);
    // Left out by the filter: sunk toward the ground, in its place.
    color = mix(uGround, color, mix(0.26, 1.0, max(vMatch, vBlank * 0.6)));
    // Waiting for the server: paler, never as settled as a saved word.
    color = mix(color, uGround, vPending * 0.35);
    // Out of focus: softened, a little toward the ground.
    color = mix(color, mix(paper, uGround, 0.6), vBlur * 0.4 * (1.0 - vBlank));
    // The scan's light, and the light of a card in flight, just lit, pulsed by a review, or struck by the shockwave.
    color += uGlow * vScan * (0.12 + 0.2 * uCosmic) * (0.6 + 0.4 * edgeLine);
    color += uGlow * vGlow * (0.12 + 0.2 * uCosmic);
    gl_FragColor = vec4(color, 1.0);
  }
`;

/* The arrival's own air: specks gathered into the core, thrown out with
   the cards, then riding the cyclone. Paper (Standard) or data (Cosmic). */
export const SPECK_VERTEX = /* glsl */ `
  attribute vec4 aOrbit;
  attribute float aSize;
  uniform float uCyclone;
  uniform float uCycloneTime;
  uniform float uBurst;
  uniform vec3 uCore;
  uniform float uPixel;
  varying float vAlpha;
  ${EASING}

  void main() {
    float tighten = smoothstep(0.0, 0.8, uCyclone);
    float height = aOrbit.z * mix(2.6, 1.7, tighten);
    float radius = mix(3.2 + aOrbit.y * 1.3, 1.4 + aOrbit.y * 0.9, tighten) * (1.0 + 0.3 * height);
    float angle = aOrbit.x + height * 1.1 + uCycloneTime * (1.6 + 3.4 * tighten) * (0.8 + aOrbit.w * 0.4);
    vec3 p = lean(vec3(cos(angle) * radius, height + sin(uCycloneTime * 3.1 + aOrbit.x * 5.0) * 0.1, sin(angle) * radius * 0.62));
    float alpha = (1.0 - smoothstep(0.62, 0.95, uCyclone)) * (0.35 + 0.65 * aOrbit.w);
    if (uBurst < 1.0) {
      // Gathering: drawn in on a spiral toward the core, faster the closer.
      float g = smoothstep(0.0, 0.62, uBurst);
      float r = mix(3.6 + aOrbit.y * 1.6, 0.08 + aOrbit.y * 0.18, g * g);
      float a = aOrbit.x + uBurst * (5.0 + 9.0 * g);
      vec3 gather = uCore + lean(vec3(cos(a) * r, (aOrbit.z * 1.4) * (1.0 - g), sin(a) * r * 0.62));
      float b = clamp((uBurst - 0.62) / 0.3, 0.0, 1.0);
      p = mix(gather, p, easeOutExpo(b));
      alpha *= smoothstep(0.0, 0.2, uBurst);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = aSize * uPixel * (8.0 / -mv.z);
    vAlpha = alpha;
    gl_Position = projectionMatrix * mv;
  }
`;

export const SPECK_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uCosmic;
  varying float vAlpha;

  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float a = uCosmic > 0.5 ? smoothstep(0.5, 0.0, length(q)) : step(max(abs(q.x), abs(q.y)), 0.36);
    if (a * vAlpha <= 0.01) discard;
    gl_FragColor = vec4(uColor, a * vAlpha);
  }
`;

/* The core of light the arrival bursts out of: a billboard at her eye. */
export const CORE_VERTEX = /* glsl */ `
  uniform float uSize;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xy += position.xy * uSize;
    gl_Position = projectionMatrix * mv;
  }
`;

export const CORE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 q = (vUv - 0.5) * 2.0;
    float r = length(q);
    float halo = pow(max(1.0 - r, 0.0), 2.2);
    float heart = exp(-r * r * 26.0);
    // Rays turning slowly, so it is alive and not a dot.
    float rays = pow(max(cos(atan(q.y, q.x) * 6.0 + uTime * 2.4), 0.0), 8.0) * max(1.0 - r, 0.0) * 0.5;
    float alpha = (halo * 0.7 + heart + rays) * uOpacity;
    if (alpha <= 0.003) discard;
    gl_FragColor = vec4(uColor * (1.0 + heart * 1.6), min(1.0, alpha));
  }
`;

/* The chosen word's lines to the rest of its group, growing out from it. */
export const LINK_VERTEX = /* glsl */ `
  attribute float aT;
  attribute float aDelay;
  varying float vT;
  varying float vDelay;

  void main() {
    vT = aT;
    vDelay = aDelay;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const LINK_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uLinkAt;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vT;
  varying float vDelay;

  void main() {
    float t = uTime - uLinkAt - vDelay;
    float grown = clamp(t / 0.32, 0.0, 1.0);
    if (vT > grown) discard;
    // A pulse runs out along each line for a few seconds, then the lines rest.
    float running = 1.0 - smoothstep(2.6, 3.4, t);
    float pulse = exp(-pow((vT - fract(t * 0.7)) * 9.0, 2.0)) * running;
    float alpha = uOpacity * (0.3 + 0.7 * pulse) * (0.55 + 0.45 * (1.0 - vT));
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/* A flat sheet: the scan's plane, the waves' rings, the light under her. */
export const SHEET_VERTEX = /* glsl */ `
  varying vec2 vP;

  void main() {
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SCAN_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uCosmic;
  uniform vec2 uExtent;
  varying vec2 vP;

  void main() {
    float edge = 1.0 - smoothstep(0.5, 1.0, length(vP / uExtent));
    float grid = uCosmic * (step(0.93, fract(vP.x * 4.0)) + step(0.93, fract(vP.y * 4.0))) * 0.7;
    float alpha = uOpacity * edge * (0.3 + grid);
    if (alpha <= 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export const RING_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uRadius;
  uniform float uWidth;
  uniform vec2 uCentre;
  varying vec2 vP;

  void main() {
    float r = length(vP - uCentre);
    float ring = exp(-pow((r - uRadius) / uWidth, 2.0)) + 0.25 * exp(-pow((r - uRadius + uWidth * 2.8) / (uWidth * 1.6), 2.0));
    float alpha = uOpacity * ring;
    if (alpha <= 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/* Under her: a soft shadow on paper (Standard), a pool of cold light (Cosmic). */
export const FLOOR_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uCosmic;
  varying vec2 vP;

  void main() {
    float r = length(vP / vec2(2.3, 0.9));
    float pool = pow(max(1.0 - r, 0.0), 1.6);
    float rings = uCosmic * step(0.9, fract(r * 7.0)) * max(1.0 - r, 0.0) * 0.6;
    float alpha = uOpacity * (pool + rings);
    if (alpha <= 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/* The stage's own backdrop, drawn first: the canvas is opaque so its light can bloom. */
export const BACKDROP_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy * 2.0, 0.9999, 1.0);
  }
`;

export const BACKDROP_FRAGMENT = /* glsl */ `
  uniform vec3 uInner;
  uniform vec3 uOuter;
  uniform float uAspect;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - vec2(0.5, 0.58)) * vec2(uAspect, 1.0);
    gl_FragColor = vec4(mix(uInner, uOuter, smoothstep(0.0, 0.85, length(p))), 1.0);
  }
`;

/* =========================================================
   The last pass: the picture as a screen reads it (2026-12-31)

   Everything above is worked out in amounts of light, and a screen reads
   sRGB. The picture went out as it was until 2026-12-31, so what was picked
   as navy (#142230) showed as almost black, and so did everything as dark
   as it. The dark is smooth, so it is given a grain finer than one of the
   screen's steps, or it would show in bands.
   ========================================================= */
export const SCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SCREEN_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  varying vec2 vUv;

  void main() {
    vec3 light = max(texture2D(tDiffuse, vUv).rgb, 0.0);
    vec3 shown = mix(light * 12.92, pow(light, vec3(0.41666)) * 1.055 - 0.055, step(0.0031308, light));
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
    gl_FragColor = vec4(shown + grain / 255.0, 1.0);
  }
`;
