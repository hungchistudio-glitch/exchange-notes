/* =========================================================
   Word Yumi's shaders (lib/yumi3d/wordSculpture.ts draws with them)

   Every card is one instance of one quad. Where it is and how it turns
   are worked out here, from its home (its instance matrix) and a few
   numbers per card, so the cyclone, the lock-on, the scan, the links and
   the status wave are all a handful of uniforms: no per-frame work on the
   main thread beyond writing them.
   ========================================================= */

export const CARD_VERTEX = /* glsl */ `
  /* Packed four to an attribute: a GPU may have no more than 16, and the
     instance matrix alone takes four. */
  attribute vec4 aUv;
  attribute vec4 aOrbit;
  attribute vec4 aState;  // status, status before a review, kept by the filter, linked to the chosen
  attribute vec4 aTimes;  // turned over at, pulsed at, joined at (or -1), waiting for the server
  attribute vec4 aMeta;   // index, distance from the eye, when it leaves the cyclone
  uniform float uTime;
  uniform float uArrive;
  uniform float uCyclone;
  uniform float uCycloneTime;
  uniform float uCosmic;
  uniform float uSelected;
  uniform float uSelectAt;
  uniform vec3 uSelPos;
  uniform float uPart;
  uniform float uFilter;
  uniform float uScanY;
  uniform float uBreath;
  uniform float uLinkOn;
  varying vec2 vUv;
  varying vec4 vAtlas;
  varying float vStatus;
  varying float vMatch;
  varying float vSelect;
  varying float vFacing;
  varying float vPending;
  varying vec2 vAspect;
  varying float vScan;
  varying float vGlow;
  varying float vLink;

  const float PI = 3.141592653589793;
  float easeOut(float t) { return 1.0 - pow(1.0 - t, 3.0); }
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

  void main() {
    vUv = uv;
    vAtlas = aUv;
    vMatch = aState.z;
    vPending = aTimes.w;
    vLink = aState.w * uLinkOn;
    vec3 sideFull = vec3(instanceMatrix[0].xyz);
    vec3 upFull = vec3(instanceMatrix[1].xyz);
    float w = length(sideFull);
    float h = length(upFull);
    vAspect = vec2(w, h);
    vec3 side = sideFull / w;
    vec3 up = upFull / h;
    vec3 normal = normalize(cross(side, up));
    vec3 home = vec3(instanceMatrix[3].xyz);
    vec3 pos = home;
    float grow = 1.0;
    float flight = 0.0;

    /* The cyclone (Chi, 2026-11-29: 旋風聚合). Every card rides a funnel
       round her, tightening and quickening; it leaves the wind at its own
       moment (aMeta.z: the outside of her first, the eye last), and
       lands on its place with one overshoot. Paper tumbles; Cosmic's cards
       ride the flow flat, like data. */
    if (uCyclone < 1.0) {
      float e = clamp((uCyclone - aMeta.z) / 0.2, 0.0, 1.0);
      float tighten = smoothstep(0.0, max(aMeta.z, 0.05), uCyclone);
      float height = aOrbit.z * mix(2.5, 1.5, tighten);
      // A funnel: wider at the top; and a twist, so it reads as a spiral and not a ring.
      float radius = mix(3.0 + aOrbit.y * 1.1, 1.7 + aOrbit.y * 0.4, tighten) * (1.0 + 0.3 * height);
      float angle = aOrbit.x + height * 1.1 + uCycloneTime * (1.4 + 3.0 * tighten);
      vec3 orbit = lean(vec3(cos(angle) * radius, height + sin(uCycloneTime * 2.3 + aOrbit.x * 3.0) * 0.08, sin(angle) * radius * 0.62));
      vec3 along = lean(normalize(vec3(-sin(angle), 0.0, cos(angle) * 0.62)));
      vec3 outward = lean(normalize(vec3(cos(angle), 0.0, sin(angle) * 0.62)));
      vec3 flying = turnAbout(outward, along, uCycloneTime * aOrbit.w * mix(1.0, 0.18, uCosmic));
      float land = smoothstep(0.0, 1.0, e);
      pos = mix(orbit, home, easeBack(e));
      side = normalize(mix(along, side, land));
      normal = normalize(mix(flying, normal, land));
      up = normalize(cross(normal, side));
      side = normalize(cross(up, normal));
      grow = smoothstep(0.0, 0.07, uCyclone - aOrbit.y * 0.04);
      flight = 1.0 - e;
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

    float arrive = easeOut(clamp((uArrive - aMeta.y * 0.4) / 0.6, 0.0, 1.0));
    float born = aTimes.z < 0.0 ? 1.0 : clamp((uTime - aTimes.z) / 0.45, 0.0, 1.0);
    float chosen = abs(aMeta.x - uSelected) < 0.5 ? clamp((uTime - uSelectAt) / 0.25, 0.0, 1.0) : 0.0;
    vSelect = chosen;

    /* The lock-on: the chosen card rises, its neighbours step aside along her surface. */
    vec3 away = home - uSelPos;
    float dist = length(away);
    float near = (uSelected >= 0.0 && chosen <= 0.0 && dist > 0.0001) ? (1.0 - smoothstep(0.0, 0.62, dist)) * uPart : 0.0;
    vec3 push = dist > 0.0001 ? away / dist : vec3(0.0);
    pos += (push - normal * dot(push, normal)) * near * 0.16;

    /* The scan: a band of light passing down her, each card lifted as it passes. */
    float band = 1.0 - smoothstep(0.0, 0.18, abs(home.y - uScanY));
    vScan = band;

    float lift = (1.0 - arrive) * 0.32
      + (1.0 - easeBack(born)) * 0.22
      + easeOut(chosen) * 0.16
      + aState.z * uFilter * 0.08
      + near * 0.04
      + band * 0.03
      + pulse * 0.06
      + sin(turned * 0.5) * 0.12
      + sin(uTime * 1.7 + aMeta.y * 9.0 + aMeta.x * 0.37) * 0.014 * uBreath;
    pos += normal * lift;
    if (turned > 0.0) {
      up = turnAbout(up, side, turned);
      normal = turnAbout(normal, side, turned);
    }

    float stretch = 1.0 + uCosmic * flight * 0.8;
    vec3 local = pos + side * position.x * w * grow * stretch + up * position.y * h * grow;
    vec4 world = modelMatrix * vec4(local, 1.0);
    vFacing = dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - world.xyz));
    vGlow = max(flight * (0.35 + 0.65 * uCosmic), pulse);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const CARD_FRAGMENT = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uPaper[3];
  uniform vec3 uInk[3];
  uniform vec3 uGround;
  uniform vec3 uFrame;
  uniform vec3 uGlow;
  uniform float uCosmic;
  varying vec2 vUv;
  varying vec4 vAtlas;
  varying float vStatus;
  varying float vMatch;
  varying float vSelect;
  varying float vFacing;
  varying float vPending;
  varying vec2 vAspect;
  varying float vScan;
  varying float vGlow;
  varying float vLink;

  float box(vec2 p, vec2 extent, float r) {
    vec2 q = abs(p) - extent + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    // A card with round corners, in its own proportions.
    vec2 size = vAspect / max(vAspect.x, vAspect.y);
    vec2 p = (vUv - 0.5) * size;
    float d = box(p, size * 0.5, 0.18 * size.y);
    if (d > 0.0) discard;
    int s = int(vStatus + 0.5);
    vec3 paper = s == 2 ? uPaper[2] : s == 1 ? uPaper[1] : uPaper[0];
    vec3 ink = s == 2 ? uInk[2] : s == 1 ? uInk[1] : uInk[0];
    float text = texture2D(uAtlas, vAtlas.xy + vUv * vAtlas.zw).a;
    vec3 color = gl_FrontFacing ? mix(paper, ink, text) : paper * 0.82;
    // Lit by how much it faces the viewer: the mosaic keeps its form.
    color *= 0.72 + 0.28 * clamp(vFacing, 0.0, 1.0);
    // The edge: a hairline, dashed while the word waits to reach the server.
    float edge = smoothstep(-0.05 * size.y, 0.0, d);
    float dash = vPending > 0.5 ? step(0.5, fract((vUv.x + vUv.y) * 7.0)) : 1.0;
    color = mix(color, ink * 0.7, edge * 0.5 * dash);
    // Chosen, or linked to the chosen one: a fine frame in the mode's light.
    float frame = smoothstep(-0.11 * size.y, -0.07 * size.y, d);
    color = mix(color, uFrame, frame * max(vSelect, vLink * 0.6));
    // Left out by the filter: sunk toward the ground, in its place.
    color = mix(uGround, color, mix(0.22, 1.0, vMatch));
    // Waiting for the server: paler, never as settled as a saved word.
    color = mix(color, uGround, vPending * 0.35);
    // The scan's light, and the light of a card in flight or pulsed by a review.
    color += uGlow * vScan * (0.22 + 0.38 * uCosmic) * (0.6 + 0.4 * edge);
    color += uGlow * vGlow * (0.16 + 0.32 * uCosmic);
    gl_FragColor = vec4(color, 1.0);
  }
`;

/* The cyclone's own air: specks of paper (Standard) or a stream of data (Cosmic). */
export const SPECK_VERTEX = /* glsl */ `
  attribute vec4 aOrbit;
  attribute float aSize;
  uniform float uCyclone;
  uniform float uCycloneTime;
  uniform float uPixel;
  varying float vAlpha;

  vec3 lean(vec3 v) {
    float c = cos(0.52);
    float s = sin(0.52);
    return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
  }

  void main() {
    float tighten = smoothstep(0.0, 0.8, uCyclone);
    float height = aOrbit.z * mix(2.6, 1.7, tighten);
    float radius = mix(3.2 + aOrbit.y * 1.3, 1.4 + aOrbit.y * 0.9, tighten) * (1.0 + 0.3 * height);
    float angle = aOrbit.x + height * 1.1 + uCycloneTime * (1.6 + 3.4 * tighten) * (0.8 + aOrbit.w * 0.4);
    vec3 p = lean(vec3(cos(angle) * radius, height + sin(uCycloneTime * 3.1 + aOrbit.x * 5.0) * 0.1, sin(angle) * radius * 0.62));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = aSize * uPixel * (8.0 / -mv.z);
    vAlpha = (1.0 - smoothstep(0.62, 0.95, uCyclone)) * smoothstep(0.0, 0.08, uCyclone) * (0.35 + 0.65 * aOrbit.w);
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

/* A flat sheet: the scan's plane (lying through her) or the status wave's ring. */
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
  uniform vec2 uCentre;
  varying vec2 vP;

  void main() {
    float r = length(vP - uCentre);
    float ring = exp(-pow((r - uRadius) / 0.05, 2.0)) + 0.25 * exp(-pow((r - uRadius + 0.14) / 0.08, 2.0));
    float alpha = uOpacity * ring;
    if (alpha <= 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;
