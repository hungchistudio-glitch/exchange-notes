import * as THREE from "three";

import { surfacesOf } from "../drawTogether";
import { elsewhere } from "./elsewhere";
import { IN_MIRROR, wholeEdges } from "./layers";
import { BALLS, ballsIn, numbersOf } from "./laying";
import { runOut, type Making } from "./making";

/* =========================================================
   How light falls on a little one (Chi, 2026-12-27: 影子、暗處、金屬反光，
   加上夜間專屬的光; after the pictures 現在 and 示範 side by side).

   What it was: the same light from everywhere. The studio round her is bright
   on every side, so a chin was as light as a brow, a leg behind another as
   the one in front, and in Yumi Cosmic an animal in the middle of the night
   was lit as by day.

   What shades what is worked out from the animal itself. Its skin is filled
   with a few balls, each carried by the bone it is in (`ballsIn`), and at
   each point of whatever is drawn of it:
     - how much of a lamp is hidden behind them, softer the further off they
       are, as it is from a big window (`petShade`);
     - how open the point is to the room round it, and the colour that comes
       back from what closes it in: a chin over a chest, a belly between legs
       (`petOpen`);
     - on metal, what of the animal itself it mirrors.
   No shadow map: that is a third drawing of it every frame, and hard, and it
   knows nothing of the light all round. This is a few sums at each point.

   What faces the lamp is as bright as it was, by day and by night: what the
   room gives less of, the lamp gives more (`petLamp`). So a white coat stays
   white and Honey's brown is Honey's. At night the room is dark and cool, the
   lamp is still white (in the light of Cosmic's own, an orange coat was
   brown), the light behind is ice and comes through the ends of the hair, and
   the stones it wears light the fur beside them.

   Its eyes are left alone.
   ========================================================= */

/** What a coat's hairs (hairs.ts) are called. (life-: no part of the piece, to whatever counts or measures one.) */
export const HAIRS = "life-hairs";

/** The room a pet is drawn in, as whoever draws it says (`scene.userData.room`). Without one: day, and still. */
export type Room = {
  /** Yumi Cosmic, 0 to 1. */
  night?: number;
  /** What its hair moves by, in seconds; 0 for still. */
  time?: number;
  /** How high the floor under it is, where it has one. */
  floor?: number;
  /** How much of what lies on that floor is to be seen, 0 to 1 (floorShade.ts). Without it: nothing. */
  ground?: number;
  /** Whether the floor is a mirror made of a second copy of everything, upside down under it (evolution/studio.ts). */
  mirrored?: boolean;
};

export const roomOf = (scene: THREE.Object3D | null | undefined): Room => (scene?.userData.room as Room | undefined) ?? NO_ROOM;
const NO_ROOM: Room = {};

const STONES = 4, LAMPS = 4;
/** How many of the balls, the biggest, are worked out however far it is. */
const AFAR = 8;
/** Wherever a pet is drawn there are three lamps: the strong one, a weak one, and the one behind it. What stands before the weak one is not worked out. */
const WEAK = 1, BEHIND = 2;
const NO_FLOOR = -1e6;

/**
 * What every material a pet is drawn with reads: one of each for the whole
 * animal. Two lists and not a name for each thing, because a list is sent in
 * one go and all of it is sent again for each thing drawn: three pets, twice a
 * frame, were eight hundred sendings, and Safari's are dear.
 */
export type PetLight = {
  /** The animal: where each of its balls is and how big, what colour each is, its stones the same way, and what each gives. */
  uPetOf: { value: Float32Array };
  /** Where it is: what each lamp gives; the way each is; the floor; night, how big it is, whether what is under the floor is a mirror's, and how near (`NEAR`); and how many balls and stones there are to go through. */
  uPetIn: { value: Float32Array };
};
// By fours: a place in either list is a vec4.
const BALL = 0, BALL_IS = BALLS, STONE = BALLS * 2, STONE_IS = STONE + STONES, OF = STONE_IS + STONES;
const LAMP_OF = 0, LAMP_WAY = LAMPS, FLOOR = LAMPS * 2, ROOM_IS = FLOOR + 1, MANY = FLOOR + 2, IN = FLOOR + 3;

export const petLight = (): PetLight => {
  const animal = new Float32Array(OF * 4), room = new Float32Array(IN * 4);
  room.fill(0.577, LAMP_WAY * 4, FLOOR * 4).set([0, 1, 0, NO_FLOOR, 0, 1, 0, 1], FLOOR * 4);
  return { uPetOf: { value: animal }, uPetIn: { value: room } };
};

/** How many pixels it is out from its middle where the finer part of its light begins to be worked out, and where all of it is: what the smaller of its balls and the lamps behind it do, and what of itself its metal mirrors. */
const NEAR = [220, 420] as const;

const ROOM_HEAD = /* glsl */ `
uniform vec4 uPetIn[${IN}];
#define PET_FLOOR uPetIn[${FLOOR}]
#define PET_NIGHT uPetIn[${ROOM_IS}].x
#define PET_BIG uPetIn[${ROOM_IS}].y
#define PET_MIRRORED uPetIn[${ROOM_IS}].z
#define PET_NEAR uPetIn[${ROOM_IS}].w
// The room's own light, of what it is by day.
#define PET_SKY mix(vec3(0.74), vec3(0.22, 0.29, 0.42), PET_NIGHT)
`;
/** The lamps as they are for it (`lampsFor`): what each gives, and the way it is from here. */
const LAMP_HEAD = /* glsl */ `
#define PET_LAMP(i) uPetIn[i].rgb
#define PET_LAMP_WAY(i) uPetIn[i + ${LAMP_WAY}].xyz
#if NUM_DIR_LIGHTS > ${LAMPS}
#define PET_LAMPS ${LAMPS}
#else
#define PET_LAMPS NUM_DIR_LIGHTS
#endif
`;
/* One ball after another. Four at a time was as many sums and four times as
   much to hold at once: in the hull's points, which have the most of their own
   to hold, it was more than an Intel graphics card has room for, and there the
   first picture with a pet in it stopped the card, four times in ten, until
   the system started it again (2026-12-27). */
const SHADE = /* glsl */ `
uniform vec4 uPetOf[${OF}];
// In a mirror made of a second copy, as what it is a mirror of.
void petRight(inout vec3 P, inout vec3 N) {
  float under = dot(P, PET_FLOOR.xyz) - PET_FLOOR.w;
  if (PET_MIRRORED > 0.5 && under < 0.0) { P -= 2.0 * under * PET_FLOOR.xyz; N -= 2.0 * dot(N, PET_FLOOR.xyz) * PET_FLOOR.xyz; }
}
// How much of what comes that way a ball hides: how big it is, how far along it, and how far off it (its square).
float petHides(float r, float t, float off2) {
  float soft = 0.1 * r + 0.26 * max(t, 0.0);
  return (1.0 - smoothstep(r - soft, r + soft, sqrt(max(off2, 0.0)))) * smoothstep(0.0, r, t);
}
#define PET_DARKEST mix(0.15, 0.06, PET_NIGHT)
// How many there are (never more, whatever it is told), the smallest only near to.
#define PET_BALLS min(int(uPetIn[${MANY}].x), ${BALLS})
#define PET_STONES min(int(uPetIn[${MANY}].y), ${STONES})
#define PET_THERE(k) (k < ${AFAR} ? 1.0 : PET_NEAR)
// All that the animal does to the light at a point of it: the colour that comes back off what is near and how open it is to the room; how much of the strong lamp and of the one behind is seen past the rest of it; and, for metal, what of it stands that way (R).
// (Short, and round and round: written out it was so long that a graphics card paid for its length, used or not.)
void petAround(vec3 P, vec3 N, out vec4 open, out vec2 lit
  #ifdef PET_METAL
  , vec3 R, out vec4 sees
  #endif
) {
  vec3 L = PET_LAMP_WAY(0), B = PET_LAMP_WAY(${BEHIND});
  open = vec4(0.0, 0.0, 0.0, 1.0);
  lit = vec2(1.0);
  #ifdef PET_METAL
  sees = vec4(0.0);
  #endif
  for (int k = 0; k < PET_BALLS; k++) {
    vec4 ball = uPetOf[k];
    vec3 to = ball.xyz - P;
    float r = ball.w, there = PET_THERE(k), l2 = max(dot(to, to), 1e-8), t = dot(to, L);
    // (None of the ball it is on: that one is behind it.)
    float seen = clamp((dot(to, N) * inversesqrt(l2) + 0.08) / 1.08, 0.0, 1.0) * min(r * r / l2, 1.0) * there;
    open.a *= 1.0 - 0.9 * seen;
    open.rgb += seen * uPetOf[k + ${BALL_IS}].rgb;
    lit.x *= 1.0 - petHides(r, t, l2 - t * t) * there;
    if (PET_NEAR > 0.0) {
      t = dot(to, B);
      lit.y *= 1.0 - petHides(r, t, l2 - t * t) * there;
      #ifdef PET_METAL
      // The bigger before the smaller.
      t = dot(to, R);
      sees += (1.0 - smoothstep(r * 0.75, r * 1.2, sqrt(max(l2 - t * t, 0.0)))) * smoothstep(0.0, r * 0.6, t) * there * (1.0 - sees.a) * vec4(uPetOf[k + ${BALL_IS}].rgb, 1.0);
      #endif
    }
  }
  open.rgb *= PET_SKY * 0.7;
  if (PET_FLOOR.w > -1e5) {
    float high = max(dot(P, PET_FLOOR.xyz) - PET_FLOOR.w, 0.0) / PET_BIG, down = 0.5 - 0.5 * dot(N, PET_FLOOR.xyz);
    open.a *= 1.0 - 0.6 * down * exp(-high * 3.0) - 0.25 * exp(-high * 24.0);
  }
  for (int k = 0; k < PET_STONES; k++) {
    vec4 stone = uPetOf[k + ${STONE}];
    vec3 to = stone.xyz - P;
    float l2 = dot(to, to) + 1e-8;
    open.rgb += clamp(dot(to, N) * inversesqrt(l2) * 0.6 + 0.4, 0.0, 1.0) / (1.0 + l2 / (stone.w * stone.w)) * uPetOf[k + ${STONE_IS}].rgb;
  }
  lit = mix(lit, vec2(1.0), PET_DARKEST);
  // (From afar the one behind it is dimmed as the room is.)
  lit.y = mix(open.a, lit.y, PET_NEAR);
  #ifdef PET_METAL
  sees *= vec4(PET_SKY * 0.62, PET_NEAR);
  #endif
}
`;
/** All of it, for a shader that lights each of its points itself (everything as the camera sees it). Of its lamps, `petLit` picks how much of one is seen. */
export const PET_LIGHT = `${ROOM_HEAD}${LAMP_HEAD}${SHADE}#define PET_WEAK ${WEAK}\n#define petLit(i, open, lit) (i == 0 ? lit.x : i == ${BEHIND} ? lit.y : open.a)\n`;

const VERTEX_HEAD = /* glsl */ `
${PET_LIGHT}
varying vec4 vPetOpen;
varying vec2 vPetLit;
#ifdef PET_METAL
varying vec4 vPetMirror;
#endif
`;

const VERTEX = /* glsl */ `
#include <project_vertex>
// (In her floor's mirror, small and dim and soft, none of it is worked out: as shaded as most of it is.)
vPetOpen = vec4(0.0, 0.0, 0.0, 0.8);
vPetLit = vec2(0.8);
#ifdef PET_METAL
vPetMirror = vec4(0.0);
#endif
if (PET_NEAR >= 0.0) {
  vec3 petP = mvPosition.xyz, petN = normalize(transformedNormal);
  #ifdef PET_METAL
  vec3 petR = reflect(normalize(petP), petN);
  #endif
  petRight(petP, petN);
  #ifdef PET_METAL
  petAround(petP, petN, vPetOpen, vPetLit, petR, vPetMirror);
  #else
  petAround(petP, petN, vPetOpen, vPetLit);
  #endif
}
`;

const FRAGMENT_HEAD = /* glsl */ `
${ROOM_HEAD}
${LAMP_HEAD}
varying vec4 vPetOpen;
varying vec2 vPetLit;
#ifdef PET_METAL
varying vec4 vPetMirror;
#endif
`;

/* What is flesh takes the light in and gives it back in its own colour: at
   the edge of its shade, and in it. (Without it a pink one was violet by
   night, which is what blue light on pink is.) */
const FLESH: ReadonlySet<string> = new Set(["slick", "hide", "wet", "skin", "koi"]);

const FROM_LAMP = (i: number, seen: string) => /* glsl */ `
	directLight.direction = PET_LAMP_WAY(${i});
	directLight.color = PET_LAMP(${i}) * ${seen};
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );`;

/** What it changes in three's own light, by what it replaces (tests/petLight.test.ts holds that three still has each): its lamps, by what they are for it. The weak one has no shine that is seen, so only what it lights is worked out. */
export const LIGHT_SWAPS = {
  lamps: ["#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )", /* glsl */ `#if NUM_DIR_LIGHTS > 0
	directLight.visible = true;${FROM_LAMP(0, "vPetLit.x")}
	#ifdef PET_FLESH
	{ float petNL = dot( geometryNormal, PET_LAMP_WAY(0) );
	reflectedLight.directDiffuse += PET_LAMP(0) * vPetLit.x * ( saturate( petNL * 0.7 + 0.3 ) - saturate( petNL ) ) * 0.4 * mix( vec3( 1.0 ), material.diffuseContribution, 0.4 ) * BRDF_Lambert( material.diffuseContribution ); }
	#endif
	#if NUM_DIR_LIGHTS > ${WEAK}
	reflectedLight.directDiffuse += saturate( dot( geometryNormal, PET_LAMP_WAY(${WEAK}) ) ) * vPetOpen.a * PET_LAMP(${WEAK}) * BRDF_Lambert( material.diffuseContribution );
	#endif
	#if NUM_DIR_LIGHTS > ${BEHIND}${FROM_LAMP(BEHIND, "vPetLit.y")}
	#endif
#endif
#if 0`],
} as const;

/* How a coat takes it. Three works a coat out as velvet over plastic, three
   lamps and the room four times over, for every pixel of the biggest thing on
   the screen. This is what of that is to be seen (half the sums): round the
   turn of a coat the light goes on, for a hair passes it to the hair behind
   it; from behind, it comes through the ends of them; and only the strong
   lamp has a shine. */
const COAT = /* glsl */ `
{
  vec3 petV = normalize(vViewPosition), petOwn = material.diffuseContribution, petRoom = PET_SKY, petSoft = vec3(0.0);
  float petNV = saturate(dot(normal, petV)), petEdge = 1.0 - petNV, petOpenly = clamp(vPetOpen.a, 0.0, 1.0), petHeld = 0.0;
  #ifdef USE_SHEEN
  petSoft = material.sheenColor;
  petHeld = IBLSheenBRDF(normal, petV, material.sheenRoughness);
  #endif
  vec3 petGot = vec3(0.0), petThrough = vec3(0.0), petOff = vec3(0.0), petC;
  float petNL, petWrap;
  ${Array.from({ length: LAMPS }, (_, i) => `#if NUM_DIR_LIGHTS > ${i}
  petC = PET_LAMP(${i}) * ${i === 0 ? "vPetLit.x" : i === BEHIND ? "vPetLit.y" : "vPetOpen.a"};
  petNL = dot(normal, PET_LAMP_WAY(${i}));
  petWrap = saturate(petNL * 0.7143 + 0.2857);
  petGot += petC * max(petWrap * petWrap, petNL);
  petThrough += petC * (saturate(-dot(PET_LAMP_WAY(${i}), petV)) * saturate(petNL + 0.75));${i ? "" : `
  petOff = BRDF_GGX(PET_LAMP_WAY(0), petV, normal, material);
  #ifdef USE_SHEEN
  petOff += BRDF_Sheen(PET_LAMP_WAY(0), petV, normal, petSoft, material.sheenRoughness);
  #endif
  petOff *= petC * saturate(petNL);`}
  #endif`).join("\n  ")}
  // The room: from all round, and off the ends of its hair.
  vec3 petAll = getAmbientLightIrradiance(ambientLightColor), petSky = vec3(0.0);
  #if NUM_HEMI_LIGHTS > 0
  petAll += getHemisphereLightIrradiance(hemisphereLights[0], normal);
  #endif
  #ifdef USE_ENVMAP
  petSky = getIBLIrradiance(normal);
  #endif
  petAll = (petAll + petSky) * RECIPROCAL_PI;
  vec2 petShine = texture2D(dfgLUT, vec2(material.roughness, petNV)).rg;
  float petKeeps = 0.96 * (1.0 - max3(petSoft) * petHeld);
  // Shade between coloured things is coloured: what is lost once comes back off its neighbour.
  vec3 petKept = max(vec3(petOpenly), ((petOpenly * (2.0404 * petOwn - 0.3324) + (-4.7951 * petOwn + 0.6417)) * petOpenly + (2.7552 * petOwn + 0.6903)) * petOpenly);
  reflectedLight.directDiffuse = petGot * petOwn * (petKeeps * RECIPROCAL_PI) + petThrough * sqrt(petOwn) * (petEdge * petEdge * petEdge * 0.6) + petOff;
  reflectedLight.indirectDiffuse = petAll * petOwn * petKept * petRoom * petKeeps + vPetOpen.rgb * petOwn
    + (petAll * petSoft * petHeld + petSky * RECIPROCAL_PI * (material.specularColor * petShine.x + material.specularF90 * petShine.y)) * petRoom * petOpenly;
}
`;

const MAPS = /* glsl */ `
#include <lights_fragment_maps>
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
{
  // The studio is painted, and its lamps stop at white: on metal they are as much brighter than its walls as lamps are.
  float petShine = metalnessFactor;
  #ifdef USE_CLEARCOAT
  petShine = max(petShine, 0.35 * material.clearcoat);
  #endif
  float most = max(radiance.r, max(radiance.g, radiance.b));
  vec3 lamps = radiance * mix(mix(0.62, 2.1, smoothstep(0.8, 1.0, most)), mix(0.75, 4.2, smoothstep(0.86, 1.0, most)), PET_NIGHT);
  radiance = mix(radiance, lamps, petShine);
  #ifdef PET_METAL
  radiance = mix(radiance, vPetMirror.rgb / max(vPetMirror.a, 1e-3), vPetMirror.a * metalnessFactor * 0.85);
  #endif
}
#endif
`;

const ROOM = /* glsl */ `
#include <aomap_fragment>
{
  float petOpenly = clamp(vPetOpen.a, 0.0, 1.0);
  vec3 petOwn = material.diffuseContribution, petRoom = PET_SKY, petIn = petRoom;
  #ifdef PET_FLESH
  petIn = mix(petIn, mix(vec3(1.0), petOwn / max(max3(petOwn), 1e-3), 0.15) * dot(petRoom, vec3(0.2126, 0.7152, 0.0722)) * 1.2, 0.85 * PET_NIGHT);
  #endif
  // Shade between coloured things is coloured: what is lost once comes back off its neighbour.
  vec3 petKept = max(vec3(petOpenly), ((petOpenly * (2.0404 * petOwn - 0.3324) + (-4.7951 * petOwn + 0.6417)) * petOpenly + (2.7552 * petOwn + 0.6903)) * petOpenly);
  reflectedLight.indirectDiffuse *= petKept * petIn;
  reflectedLight.indirectDiffuse += vPetOpen.rgb * petOwn;
  // (A lamp mirrored in metal is as bright at night: it is what lights it.)
  vec3 petSheen = mix(petRoom, vec3(mix(0.95, 0.62, PET_NIGHT)), material.metalness);
  reflectedLight.indirectSpecular *= computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), petOpenly, material.roughness) * petSheen;
  #ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= petOpenly * petRoom;
  #endif
  #ifdef USE_SHEEN
  sheenSpecularIndirect *= petOpenly * petRoom;
  #endif
}
`;

const lit = new WeakSet<THREE.Material>();

/** Has a material of three's read the animal's light, as a coat does or as anything else. Changes it in place, once: every one a pet wears is its own. */
function wear(material: THREE.MeshStandardMaterial, light: PetLight, coat: boolean) {
  if (lit.has(material)) return;
  lit.add(material);
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  const flesh = !coat && FLESH.has((material.userData.real as { skin?: { kind?: string } } | undefined)?.skin?.kind ?? "");
  material.defines = { ...material.defines, ...(coat ? {} : { PET_METAL: "" }), ...(flesh ? { PET_FLESH: "" } : {}) };
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, light);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace("#include <project_vertex>", VERTEX);
    const [from, to] = LIGHT_SWAPS.lamps;
    shader.fragmentShader = FRAGMENT_HEAD + (coat
      ? shader.fragmentShader.replace("#include <lights_fragment_begin>", COAT).replace("#include <lights_fragment_maps>", "").replace("#include <lights_fragment_end>", "").replace("#include <aomap_fragment>", "")
      : shader.fragmentShader.replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace(from, to)).replace("#include <lights_fragment_maps>", MAPS).replace("#include <aomap_fragment>", ROOM));
  };
  material.customProgramCacheKey = () => `${key}-lit-13${coat ? "c" : flesh ? "f" : ""}`;
  material.needsUpdate = true;
}

/** One of the balls a skin is filled with (laying.ts), as it was built. */
type Ball = { bone: number; at: THREE.Vector3; r: number; colour: THREE.Vector3 };
const filled = new WeakMap<object, Ball[]>();

/** The balls of a skin: worked out once for its points, whoever wears it, elsewhere where that can be waited for. */
function* filling(skin: THREE.SkinnedMesh): Making<Ball[]> {
  const g = skin.geometry as THREE.BufferGeometry, key = (g.userData.from as object | undefined) ?? g.getAttribute("position").array;
  const known = filled.get(key);
  if (known) return known;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const ask = [numbersOf(g), g.boundingSphere!.radius] as const;
  const found = yield* elsewhere("balls", ask, function* () { return ballsIn(...ask); }, key);
  const balls = found.map(({ bone, at, r, colour }) => ({ bone, at: new THREE.Vector3(...at), r, colour: new THREE.Vector3(...colour) }));
  filled.set(key, balls);
  return balls;
}
const ballsOf = (skin: THREE.SkinnedMesh) => runOut(filling(skin));

/** The stones that shine, the biggest first and none beside another: each lights the fur round it. All those of one colour that are drawn as one (drawTogether.ts) are a light too, a soft one from the middle of them. */
function stonesOf(roots: readonly THREE.Object3D[], size: number) {
  const found: Array<{ mesh: THREE.Mesh; at: THREE.Vector3; r: number; colour: THREE.Vector3; world: THREE.Vector3 }> = [];
  const box = new THREE.Vector3(), scale = new THREE.Vector3();
  for (const root of roots) root.traverse(child => {
    if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh || Array.isArray(child.material)) return;
    const mesh: THREE.Mesh = child, g = mesh.geometry as THREE.BufferGeometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const shines = (material: THREE.Material, where: THREE.Box3 | null) => {
      const skin = (material.userData?.real as { skin?: { kind?: string; tint?: THREE.ColorRepresentation; glow?: THREE.ColorRepresentation } } | undefined)?.skin;
      if ((skin?.kind !== "gem" && !(skin?.kind === "geode" && skin.glow)) || !where || where.isEmpty()) return;
      const half = where.getSize(box).multiply(mesh.getWorldScale(scale)).toArray().map(v => Math.abs(v) / 2).sort((a, b) => a - b);
      const colour = skin.kind === "gem" ? (material as THREE.MeshStandardMaterial).color.clone().lerp(new THREE.Color(skin.tint ?? 0xffffff), 0.35) : new THREE.Color(skin.glow);
      const at = where.getCenter(new THREE.Vector3());
      found.push({ mesh, at, r: Math.sqrt(half[1] * half[2]), colour: new THREE.Vector3(colour.r, colour.g, colour.b), world: mesh.localToWorld(at.clone()) });
    };
    const colours = surfacesOf(g);
    // (One by itself is counted where it is.)
    if (colours) for (const { material, parts, box: where } of colours) { if (parts > 1) shines(material, where); }
    else shines(mesh.material as THREE.Material, g.boundingBox);
  });
  const stones: typeof found = [];
  for (const one of found.sort((a, b) => b.r - a.r)) {
    if (stones.length >= STONES || one.r < size * 0.02) break;
    if (!stones.some(other => other.world.distanceTo(one.world) < size * 0.3)) stones.push(one);
  }
  return stones;
}

const at = new THREE.Vector3(), up = new THREE.Vector3(), toView = new THREE.Matrix4(), carried = new THREE.Matrix4();

const seenIn = new THREE.Vector4();
/** How many pixels of the picture being drawn a unit is, there (changed: seen from the camera). */
export function pixelsAt(renderer: THREE.WebGLRenderer, camera: THREE.Camera, there: THREE.Vector3) {
  const px = (Math.abs(camera.projectionMatrix.elements[5]) * Math.max(1, renderer.getCurrentViewport(seenIn).w)) / 2;
  return (camera as THREE.OrthographicCamera).isOrthographicCamera ? px : px / Math.max(-there.applyMatrix4(camera.matrixWorldInverse).z, 1e-3);
}

/** The lamps that shine one way, as three counts them: in the order they stand in the scene. */
const lampsIn = new WeakMap<THREE.Object3D, { of: number; lamps: THREE.DirectionalLight[] }>();
function lampsOf(scene: THREE.Object3D) {
  const known = lampsIn.get(scene);
  if (known?.of === scene.children.length) return known.lamps;
  const lamps: THREE.DirectionalLight[] = [];
  scene.traverse(child => { if (child instanceof THREE.DirectionalLight) lamps.push(child); });
  lampsIn.set(scene, { of: scene.children.length, lamps });
  return lamps;
}

const smooth = (from: number, to: number, x: number) => { const t = THREE.MathUtils.clamp((x - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); };
const { lerp } = THREE.MathUtils;

/**
 * The lamps as they are for it. The strong one in front gives what the room no
 * longer does. At night it is white and comes more from its side, so that half
 * of the animal is in the dark, and the one behind is ice.
 */
function lampsFor(is: Float32Array, scene: THREE.Object3D, night: number) {
  const lamps = lampsOf(scene);
  for (let i = 0; i < LAMPS; i += 1) {
    const lamp = lamps[i], of = (LAMP_OF + i) * 4;
    if (!lamp) { is.fill(0, of, of + 4); continue; }
    at.setFromMatrixPosition(lamp.matrixWorld).sub(up.setFromMatrixPosition(lamp.target.matrixWorld)).transformDirection(toView);
    const r = lamp.color.r * lamp.intensity, g = lamp.color.g * lamp.intensity, b = lamp.color.b * lamp.intensity;
    const most = Math.max(r, g, b), strong = smooth(0.55, 1.2, most), behind = smooth(0.12, -0.35, at.z), front = strong * (1 - behind);
    const day = 1 + (strong * lerp(1.15, 0.4, behind)) / Math.max(most, 1e-3), white = most + 2.6, ice = most * 3;
    is[of] = lerp(r * day, lerp(lerp(r, white, strong), 0.45 * ice, behind), night);
    is[of + 1] = lerp(g * day, lerp(lerp(g, 0.98 * white, strong), 0.82 * ice, behind), night);
    is[of + 2] = lerp(b * day, lerp(lerp(b, 0.95 * white, strong), ice, behind), night);
    at.set(at.x + (at.x < 0 ? -0.5 : 0.5) * front * night, at.y + 0.1 * front * night, at.z - 0.42 * front * night).normalize().toArray(is, (LAMP_WAY + i) * 4);
  }
}

/** Wool with no animal in it (yarn.ts, a golden fleece): under the same lamps and in the same night as an animal's, with nothing standing in its light. `big`: how big it is, in the world. */
export function lightWool(wool: THREE.Mesh, big: number) {
  const light = petLight(), where = light.uPetIn.value, own = wool.onBeforeRender;
  Object.assign((wool.material as THREE.ShaderMaterial).uniforms, light);
  wool.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
    const night = roomOf(scene).night ?? 0;
    toView.copy(camera.matrixWorldInverse);
    where.set([night, big, 0, 0, 0, 0], ROOM_IS * 4);
    lampsFor(where, scene, night);
    own.call(wool, renderer, scene, camera, geometry, material, group);
  };
}

/** A pet that is lit by itself: what its materials read, the skins it has, and what brings that up to date for a picture about to be drawn. */
export type Lit = { light: PetLight; skins: readonly THREE.SkinnedMesh[]; set(renderer: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.Camera): void };

const isSkin = (object: THREE.Object3D): object is THREE.SkinnedMesh => object instanceof THREE.SkinnedMesh && object.name === "skin";
/** A pet's one skin (skin/): what it is filled with balls by, and how big it is. (What of it is wound round her is neither: `wound`, realism/.) */
const isBody = (object: THREE.Object3D): object is THREE.SkinnedMesh => isSkin(object) && !object.parent?.userData.wound;
const isCoat = (skin: THREE.Object3D) => skin.children.some(child => child.name === HAIRS);

/** Works out the balls of whatever skins there are, one at a time (a few milliseconds each, the first time one is met). */
export function* balling(roots: readonly THREE.Object3D[]): Making<void> {
  const skins: THREE.SkinnedMesh[] = [];
  for (const root of roots) root.traverse(child => { if (isBody(child)) skins.push(child); });
  for (const skin of skins) { yield; yield* filling(skin); }
}

/** Goes through one that is lit by itself (a small animal a soul brought: `coating`) only when it is the one asked about. */
function walk(roots: readonly THREE.Object3D[], visit: (child: THREE.Object3D) => void) {
  const into = (object: THREE.Object3D) => { visit(object); for (const child of object.children) if (!child.userData.lit) into(child); };
  for (const root of roots) into(root);
}

/**
 * Lights a pet by itself: the whole of a piece, once, when it is dressed,
 * made real and drawn together. A piece with no skin of its own is left as
 * it is: null.
 */
export function lightPet(roots: THREE.Object3D | readonly THREE.Object3D[]): Lit | null {
  const list: readonly THREE.Object3D[] = roots instanceof THREE.Object3D ? [roots] : roots;
  const skins: THREE.SkinnedMesh[] = [];
  walk(list, child => { if (isBody(child)) skins.push(child); });
  if (!skins.length) return null;
  for (const root of list) root.userData.lit = true;
  for (const root of list) root.updateWorldMatrix(true, true);

  const light = petLight();
  const balls = skins.flatMap(skin => ballsOf(skin).map(ball => ({ ...ball, skin }))).sort((a, b) => b.r - a.r).slice(0, BALLS);
  // How big it is where it stands: its skin's own size, in the world.
  const grown = new THREE.Vector3(), size = () => skins[0].geometry.boundingSphere!.radius * grown.setFromMatrixScale(skins[0].matrixWorld).x;
  const stones = stonesOf(list, size());
  const animal = light.uPetOf.value, where = light.uPetIn.value;
  const of = (place: number, x: number, y: number, z: number, w: number) => { const o = place * 4; animal[o] = x; animal[o + 1] = y; animal[o + 2] = z; animal[o + 3] = w; };
  balls.forEach(({ colour }, i) => of(BALL_IS + i, colour.x, colour.y, colour.z, 1));

  const seen: { by: THREE.WebGLRenderer | null; frame: number } = { by: null, frame: -1 };
  const set = (renderer: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.Camera) => {
    const { frame } = renderer.info.render;
    if (seen.by === renderer && seen.frame === frame) return;
    seen.by = renderer;
    seen.frame = frame;
    /* Drawn by itself ahead of time (evolution/warm.ts), a part can come before its skin was ever posed: all noughts, they divided into nothing a shader can be given. */
    for (const { skeleton } of skins) if (!(skeleton.boneMatrices as Float32Array)[15]) skeleton.update();
    const room = roomOf(scene), night = room.night ?? 0, big = size();
    toView.copy(camera.matrixWorldInverse);
    balls.forEach((ball, i) => {
      const { skin } = ball, bones = skin.skeleton.boneMatrices as Float32Array;
      carried.fromArray(bones, ball.bone * 16).multiply(skin.bindMatrix);
      const wide = at.setFromMatrixScale(carried).x;
      at.copy(ball.at).applyMatrix4(carried).applyMatrix4(toView);
      of(BALL + i, at.x, at.y, at.z, ball.r * wide);
    });
    stones.forEach((stone, i) => {
      at.copy(stone.at).applyMatrix4(stone.mesh.matrixWorld).applyMatrix4(toView);
      of(STONE + i, at.x, at.y, at.z, big * 0.16 + stone.r);
      const gives = (0.12 + night * 0.75) * Math.min(1, stone.r / (big * 0.09));
      of(STONE_IS + i, stone.colour.x * gives, stone.colour.y * gives, stone.colour.z * gives, 0);
    });
    if (room.floor === undefined) where.set([0, 1, 0, NO_FLOOR], FLOOR * 4);
    else {
      up.set(0, 1, 0).transformDirection(toView).toArray(where, FLOOR * 4);
      where[FLOOR * 4 + 3] = up.dot(at.set(0, room.floor, 0).applyMatrix4(toView));
    }
    const near = camera.layers.isEnabled(IN_MIRROR) ? -1 : smooth(NEAR[0], NEAR[1], big * pixelsAt(renderer, camera, at.setFromMatrixPosition(skins[0].matrixWorld)));
    where.set([night, big, room.mirrored ? 1 : 0, near, near > 0 ? balls.length : Math.min(balls.length, AFAR), stones.length], ROOM_IS * 4);
    lampsFor(where, scene, night);
  };

  // How far out from the middle of its skin anything reaches that ends softly.
  const { center } = skins[0].geometry.boundingSphere!, middle = center.clone().applyMatrix4(skins[0].matrixWorld), reach = new THREE.Sphere();
  let soft = 0;
  walk(list, child => {
    if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh || child.layers.mask === 0 || Array.isArray(child.material)) return;
    const material = child.material as THREE.Material;
    if (material.alphaToCoverage) {
      if (!child.geometry.boundingSphere) child.geometry.computeBoundingSphere();
      reach.copy(child.geometry.boundingSphere!).applyMatrix4(child.matrixWorld);
      soft = Math.max(soft, reach.center.distanceTo(middle) + reach.radius);
    }
    if (child.name === HAIRS) Object.assign((material as THREE.ShaderMaterial).uniforms, light);
    else if ((material as THREE.MeshStandardMaterial).isMeshStandardMaterial && (material.userData.real as { skin?: { kind?: string } } | undefined)?.skin?.kind !== "glass-eye") wear(material as THREE.MeshStandardMaterial, light, child.name === "fur" || (isSkin(child) && isCoat(child)));
    else return;
    const own = Object.hasOwn(child, "onBeforeRender") ? child.onBeforeRender : null;
    child.onBeforeRender = own
      ? (renderer, scene, camera, geometry, drawnWith, group) => { set(renderer, scene, camera); own.call(child, renderer, scene, camera, geometry, drawnWith, group); }
      : (renderer, scene, camera) => set(renderer, scene, camera);
  });
  if (soft) skins[0].parent!.add(wholeEdges(center, soft / grown.setFromMatrixScale(skins[0].matrixWorld).x));
  return { light, skins, set };
}
