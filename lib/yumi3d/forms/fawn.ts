import * as THREE from "three";

import { fineChain, Mouth } from "../companions";
import { bake, group, mesh } from "../outfitKit";
import { shapes } from "../shapes";
import { finerSkin } from "../skin";
import { ball, fox, lock, tube, type V3 } from "../souls/foxShape";
import { blush, DEEP, jade, JADE, leaf as leafOf, leafBlade, SPRING, vine } from "../souls/leafShape";
import { antlers, BARK, bough, CHERRY, dapple, DEER, DEER_EYES, deerHeadShape, flowering, HEARTWOOD, hoof, horn, onFlank, onFront, petalSkin, sakura, sakuraPetal, sprig, type DeerCoat } from "../souls/deerShape";
import { Motes } from "../souls/props";
import { bump, hash, TAU } from "../souls/soul";
import { carvedPlate, rounded, wood } from "../souls/woodShape";
import { energy, type FormPiece } from "./crystal";
import { calmFor, type EyeStage } from "./eyes";
import { gold, inlay, mirrored, rim, setGem, stone, type Bend, type V2 } from "./jewels";
import { addTail, at, behindForm, besideForm, formLife, ringForm, turned } from "./kit";

/* =========================================================
   The fawn's forms (Chi, 2026-12-12): 森林騎士 → 森之守護.
   A word for every blossom, still: its antlers flower as it learns.

     0 寶寶   on its hoop of cherry twig on a chain (hatchlings.ts)
     1 少年   花角小鹿: out of its hoop and up on four long legs, the hoop laid
              flat as a swing under it, a blossom open on every tine
     2 成年   花冠鹿: lying along her ring, its antlers in flower, a garland
              round its neck, plates of carved cherry wood down its side
     3 完全體 森林騎士: beside her, a blossom carved on its breast, petals over
              its shoulders, a bow of living cherry, a leaf for a shield
     4 究極體 森之守護: a stag behind her, its antlers a cherry tree in full
              flower, plum blossoms lit on its coat, and in its chest a slice
              of heartwood, its rings the light's

   Made finer on 2026-12-15 (Chi: 照這個水準做 · 木 漆木鎏金 · 櫻花木雕甲、
   葉形盾): its body and its antlers are souls/deerShape.ts, its wood
   souls/woodShape.ts. The hoop of vine that floated behind the guardian's
   head is gone: the tree on it is enough.
   ========================================================= */

const SIDES = [-1, 1] as const;
const ROSE = 0xff8fb8;
/** The guardian's: cream and gold, its legs the colour of cherry bark. */
const STAG: DeerCoat = { fur: 0xd9a45e, pale: 0xfff6e8, dark: 0x9a5a2a, leg: 0x6b3b22, face: 0x7d4b2e, mask: 0x53301d, brow: 0xffe3b4, tan: 0xcf9c66, nose: 0x74423a };

/** What it wears is made of. */
const dress = () => ({
  cherry: wood({ dust: 0.1, lit: 0.72 }),
  bark: wood({ dust: 0.03, lit: 0.72 }),
  metal: gold(0xe2ac52),
  rose: stone(0xff8fb4, 0xb81e58, { lit: 1.05, scale: 0.14 }),
  light: energy(0xffc98a, 1.5),
  petals: petalSkin(),
  green: jade({ gilded: 0.9 }),
  horn: horn(),
});
type Dress = ReturnType<typeof dress>;

/** Cherry wood as it is turned on a lathe: pale where it is thickest, dark at its edge. */
const planed = (far: number, middle: V2 = [0, 0]) => {
  const a = new THREE.Color(HEARTWOOD), b = new THREE.Color(CHERRY), c = new THREE.Color(BARK);
  return (x: number, y: number, _z: number, out: THREE.Color) => { const t = Math.min(1, Math.hypot(x - middle[0], y - middle[1]) / far); out.copy(a).lerp(b, Math.min(1, t * 2)).lerp(c, Math.max(0, t - 0.55) * 1.5); };
};
/** A plate of it, carved and edged in gold. */
function carved(d: Dress, outline: readonly V2[], thick: number, o: { bend?: Bend; middle?: V2; edge?: number } = {}) {
  const [mx, my] = o.middle ?? [0, 0], far = Math.max(...outline.map(([x, y]) => Math.hypot(x - mx, y - my))), w = o.edge ?? thick * 0.3;
  return group(carvedPlate(outline, thick, planed(far, [mx, my]), d.cherry, { bend: o.bend, middle: o.middle }), mesh(rim(outline, w, w * 1.1, o.bend, true), d.metal));
}

/** A cherry petal's outline, hanging from its claw at the origin, `l` long, a notch at its end. */
const petalLine = (l: number, w: number, n = 18) => rounded(mirrored([[0, 0.02 * l], [w * 0.26, -0.1 * l], [w * 0.5, -0.5 * l], [w * 0.42, -0.84 * l], [w * 0.16, -l], [0, -0.87 * l]]), n);
/** A petal carved in cherry wood and lacquered, the rose of the flower only at its end; `rose`, all of it. */
function petalPlate(d: Dress, l: number, w: number, thick: number, o: { bend?: Bend; n?: number; edge?: number; plain?: boolean; rose?: boolean } = {}) {
  const line = petalLine(l, w, o.n), [a, b, c] = (o.rose ? [0x9c1c48, 0xe8668f, 0xffb4c8] : [0x4e1a12, 0x9a3f26, 0xd9806a]).map(one => new THREE.Color(one));
  return group(
    carvedPlate(line, thick, (_x, y, _z, out) => { const t = Math.min(1, Math.max(0, -y / l)); out.copy(a).lerp(b, Math.min(1, t * 1.7)).lerp(c, Math.max(0, t - 0.6) * 1.7); }, d.cherry, { bend: o.bend, middle: [0, -l * 0.55], plain: o.plain ?? true }),
    mesh(rim(line, o.edge ?? thick * 0.26, (o.edge ?? thick * 0.26) * 1.1, o.bend, true), d.metal),
  );
}
/** A cherry blossom carved whole, `r` to its edge, facing +Z, a rose stone at its heart. */
const rosette = (d: Dress, r: number, o: { n?: number; claws?: number } = {}) => group(
  ...Array.from({ length: 5 }, (_, i) => turned(at(petalPlate(d, r * 0.96, r * 1.04, r * 0.16, { n: o.n ?? 10, bend: { y: r * 1.6 }, edge: r * 0.034, rose: true }), 0, 0, (i % 2) * r * 0.03), -0.16, 0, (i / 5) * TAU + Math.PI)),
  at(setGem(r * 0.27, d.rose, d.metal, { sides: 10, claws: o.claws ?? 5 }), 0, 0, r * 0.15),
);

/** A leaf cut from jade as thick as a shield, edged in gold, standing up +Y from its foot. */
function leafShield(d: Dress, l: number, w: number, thick: number) {
  const look = { length: l, width: w, broad: 0.42, rows: 12, cols: 6, colour: blush(DEEP, JADE, 0.4) }, blade = leafBlade({ ...look, thick }, d.green);
  const sheet = (blade.children[0] as THREE.Mesh).geometry.attributes.position, per = look.cols + 1, right: V2[] = [], left: V2[] = [];
  for (let r = 0; r <= look.rows; r += 1) { left.push([sheet.getX(r * per), sheet.getY(r * per)]); right.push([sheet.getX(r * per + look.cols), sheet.getY(r * per + look.cols)]); }
  const line = [...right, ...left.reverse()].map(([x, y]) => [x * 1.01, y] as const);
  // Its veins, in gold, over its swell.
  const over = (x: number, y: number) => thick * (1 - Math.min(1, Math.abs(x) / Math.max(0.02, (w / 2) * Math.sin(Math.PI * Math.min(1, y / l) ** 0.8)))) ** 0.8 + 0.004;
  const veins = [inlay([[0, 0.02 * l], [0, 0.5 * l], [0, 0.97 * l]], 0.011, 0.01, { lift: thick * 0.98, steps: 8 }), ...[0.18, 0.34, 0.5, 0.65].flatMap((y, i) => SIDES.map(side => inlay([[0, y * l], [side * w * (0.2 - i * 0.02), (y + 0.09) * l], [side * w * (0.4 - i * 0.055), (y + 0.2) * l]], 0.0068, 0.007, { lift: over, steps: 5 })))];
  return group(blade, mesh(rim(line, 0.0115, 0.013, undefined, true), d.metal), ...veins.map(one => mesh(one, d.metal)));
}

/** Its head, as each form has it, its antlers in flower. */
function deerHead(d: Dress, o: { scale: number; at: V3; stage: EyeStage; ears: number; coat?: DeerCoat; tall: number; thick: number; bloom: number; by?: number; leaves?: number; gem?: number }) {
  const made = deerHeadShape({ coat: o.coat ?? DEER, eyes: DEER_EYES[o.stage], grown: [0, 0.35, 0.75, 0.95, 1][o.stage], ears: o.ears, calm: calmFor(o.stage) }), { look } = made;
  const mouth = new Mouth(look.head, made.mouth, 0.06, 10);
  const { wood: horns, tines } = antlers(o.stage, o.tall, d.bark, o.thick, { young: 0xa8542e });
  const blooms = tines.map((one, i) => flowering(one, o.bloom * (one.big ? 1 : 0.8) * (0.88 + hash(i) * 0.24), d.petals, d.metal, d.green, i + 1, { by: one.big ? o.by ?? 1 : 0, leaves: one.big ? o.leaves ?? 1 : i % 2 }));
  look.head.add(horns, ...blooms);
  // A circlet: a twig of gold across its brow, a rose stone at the middle of it.
  const g = o.gem ?? 0.048, y = made.brow[1] + 0.015, on = (x: number, up: number): V3 => [x, up, made.face(x, up) + 0.026];
  look.head.add(
    vine([on(-0.2, y + 0.075), on(-0.1, y + 0.012), on(0, y - 0.004), on(0.1, y + 0.012), on(0.2, y + 0.075)], 0.011, d.metal, { segments: 12, around: 4, tip: 1 }),
    turned(at(setGem(g, d.rose, d.metal, { sides: 10, stretch: 1.25, claws: 4 }), ...on(0, y)), -0.6),
    ...SIDES.map(side => turned(at(sprig(0.1, d.green, side), ...on(side * 0.05, y + 0.008)), -0.5, 0, -side * 1.15)),
  );
  const face = group(look.group);
  face.scale.setScalar(o.scale);
  face.position.set(...o.at);
  return { look, mouth, face, blooms };
}

/** Its blossoms open with the day's words; a finger opens them all. */
const opening = (blooms: readonly THREE.Object3D[], least: number) => (piece: { size(part: THREE.Object3D, k: number): void }) =>
  (f: { t: number; joy: number; world: { study: number } }) => {
    const open = Math.min(1, least + f.world.study * (1 - least) + f.joy);
    blooms.forEach((one, i) => piece.size(one, open * (0.95 + Math.sin(f.t * 1.2 + i * 0.7) * 0.05)));
  };

/** Blossoms and leaves in a ring round a neck: `turns` where each is, 0 toward the reader. */
function garland(d: Dress, place: (a: number) => { at: V3; out: V3 }, n: number, r: number, spread = 2.1) {
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) / n - 0.5) * 2 * spread, { at: p, out } = place(a), big = i % 2 === 0;
    const one = group(sakura(r * (big ? 1 : 0.74), d.petals, d.metal, { seed: i, open: big ? 0.86 : 0.7 }), ...(big ? [turned(at(sprig(r * 1.5, d.green, i), 0, 0, -r * 0.12), 0.35, 0, Math.PI - 0.4 + hash(i) * 0.8)] : []));
    one.position.set(...p);
    one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...out).normalize());
    return one;
  });
}

// ------------------------------------------------------------- 1 少年

/* 花角小鹿 (made again, Chi, 2026-12-25: 第一和第二階段長得差不多，應該要有所變化): out of its hoop and up on
   four long legs, one hoof lifted, a blossom open on every tine. The hoop it sat in
   is laid flat now, a swing in flower under its hooves, hung from the same chain.
   Its face is the baby's, not touched (Chi's own dog's: deerShape.ts). */
function buildYoung(): FormPiece {
  const d = dress(), coat = DEER, R = 0.178, FLOOR = -0.63, Z = 0.15;
  const fur = fox(coat.fur, 0.5), pale = fox(coat.pale, 0.6), shin = fox(coat.leg, 0.3), dusk = fox(coat.dark, 0.4);

  // Its hoop, flat: the same two twigs, and three more laid across for it to stand on.
  const round = (turn: number, r: number, wide: number) => bough(Array.from({ length: 25 }, (_, i) => { const a = turn * 0.1 + (i / 24) * TAU * 1.02, w = a * 7 + turn * Math.PI, far = R + Math.cos(w) * wide; return [Math.cos(a) * far, Math.sin(w) * wide, Math.sin(a) * far] as const; }), r, d.bark, { segments: 44, around: 5, tip: 0.62, old: 0x6a3018, young: 0xa8552e });
  const floor = Array.from({ length: 11 }, (_, i) => { const z = (i - 5) * 0.031, half = Math.sqrt(R * R - z * z); return bough([[-half, 0.002, z], [0, -0.004 + (i % 2) * 0.006, z + (hash(i) - 0.5) * 0.02], [half, 0.002, z]], 0.0118, d.bark, { segments: 7, around: 5, tip: 0.8, old: 0x6a3018, young: 0xa8552e }); });
  const leaves = Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * TAU + 0.2, out = i % 2 ? 1 : -0.4, held = group(sprig(0.058 + hash(i) * 0.018, d.green, i)); held.position.set(Math.cos(a) * (R + 0.006), 0.004, Math.sin(a) * (R + 0.006)); held.rotation.set(-0.5 + out * 0.2, Math.PI / 2 - a, 0); held.rotateX(1.1 + out * 0.5); held.rotateZ(out * 0.7); return held; });
  const opened = bake(group(...([[1.2, 0.03], [1.62, 0.022], [2.15, 0.026], [0.52, 0.024], [3.0, 0.022], [0.05, 0.026]] as const).map(([a, r], i) => turned(at(sakura(r, d.petals, d.metal, { seed: i + 4 }), Math.cos(a) * (R + 0.008), 0.012, Math.sin(a) * (R + 0.008)), -0.5, Math.PI / 2 - a, i))));
  const swing = group(bake(group(round(0, 0.0115, 0.006), round(1, 0.0085, 0.009), ...floor)), ...leaves, opened);
  swing.position.set(0, FLOOR, Z);
  swing.rotation.x = 0.2;
  // Two cords of gold, from the chain to either side of it.
  const cords = bake(group(...SIDES.map(side => vine([[side * 0.36, -0.03, 0.045], [side * 0.3, -0.2, 0.1], [side * 0.225, -0.42, Z], [side * (R + 0.002), FLOOR + 0.004, Z]], 0.0052, d.metal, { segments: 16, around: 5, tip: 1 }))));

  // Standing, its side half to the reader: a small body on legs as long as it is.
  const hip = -0.098, chest = 0.086, back = 0.232, g = 0.058;
  const trunk = [
    tube(fur, [[hip - 0.02, back + 0.004, 0], [hip * 0.3, back - 0.004, 0], [chest, back + 0.006, 0]], [g * 0.94, g * 0.93, g * 0.98], 12),
    ball(fur, [hip - 0.004, back + 0.004, 0], [g * 1.0, g * 1.06, g * 0.96]),
    ball(fur, [chest, back + 0.002, 0], [g * 0.98, g * 1.12, g * 0.94]),
  ];
  // Its legs: a thigh, a cannon as thin as a twig, a hoof. `to` is where the hoof stands.
  const leg = (x: number, side: number, knee: V3, to: V3, hind: boolean, tilt = 0) => {
    const foot = hoof(0.0145, d.horn, d.metal); foot.position.set(...to); foot.rotation.set(0, Math.PI / 2, tilt);
    const z = side * 0.034, cut: V3 = [knee[0], knee[1], knee[2]], ankle: V3 = [to[0] - Math.sin(tilt) * 0.024, to[1] + 0.026, to[2]];
    return group(
      tube(fur, [[x, back - 0.012, z * 0.8], [(x + knee[0]) / 2 + (hind ? 0.014 : 0.004), (back + knee[1]) / 2, (z + knee[2]) / 2], cut], [hind ? 0.043 : 0.034, hind ? 0.028 : 0.022, 0.0155], 10),
      tube(shin, [cut, [(cut[0] + ankle[0]) / 2, (cut[1] + ankle[1]) / 2, (cut[2] + ankle[2]) / 2], ankle], [0.0155, 0.0118, 0.0132], 8), foot,
    );
  };
  const hinds = [leg(hip, 1, [hip - 0.034, 0.104, 0.044], [hip - 0.03, 0, 0.05], true), leg(hip + 0.008, -1, [hip - 0.006, 0.1, -0.044], [hip + 0.012, 0, -0.05], true)];
  const still = leg(chest, -1, [chest + 0.004, 0.106, -0.036], [chest + 0.0, 0, -0.04], false);
  const spotAt = onFront([...trunk, hinds[0].children[0] as THREE.Mesh]);
  const spots = ([[-0.115, 0.262, 0.0095], [-0.082, 0.272, 0.0085], [-0.1, 0.235, 0.0085], [-0.066, 0.246, 0.0095], [-0.036, 0.265, 0.008], [-0.028, 0.236, 0.0085], [0.006, 0.262, 0.0085], [0.036, 0.244, 0.0075], [-0.122, 0.214, 0.007]] as const).map(([x, y, r]) => { const { at: p, out } = spotAt(x, y); return dapple(pale, p, out, r); });
  const body = group(
    ...trunk, ...spots,
    tube(dusk, [[hip - 0.024, back + g * 0.62, 0], [0, back + g * 0.56, 0], [chest, back + g * 0.64, 0]], [0.026, 0.028, 0.026], 9),
    tube(pale, [[hip + 0.03, back - g * 0.66, 0], [0, back - g * 0.6, 0], [chest + 0.02, back - g * 0.42, 0.004]], [g * 0.5, g * 0.52, g * 0.62], 8),
    ball(pale, [hip - g * 0.9, back - 0.002, 0], [g * 0.34, g * 0.52, g * 0.5]),
  );
  // The one it is about to put down.
  const paw = leg(chest + 0.012, 1, [chest + 0.082, 0.168, 0.046], [chest + 0.086, 0.08, 0.052], false, -0.35), raised = group(paw);
  raised.position.set(chest + 0.012, back - 0.012, 0.03);
  paw.position.set(-chest - 0.012, 0.012 - back, -0.03);
  const neckAt: V3 = [chest + 0.062, back + 0.128, 0.004];
  const neck = tube(fur, [[chest + 0.004, back + 0.018, 0], [chest + 0.036, back + 0.076, 0.002], neckAt], [0.052, 0.036, 0.031], 9);
  const nape = tube(fox(coat.face, 0.5), [[chest + 0.014, back + 0.07, -0.002], [chest + 0.034, back + 0.1, 0], [neckAt[0] - 0.004, neckAt[1] + 0.004, -0.002]], [0.02, 0.03, 0.031], 7);
  const throat = tube(pale, [[chest + 0.034, back + 0.008, 0.008], [chest + 0.056, back + 0.068, 0.006], [neckAt[0] + 0.012, neckAt[1], 0.008]], [0.034, 0.025, 0.021], 8);

  // The baby's own face, on a longer neck.
  const made = deerHeadShape({ coat, eyes: DEER_EYES[1], grown: 0.35, ears: 0.54, calm: calmFor(1) }), { look } = made;
  const horned = antlers(1, 0.86, d.bark, 0.037, { young: 0xb0623a });
  const blooms = horned.tines.map((one, i) => flowering(one, 0.104 * (0.9 + hash(i) * 0.2), d.petals, d.metal, d.green, i + 1, { by: i % 3 ? 0 : 1, leaves: 1 }));
  look.head.add(horned.wood, ...blooms, turned(at(setGem(0.042, d.rose, d.metal, { sides: 8, stretch: 1.25, claws: 4 }), 0, 0.28, made.face(0, 0.28) + 0.01), -0.6));
  const mouth = new Mouth(look.head, made.mouth, 0.05, 8);
  const TURN = -0.62, face = group(look.group);
  face.scale.setScalar(0.186);
  // On its neck, but looking at the reader.
  face.position.set(neckAt[0] * Math.cos(TURN) + 0.012, neckAt[1] + 0.012, -neckAt[0] * Math.sin(TURN) + 0.02);
  face.rotation.y = -0.12;
  const UP = [0, 0.06, 0.05] as const, DOWN = [0.04, -0.12, 0.12] as const;
  look.group.position.set(...UP);

  const stood = group(body, ...hinds, still, raised, neck, nape, throat);
  stood.rotation.y = TURN;
  const fawn = group(stood, face);
  fawn.position.set(-0.01, FLOOR + 0.012, Z);
  const scut = addTail(stood, pale, 0.052, (t: number) => 0.019 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) + 0.005, [hip - g * 0.96, back + 0.028, 0], 1.7, 0.4, 0, { segments: 7, around: 8 });
  finerSkin(fawn);

  // On its own (its evolution, its shadow) it stands on its hoop, with nothing to hang from (stand.ts).
  const held = group(fineChain(d.metal, -0.045), cords);
  held.userData.holdsUp = true;
  const front = group(held, swing, fawn);
  formLife(front, {
    seed: 12, head: { look, mouth, face }, up: UP, down: DOWN, tilt: 0.16, tails: [scut], snore: [0.5, 0.4, 0.5],
    more: piece => {
      const petals = new Motes(piece, front, 8, sakuraPetal(0.02, d.petals).geometry, d.petals), bloom = opening(blooms, 0.7)(piece);
      return f => {
        bloom(f);
        // It paws the air before it dares; touched, it hops.
        const step = f.act(8, 7, 2), tap = step >= 0 ? Math.sin(step * Math.PI * 3) * bump(step) * f.awake : 0;
        piece.turn(raised, 0, 0, tap * 0.32 + f.joy * 0.3);
        piece.move(fawn, 0, f.joy * Math.abs(Math.sin(f.t * 8)) * 0.03, 0);
        look.ears.forEach((ear, i) => { const flick = f.act(3 + i * 4, 4.5 + i, 0.5); ear.rotation.z += (i ? 1 : -1) * ((flick >= 0 ? Math.sin(flick * Math.PI * 4) * 0.3 : 0) + f.mouth * 0.32); });
        leaves.forEach((held, i) => piece.turn(held, Math.sin(f.t * 1.5 + i * 0.7) * 0.07, 0, Math.sin(f.t * 1.2 + i * 0.9) * 0.06));
        petals.show();
        for (let i = 0; i < 8; i += 1) { const u = (f.t * 0.14 + hash(i)) % 1; petals.set(i, (hash(i + 2) - 0.5) * 0.36 + Math.sin(u * 8 + i) * 0.035, -0.1 - u * 0.5, Z + 0.06, bump(u) * (i < 3 ? 0.9 : Math.max(f.world.study, f.joy)), u * 6, u * 5 + i, i); }
      };
    },
  });
  // Come up to, all of it is seen, its long legs too: it is small still.
  delete look.head.userData.closeLook;
  front.scale.setScalar(1.12);
  return { band: group(), front, alive: true };
}

// ------------------------------------------------------------- 2 成年

/* 花冠鹿: lying along the top of her ring, its antlers in flower, a garland round its neck. */
function buildCrowned(): FormPiece {
  const d = dress(), coat = DEER, l = 0.66, g = 0.175, back = -l / 2;
  const fur = fox(coat.fur, 0.75), pale = fox(coat.pale, 0.9), shin = fox(coat.leg, 0.35), dusk = fox(coat.dark, 0.6);
  const trunk = [
    tube(fur, [[back, -0.005, -0.02], [-l * 0.2, 0.005, 0], [l * 0.15, 0.0, 0.01], [l * 0.45, 0.02, 0.03]], [g * 0.92, g * 0.96, g * 1.0, g * 0.9], 14),
    ball(fur, [back + 0.03, -0.005, 0.01], [g * 0.94, g * 1.0, g * 0.98]),
    ball(fur, [back + g * 0.5, -g * 0.22, g * 0.46], [g * 0.96, g * 0.76, g * 0.56]),
    ball(fur, [l * 0.42, -g * 0.05, g * 0.5], [g * 0.6, g * 0.82, g * 0.52]),
  ];
  const spotAt = onFront(trunk);
  // Plum blossoms along its side, in two rows, as a sika's are.
  const spots = ([[-0.33, 0.1, 0.021], [-0.25, 0.125, 0.02], [-0.3, 0.035, 0.019], [-0.21, 0.06, 0.021], [0.02, 0.12, 0.018], [0.2, 0.11, 0.019], [0.26, 0.045, 0.02], [-0.36, -0.035, 0.017], [-0.235, -0.02, 0.018], [0.33, -0.02, 0.017]] as const).map(([x, y, r]) => { const { at: p, out } = spotAt(x, y); return dapple(pale, p, out, r); });
  const foot = (x: number, y: number, z: number, way: number) => { const one = hoof(g * 0.2, d.horn, d.metal); one.position.set(x, y, z); one.rotation.set(0, 0, way * 1.35); return one; };
  const body = group(
    ...trunk, ...spots,
    // Darker down its spine.
    tube(dusk, [[back + 0.02, g * 0.9, -0.02], [-l * 0.1, g * 0.92, 0], [l * 0.4, g * 0.86, 0.02]], [0.022, 0.03, 0.026], 8),
    tube(pale, [[-l * 0.28, -g * 0.62, g * 0.26], [l * 0.1, -g * 0.64, g * 0.34], [l * 0.42, -g * 0.36, g * 0.44]], [g * 0.4, g * 0.46, g * 0.5], 8),
    ball(pale, [back - g * 0.56, 0.0, 0], [g * 0.44, g * 0.62, g * 0.6]),
    // Its legs folded under it: the hind one forward along its side, the near foreleg back, the far one out before it.
    tube(shin, [[back + g * 1.1, -g * 0.6, g * 0.84], [back + g * 0.1, -g * 0.82, g * 0.74], [back + g * 0.4, -g * 0.92, g * 0.96], [back + g * 1.75, -g * 0.9, g * 1.16]], [g * 0.3, g * 0.23, g * 0.17, g * 0.15], 14),
    foot(back + g * 1.72, -g * 0.9, g * 1.17, 1),
    tube(fur, [[l * 0.42, -g * 0.3, g * 0.72], [l * 0.5 + g * 0.5, -g * 0.7, g * 0.98]], [g * 0.36, g * 0.22], 7),
    tube(shin, [[l * 0.5 + g * 0.52, -g * 0.72, g * 0.99], [l * 0.5 + g * 0.3, -g * 0.92, g * 1.1], [l * 0.5 - g * 0.85, -g * 0.88, g * 1.22]], [g * 0.21, g * 0.18, g * 0.15], 9),
    foot(l * 0.5 - g * 0.82, -g * 0.88, g * 1.23, -1),
    tube(shin, [[l * 0.46, -g * 0.4, g * 0.2], [l * 0.5 + g * 1.0, -g * 0.74, g * 0.3], [l * 0.5 + g * 1.95, -g * 0.88, g * 0.36]], [g * 0.32, g * 0.2, g * 0.15], 9),
    foot(l * 0.5 + g * 1.92, -g * 0.88, g * 0.36, 1),
  );
  body.position.y = g;
  const sx = l * 0.45, sy = g * 1.1, sz = 0.04;
  const neck = tube(fur, [[sx - 0.07, sy - 0.02, sz - 0.02], [sx + 0.03, sy + 0.15, sz + 0.03], [sx + 0.07, sy + 0.34, sz + 0.07]], [0.14, 0.102, 0.088], 10);
  // Its face's chocolate runs down the back of its neck.
  const nape = tube(fox(coat.face, 0.7), [[sx + 0.0, sy + 0.17, sz + 0.0], [sx + 0.035, sy + 0.25, sz + 0.02], [sx + 0.062, sy + 0.35, sz + 0.045]], [0.05, 0.088, 0.09], 8);
  const throat = tube(pale, [[sx + 0.01, sy - 0.02, sz + 0.1], [sx + 0.065, sy + 0.16, sz + 0.075], [sx + 0.09, sy + 0.32, sz + 0.11]], [0.085, 0.07, 0.06], 8);
  const made = deerHead(d, { scale: 0.6, at: [sx + 0.09, sy + 0.38, sz + 0.12], stage: 2, ears: 0.56, tall: 0.98, thick: 0.04, bloom: 0.115, by: 1 });
  const UP = [0.02, 0.06, 0.04] as const, DOWN = [0.1, -0.12, 0.1] as const;
  made.look.group.position.set(...UP);
  // Carved cherry wood down its side: three petals lapped one over the next, hanging from a blossom at the withers.
  const plates = [0, 1, 2].map(i => { const x = 0.07 - i * 0.13; return turned(at(petalPlate(d, 0.27 - i * 0.02, 0.185 - i * 0.01, 0.026, { bend: { y: g * 1.2, x: 0.3 }, n: 20, edge: 0.0062, plain: false }), x, g * (1 + 1.0 * Math.cos(0.5)), g * 1.04 * Math.sin(0.5) + 0.012 - i * 0.004), -1.06, 0, -0.06 - i * 0.07); });
  const boss = turned(at(rosette(d, 0.088, { n: 12 }), 0.17, g * 1.52, g * 1.06), -0.42, 0.12, 0.1);
  const wreath = garland(d, a => ({ at: [sx - 0.005 + Math.sin(a) * 0.15, sy + 0.085 - Math.cos(a) * 0.045, sz + 0.02 + Math.cos(a) * 0.14], out: [Math.sin(a), 0.25, Math.cos(a)] }), 9, 0.062);
  const front = group(body, neck, nape, throat, made.face, ...plates, boss, ...wreath);
  const scut = addTail(front, pale, 0.11, (t: number) => 0.052 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) + 0.012, [back - g * 0.72, g * 1.5, 0], 1.9, 0.3, 0, { segments: 8, around: 9 });
  finerSkin(front);
  formLife(front, {
    seed: 61, head: made, up: UP, down: DOWN, tilt: 0.2, body, tails: [scut], snore: [0.45, 0.4, 0.42],
    lights: [{ at: [0.17, g * 1.54, g * 1.3], colour: ROSE, size: 0.2, base: 0.3 }],
    more: opening(made.blooms, 0.72),
  });
  return ringForm(front, 102, 1.5);
}

// ------------------------------------------------------------- 3 完全體

/** A bow of living cherry, its grip at the origin, bellied toward `side`, strung with gold. */
function cherryBow(d: Dress, side: number) {
  const line: V3[] = [[side * -0.1, -0.64, 0], [side * -0.02, -0.55, 0], [side * 0.13, -0.32, 0], [side * 0.075, -0.1, 0], [side * 0.05, 0, 0], [side * 0.075, 0.1, 0], [side * 0.13, 0.32, 0], [side * -0.02, 0.55, 0], [side * -0.1, 0.64, 0]];
  const blooms = ([[1, 0.052], [2, 0.044], [6, 0.05], [7, 0.056]] as const).map(([i, r], n) => { const [x, y] = line[i]; return turned(at(group(sakura(r, d.petals, d.metal, { seed: n }), turned(at(sprig(r * 1.7, d.green, n), 0, 0, -0.006), 0.3, 0, n * 2.1)), x + side * 0.012, y, 0.026), -0.1, side * 0.3, n); });
  return group(
    bough(line, 0.024, d.bark, { segments: 26, around: 6, tip: 0.5, knots: 9, old: BARK, young: 0xa8542e }),
    bough([...line].reverse().slice(0, 5), 0.021, d.bark, { segments: 12, around: 6, tip: 1, old: BARK, young: 0x7a3a22 }),
    mesh(shapes.cylinder(0.029, 0.029, 0.13, 8, 1).deleteAttribute("uv"), d.metal, side * 0.052, 0, 0),
    vine([line[0], [side * -0.1, 0, 0], line[8]], 0.0036, d.metal, { segments: 2, around: 4, tip: 1 }),
    ...blooms,
  );
}

/* 森林騎士: up on its hind hooves beside her, in carved cherry wood, a bow in its hand. */
function buildForestKnight(): FormPiece {
  const d = dress(), coat = DEER;
  const fur = fox(coat.fur, 0.75), pale = fox(coat.pale, 1.0), shin = fox(coat.leg, 0.35);
  const legs = group(...SIDES.flatMap(side => {
    const cut: V3 = [side * 0.172, 0.335, -0.005];
    const greave = carved(d, rounded(mirrored([[0, 0.12], [0.042, 0.075], [0.05, 0], [0.032, -0.075], [0, -0.125]]), 16), 0.022, { bend: { x: 0.07 }, edge: 0.0062 });
    return [
      tube(fur, [[side * 0.09, 0.79, 0], [side * 0.142, 0.65, 0.04], [side * 0.165, 0.5, 0.085], cut], [0.122, 0.132, 0.088, 0.056], 12),
      tube(shin, [cut, [side * 0.172, 0.24, -0.04], [side * 0.172, 0.13, 0.0], [side * 0.172, 0.085, 0.018]], [0.056, 0.042, 0.04, 0.045], 9),
      at(hoof(0.052, d.horn, d.metal), side * 0.174, 0, 0.03),
      turned(at(greave, side * 0.17, 0.345, 0.07), 0.5, 0, 0),
      turned(at(sakura(0.05, d.petals, d.metal, { seed: side + 5 }), side * 0.166, 0.5, 0.182), -0.1),
    ];
  }));
  const torso = group(
    tube(fur, [[0, 0.71, -0.01], [0, 0.88, 0], [0, 1.06, 0], [0, 1.2, 0]], [0.165, 0.142, 0.2, 0.162], 12),
    ball(fur, [0, 0.765, -0.015], [0.192, 0.13, 0.165]),
    ball(fur, [0, 1.09, -0.005], [0.245, 0.19, 0.185]),
    ...SIDES.map(side => ball(fur, [side * 0.225, 1.165, 0], [0.1, 0.098, 0.1])),
    ball(pale, [0, 0.98, 0.08], [0.15, 0.2, 0.115]), ball(pale, [0, 0.78, 0.07], [0.115, 0.13, 0.1]),
    tube(fur, [[0, 1.17, 0.0], [0, 1.34, 0.01], [0, 1.49, 0.04]], [0.165, 0.12, 0.108], 9),
    tube(fox(coat.face, 0.7), [[0, 1.3, -0.035], [0, 1.39, -0.015], [0, 1.49, 0.015]], [0.07, 0.108, 0.112], 8),
    tube(pale, [[0, 1.2, 0.07], [0, 1.35, 0.08], [0, 1.48, 0.1]], [0.115, 0.09, 0.075], 8),
  );
  // Its breastplate: two leaves of cherry wood closing on a carved blossom, lines of gold running out from it.
  const breast = carved(d, rounded(mirrored([[0, 0.085], [0.07, 0.128], [0.15, 0.158], [0.222, 0.09], [0.212, -0.04], [0.15, -0.14], [0.07, -0.185], [0, -0.215]]), 26), 0.034, { bend: { x: 0.215, y: 0.42 }, edge: 0.009, middle: [0, -0.01] });
  const lines = SIDES.flatMap(side => ([[[0.085, 0.045], [0.125, 0.085], [0.16, 0.135]], [[0.092, 0.0], [0.145, 0.018], [0.188, 0.055]], [[0.07, -0.062], [0.115, -0.075], [0.16, -0.06]], [[0.032, -0.09], [0.058, -0.13], [0.05, -0.165]]] as const).map(line => mesh(inlay(line.map(([x, y]) => [side * x, y] as const), 0.0075, 0.008, { bend: { x: 0.215, y: 0.42 }, lift: 0.034, steps: 6 }), d.metal)));
  const flower = at(rosette(d, 0.098, { n: 12 }), 0, 0.005, 0.036);
  const waist = mesh(shapes.torus(0.2, 0.019, 5, 26).deleteAttribute("uv"), d.metal, 0, 0.852, -0.006);
  waist.rotation.x = Math.PI / 2; waist.scale.x = 1.18;
  // Its skirt: leaves of jade, and over each gap a petal.
  const skirt = [...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map(i => { const a = i * 0.6; return turned(at(leafOf({ length: 0.34 - Math.abs(i) * 0.014, width: 0.22, broad: 0.46, fold: 0.14, bend: 0.22, over: 1.1, down: true, rows: 8, cols: 4, seed: i, colour: blush(DEEP, SPRING, 0.2) }, d.green), Math.sin(a) * 0.262, 0.835, Math.cos(a) * 0.206 - 0.006), -0.2, a, 0); }),
    ...[-2, -1, 0, 1, 2].map(i => { const a = i * 0.6; return turned(at(petalPlate(d, 0.185, 0.172, 0.018, { bend: { x: 0.17 }, n: 12, edge: 0.005 }), Math.sin(a) * 0.272, 0.85, Math.cos(a) * 0.218 - 0.004), -0.2, a, 0); })];
  // Round its neck young leaves, as a ruff, from a ring of gold.
  const ruff = Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * 0.46; return turned(at(leafOf({ length: 0.185, width: 0.12, broad: 0.46, fold: 0.16, over: 0.24, down: true, rows: 5, cols: 4, seed: i, colour: blush(DEEP, SPRING, 0.2) }, d.green), Math.sin(a) * 0.118, 1.315, 0.02 + Math.cos(a) * 0.112), -1.0 + Math.abs(i - 4) * 0.06, a, 0, ); });
  const ring = mesh(shapes.torus(0.125, 0.012, 4, 24).deleteAttribute("uv"), d.metal, 0, 1.318, 0.018);
  ring.rotation.x = Math.PI / 2 + 0.06;
  const body = group(torso, ...ruff, ring, at(group(breast, ...lines, flower), 0, 1.0, 0.212), waist, ...skirt);
  const arms = SIDES.map(side => {
    const cut: V3 = [0, -0.25, 0.008], fist = hoof(0.043, d.horn, d.metal);
    // Over each shoulder three petals, lapped, from under a sprig in flower.
    const pauldron = group(
      ...([[-0.62, 0], [0.62, 0], [0, 0.016]] as const).map(([a, z], i) => turned(at(petalPlate(d, i === 2 ? 0.25 : 0.22, 0.195, 0.026, { bend: { x: 0.13, y: 0.16 }, n: 14, edge: 0.006 }), 0, 0.085, z), 0.06, 0, a)),
      at(sakura(0.058, d.petals, d.metal, { seed: side + 2, fine: true }), 0, 0.085, 0.042),
      ...SIDES.map(way => turned(at(sprig(0.115, d.green, way), 0, 0.088, 0.024), 0.2, 0, way * 0.95)),
    );
    turned(pauldron, 0.06, side * 0.72, side * 0.12);
    pauldron.position.set(side * 0.06, 0.02, 0.066);
    fist.position.set(0, -0.45, 0.16); fist.rotation.x = -0.7;
    const arm = group(
      tube(fur, [[-side * 0.09, 0.02, 0], [0, -0.03, 0], [0, -0.14, 0.004], cut], [0.08, 0.084, 0.07, 0.05], 10),
      tube(shin, [cut, [0, -0.325, 0.05], [0, -0.405, 0.12]], [0.05, 0.043, 0.042], 7),
      turned(at(carved(d, rounded(mirrored([[0, 0.085], [0.036, 0.05], [0.04, -0.03], [0, -0.085]]), 14), 0.018, { bend: { x: 0.06 }, edge: 0.005 }), 0, -0.322, 0.094), -0.74),
      fist, pauldron,
    );
    arm.position.set(side * 0.31, 1.15, 0.01);
    arm.rotation.z = side * 0.18;
    return arm;
  });
  const [bowArm, shieldArm] = arms;
  const bow = cherryBow(d, -1);
  bow.position.set(0.035, -0.44, 0.2);
  bow.rotation.set(0.05, 0.25, 0.16);
  bowArm.add(bow);
  const guard = group(at(leafShield(d, 0.64, 0.4, 0.05), 0, -0.3, 0), at(rosette(d, 0.085), 0, -0.02, 0.058));
  guard.position.set(0.07, -0.33, 0.21);
  guard.rotation.set(0, 0.32, -0.16);
  shieldArm.add(guard);
  const made = deerHead(d, { scale: 0.68, at: [0, 1.57, 0.06], stage: 3, ears: 0.58, tall: 1.06, thick: 0.044, bloom: 0.112, by: 1, gem: 0.055 });
  const UP = [0, 0.05, 0.04] as const, DOWN = [0, -0.04, 0.12] as const;
  made.look.group.position.set(...UP);
  const front = group(legs, body, ...arms, made.face);
  const scut = addTail(front, pale, 0.15, (t: number) => 0.06 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) + 0.012, [0.02, 0.8, -0.17], -2.2, -0.3, 0, { segments: 8, around: 9, lean: -0.3 });
  finerSkin(front);
  formLife(front, {
    seed: 63, head: made, up: UP, down: DOWN, body, tails: [scut], swordArm: bowArm, shieldArm, weapon: bow,
    lights: [{ at: [0, 1.0, 0.33], colour: ROSE, size: 0.24, base: 0.34 }, { parent: guard, at: [0, -0.02, 0.1], colour: ROSE, size: 0.22, base: 0.28 }],
    more: opening(made.blooms, 0.75),
  });
  return besideForm(front, 1.6);
}

// ------------------------------------------------------------- 4 究極體

/** 年輪: a slice of its heartwood facing +Z, two of its rings light, a blossom where it began. */
function heartwood(d: Dress, r: number) {
  const edge = (k: number, n = 26): V2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [Math.cos(a) * r * k * (1 + 0.045 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7)) + (1 - k) * r * 0.08, Math.sin(a) * r * k * (1 + 0.04 * Math.cos(a * 2 + 0.6)) - (1 - k) * r * 0.06] as const; });
  const pale = new THREE.Color(0xc98248), deep = new THREE.Color(0x6e2c18), c = new THREE.Color();
  const ring = (k: number, w: number) => at(mesh(rim(edge(k, 24), w, w * 0.7, undefined, true), d.light), 0, 0, r * 0.2 + 0.002);
  return group(
    carvedPlate(edge(1), r * 0.2, (x, y, _z, out) => { const t = Math.hypot(x, y) / r; out.copy(c.copy(pale).lerp(deep, t ** 1.5)).multiplyScalar(0.9 + 0.14 * Math.sin(t * 26 + x * 9)); }, d.cherry, { rings: [[0.68, 0.97], [0.54, 1.0], [0.4, 1.0], [0.26, 1.02]], middle: [r * 0.06, -r * 0.05] }),
    ...([[0.86, 0.0046], [0.66, 0.004]] as const).map(([k, w]) => ring(k, w * (r / 0.2))),
    at(rosette(d, r * 0.46), r * 0.06, -r * 0.05, r * 0.21),
    mesh(rim(edge(1.05), r * 0.085, r * 0.16, undefined, true), d.metal),
  );
}

/* 森之守護: a stag behind her, a cherry tree in full flower on its head, its petals falling. */
function buildForestGuardian(): FormPiece {
  const d = dress(), coat = STAG;
  const fur = fox(coat.fur, 1.0), pale = fox(coat.pale, 1.35), shin = fox(coat.leg, 0.45), dusk = fox(coat.dark, 0.8), mane = fox(0xffe6bd, 1.5);
  const neck: V3 = [0.02, 0.98, 0.5];
  /* It stands half turned, its near side to the reader: deep in the chest, high
     at the withers, its flanks drawn up, its legs long and fine. */
  const trunk = [
    tube(fur, [[0, 0.1, 0.26], [0, 0.13, -0.1], [0, 0.09, -0.48], [0, 0.1, -0.74]], [0.37, 0.385, 0.335, 0.28], 14),
    ball(fur, [0, 0.12, 0.3], [0.34, 0.43, 0.32]),
    ...SIDES.map(side => ball(fur, [side * 0.2, 0.04, 0.24], [0.19, 0.36, 0.26])),
    ...SIDES.map(side => ball(fur, [side * 0.18, 0.06, -0.7], [0.22, 0.34, 0.29])),
  ];
  const leg = (x: number, front: boolean) => {
    const z = front ? 0.3 : -0.72;
    return front ? [
      tube(fur, [[x, -0.12, z], [x * 0.96, -0.38, z + 0.02], [x * 0.94, -0.56, z + 0.02]], [0.15, 0.098, 0.074], 9),
      tube(shin, [[x * 0.94, -0.54, z + 0.02], [x * 0.94, -0.76, z + 0.005], [x * 0.94, -0.93, z + 0.03]], [0.076, 0.056, 0.062], 9),
      at(hoof(0.078, d.horn, d.metal), x * 0.94, -1.05, z + 0.05),
    ] : [
      tube(fur, [[x, -0.04, z], [x * 1.06, -0.34, z + 0.12], [x * 1.04, -0.56, z - 0.1]], [0.21, 0.135, 0.078], 11),
      tube(shin, [[x * 1.04, -0.55, z - 0.09], [x * 1.04, -0.78, z - 0.04], [x * 1.04, -0.93, z + 0.0]], [0.08, 0.06, 0.064], 9),
      at(hoof(0.078, d.horn, d.metal), x * 1.04, -1.05, z + 0.02),
    ];
  };
  const spotAt = [onFlank(trunk, -1), onFlank(trunk, 1)];
  const places = [[0.34, -0.1], [0.36, -0.34], [0.33, -0.58], [0.2, 0.0], [0.22, -0.24], [0.2, -0.48], [0.2, -0.72], [0.05, -0.12], [0.06, -0.38], [0.05, -0.62], [-0.08, -0.74], [0.28, 0.2], [0.1, 0.22]] as const;
  // Plum blossoms: rounds of white in its coat, and on the near side some of them flowers, lit.
  const rounds = SIDES.flatMap((side, s) => places.filter((_, i) => s === 0 || i % 3 === 0).map(([y, z], i) => { const { at: p, out } = spotAt[s](y + (hash(i) - 0.5) * 0.04, z); return dapple(pale, p, out, 0.058 + hash(i + 3) * 0.014); }));
  const flowers = ([[0.22, -0.24], [0.33, -0.58], [0.05, -0.12], [0.05, -0.62], [0.36, -0.1]] as const).map(([y, z], i) => {
    const { at: p, out } = spotAt[0](y, z), one = sakura(0.07 + hash(i) * 0.016, d.petals, d.metal, { seed: i, open: 0.96 });
    one.position.set(p[0] + out.x * 0.026, p[1] + out.y * 0.026, p[2] + out.z * 0.026);
    one.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), out);
    return one;
  });
  const trunkAt = group(
    ...trunk, ...rounds, ...flowers,
    tube(dusk, [[0, 0.46, 0.06], [0, 0.46, -0.3], [0, 0.4, -0.78]], [0.05, 0.06, 0.05], 8),
    tube(pale, [[0, -0.2, 0.14], [0, -0.2, -0.2], [0, -0.16, -0.5]], [0.2, 0.19, 0.17], 8),
    ball(pale, [0, 0.1, -0.95], [0.17, 0.22, 0.1]),
    ...[[-0.2, true], [0.2, true], [-0.2, false], [0.2, false]].flatMap(([x, front]) => leg(x as number, front as boolean)),
  );
  // Over its back a cloth of leaves, held by a blossom.
  const over = [0, 1, 2, 3].map(i => { const z = -0.02 - i * 0.15, one = leafOf({ length: 0.42 - i * 0.03, width: 0.24, broad: 0.5, fold: 0.1, over: 0.44, down: true, rows: 8, cols: 4, seed: i, colour: blush(DEEP, SPRING, 0.25) }, d.green); return turned(at(one, -0.12, 0.5, z), 0.5, -Math.PI / 2, 0, ); });
  trunkAt.add(...over);
  trunkAt.rotation.y = 0.78;
  const flesh = [
    tube(fur, [[0.06, 0.3, 0.2], [0.05, 0.62, 0.31], [0.03, 0.95, 0.4]], [0.29, 0.21, 0.165], 12),
    ball(pale, [0.07, 0.04, 0.44], [0.2, 0.34, 0.2]),
    tube(pale, [[0.06, 0.5, 0.44], [0.04, 0.74, 0.44], [0.025, 0.94, 0.5]], [0.15, 0.13, 0.105], 8),
    ...[-2, -1, 0, 1, 2].map(i => lock(mane, [0.04 + i * 0.07, 0.76 - Math.abs(i) * 0.03, 0.44 - Math.abs(i) * 0.05], [0.06 + i * 0.15, 0.3 + Math.abs(i) * 0.05, 0.66 - Math.abs(i) * 0.1], 0.1, [i * 0.02, 0.02, 0.05], 0.03)),
    // (Filled up under its jaw, or the night shows between its ruff and its head.)
    ball(mane, [0.03, 0.86, 0.47], [0.19, 0.12, 0.15]),
    ...[-1, 0, 1].map(i => lock(mane, [0.035 + i * 0.08, 0.9, 0.46 - Math.abs(i) * 0.03], [0.045 + i * 0.16, 0.56 + Math.abs(i) * 0.04, 0.64 - Math.abs(i) * 0.08], 0.095, [i * 0.016, 0.02, 0.04], 0.03)),
  ];
  // Its heart: a slice of the tree it is, framed in gold, petals of wood about it.
  const core = turned(at(group(
    ...[-2, -1, 0, 1, 2].map(i => turned(at(petalPlate(d, 0.27 - Math.abs(i) * 0.02, 0.2, 0.03, { bend: { x: 0.2, y: 0.3 }, n: 18, edge: 0.0085 }), Math.sin(i * 0.62) * 0.1, -Math.cos(i * 0.62) * 0.09, -0.014 - Math.abs(i) * 0.004), 0.12, 0, i * 0.62)),
    heartwood(d, 0.185),
  ), 0.075, 0.12, 0.655), 0.0, 0.08);
  const sashes = SIDES.map(side => vine([[0.075 + side * 0.17, 0.17, 0.64], [0.07 + side * 0.28, 0.33, 0.5], [0.06 + side * 0.31, 0.5, 0.26]], 0.026, d.metal, { segments: 8, around: 5, tip: 0.7 }));
  const wreath = garland(d, a => ({ at: [0.06 + Math.sin(a) * 0.37, 0.41 - Math.cos(a) * 0.1, 0.3 + Math.cos(a) * 0.38], out: [Math.sin(a), 0.2, Math.cos(a)] }), 8, 0.1, 1.35);
  const body = group(trunkAt, ...flesh, core, ...sashes, ...wreath);
  const made = deerHead(d, { scale: 0.78, at: neck, stage: 4, ears: 0.62, coat, tall: 1.16, thick: 0.058, bloom: 0.17, by: 0, gem: 0.066 });
  const UP = [0, 0.08, 0.04] as const, DOWN = [0, -0.08, 0.12] as const;
  made.look.group.position.set(...UP);
  const front = group(body, made.face);
  const scut = addTail(trunkAt, pale, 0.3, (t: number) => 0.1 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) + 0.014, [0, 0.26, -1.0], -0.5, -0.4, 0, { segments: 9, around: 10, lean: -0.7 });
  finerSkin(front);
  const open = opening(made.blooms, 0.8);
  formLife(front, {
    seed: 67, head: made, up: UP, down: DOWN, body, tails: [scut],
    lights: [
      { at: [0.085, 0.11, 0.78], colour: 0xffc0d6, size: 0.5, base: 0.28 },
    ],
    more: piece => {
      const bloom = open(piece), petals = new Motes(piece, front, 14, sakuraPetal(0.07, d.petals).geometry, d.petals);
      return f => {
        bloom(f);
        // Now and then a petal comes off the tree and turns as it falls, down to its hooves and no further.
        petals.show();
        for (let i = 0; i < 14; i += 1) {
          const u = (f.t * 0.06 + hash(i)) % 1, x = (hash(i + 5) - 0.5) * 1.5;
          petals.set(i, x + Math.sin(u * 9 + i) * 0.12, 2.0 - u * 2.9, 0.3 + hash(i + 2) * 0.35, Math.min(1, Math.sin(u * Math.PI) * 2.2), u * 7 + i, u * 5, i);
        }
      };
    },
  });
  // A little smaller than the others: its tree stays under the date on the home.
  return behindForm(front, 1.88);
}

export const FAWN_FORMS: Record<1 | 2 | 3 | 4, () => FormPiece> = { 1: buildYoung, 2: buildCrowned, 3: buildForestKnight, 4: buildForestGuardian };
