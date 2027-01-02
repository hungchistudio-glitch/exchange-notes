import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { cuesOf } from "@/components/family/show/cues";
import { roomFor } from "@/components/family/show/room";
import { stillSight } from "@/components/family/show/scenes";
import { shopItem, type ShopSlot } from "@/lib/shop/catalog";
import { COMPANION_ITEMS, HATCHLING_ITEMS, isLittleOne } from "@/lib/shop/companionCollection";
import { constellationIds, constellationOf, foundConstellations, STARS_AT } from "@/lib/shop/constellations";
import { MOVES } from "@/lib/shop/petCare";
import { songWords } from "@/lib/shop/songWords";
import type { VocabularyItem } from "@/lib/types/app";
import { createOutfitRig } from "@/lib/yumi3d/outfit";
import { loadAllSouls } from "@/lib/yumi3d/souls/registry";
import { BEATS, SHOW_SECONDS, showAt, WAITS, type Show, type ShowPose, type Stance } from "@/lib/yumi3d/souls/shows";
import { Piece, Soul } from "@/lib/yumi3d/souls/soul";
import { tellSouls } from "@/lib/yumi3d/souls/world";

/* The bond's seven, each played out (Chi, 2027-01-01: 照推薦的做, 1A 2A 3B
   4A 5A 6A 7A): in every pet and form they begin and end where it is worn,
   one at a time, and leave nothing behind. */

afterEach(() => { vi.restoreAllMocks(); tellSouls({ grown: {} }); });
beforeAll(() => loadAllSouls());

const SHOWS = Object.keys(SHOW_SECONDS) as Show[];
const PETS = [...COMPANION_ITEMS, ...HATCHLING_ITEMS].map(item => item.id).filter(isLittleOne);

function canvas() {
  const gradient = { addColorStop() {} };
  const context: Record<string | symbol, unknown> = new Proxy({}, {
    get: (_target, name) => name === "createRadialGradient" || name === "createLinearGradient" ? () => gradient
      : name === "getImageData" || name === "createImageData" ? () => ({ data: new Uint8ClampedArray(4) })
        : name === "measureText" ? () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }) : () => {},
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
}
function stand(...ids: string[]) {
  const parts = { model: new THREE.Group(), eyeGroup: new THREE.Group(), lookGroup: new THREE.Group(), pupil: new THREE.Mesh(), shellMaterial: new THREE.MeshPhysicalMaterial() };
  const her = new THREE.Group();
  parts.eyeGroup.add(parts.lookGroup);
  her.add(parts.model, parts.eyeGroup);
  const rig = createOutfitRig(parts);
  rig.apply(Object.fromEntries(ids.map(id => [shopItem(id)!.slot as ShopSlot, id])));
  const run = (seconds: number) => { for (let n = 0; n < seconds * 30; n += 1) rig.sync(1 / 30, false); };
  return { her, rig, run, over: () => { rig.dispose(); parts.shellMaterial.dispose(); } };
}
/** Every part as built, in the world, and whether it is there to be seen. */
function built(her: THREE.Object3D) {
  her.updateMatrixWorld(true);
  const places: number[] = [];
  const visit = (child: THREE.Object3D) => {
    if (child instanceof THREE.Sprite || child.name.startsWith("life-")) return;
    if (child instanceof THREE.Mesh) places.push(child.visible ? 1 : 0, ...child.matrixWorld.elements);
    child.children.forEach(visit);
  };
  visit(her);
  return places;
}
const apart = (a: number[], b: number[]) => a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i])), a.length === b.length ? 0 : Infinity);

describe("the seven, played out", () => {
  it("are the seven the bond teaches", () => {
    expect([...SHOWS].sort()).toEqual([...MOVES].sort());
  });
  it("each begins and ends where it is worn, looking at nobody else, and never throws it about", () => {
    const pose = {} as ShowPose;
    for (const stance of ["feet", "lying", "hung"] as Stance[]) for (const show of SHOWS) {
      for (const s of [0, SHOW_SECONDS[show]]) {
        showAt(show, s, 3.3, pose, stance);
        const at = `${show} ${stance} at ${s}`;
        expect(pose.on, at).toBeLessThan(0.01);
        for (const turned of [pose.rx, pose.ry, pose.rz]) expect(Math.abs(Math.sin(turned / 2)), at).toBeLessThan(0.03);
        expect(Math.hypot(pose.x, pose.y, pose.z) + Math.abs(pose.lie) + Math.abs(pose.tall - 1), at).toBeLessThan(0.05);
        for (const still of [pose.hand, pose.far, pose.hind, pose.wing, pose.face, pose.her, pose.hole, pose.wink]) expect(Math.abs(still), at).toBeLessThan(0.05);
      }
      let last: ShowPose | null = null;
      for (let s = 0; s <= SHOW_SECONDS[show]; s += 1 / 60) {
        showAt(show, s, s, pose, stance);
        expect(Object.values(pose).every(Number.isFinite), show).toBe(true);
        // No jerk: nothing of it goes further in a sixtieth of a second than a quick leap does.
        if (last) for (const key of ["on", "x", "y", "z", "lie", "tall", "hand", "far", "face", "her"] as const) expect(Math.abs(pose[key] - last[key]), `${show}: ${key} at ${s.toFixed(2)}`).toBeLessThan(0.2);
        last = { ...pose };
      }
    }
  });
  it("is heard in the order it is seen, and only while it lasts", () => {
    for (const show of SHOWS) for (const id of PETS) {
      const times = cuesOf(show, id).map(([at]) => at);
      expect(times, `${show} ${id}`).toEqual([...times].sort((a, b) => a - b));
      for (const at of times) { expect(at).toBeGreaterThanOrEqual(0); expect(at).toBeLessThan(SHOW_SECONDS[show]); }
      // The hand is heard as it is taken; every other has something of its own.
      if (show !== "hand") expect(times.length, show).toBeGreaterThan(0);
    }
    expect(cuesOf("sing", "pal-fox")).toHaveLength(BEATS);
  });
  it("has room for it on a phone in Safari, on one from the Home Screen and on a computer", () => {
    for (const [W, H] of [[320, 568], [390, 664], [390, 797], [1280, 800]]) for (const move of MOVES) {
      const room = roomFor(move, W, H);
      expect(room.x - room.w, move).toBeGreaterThanOrEqual(0);
      expect(room.x + room.w, move).toBeLessThanOrEqual(W);
      expect(room.y - room.h, move).toBeGreaterThanOrEqual(0);
      // Over the strip at the foot.
      expect(room.y + room.h, move).toBeLessThan(H - 64);
    }
  });
  it("where nothing may move, is one picture of the moment that says it all", () => {
    for (const show of SHOWS) {
      const { s, waited, now } = stillSight(show, 200, 300, 90);
      expect(s).toBeGreaterThan(0);
      expect(s).toBeLessThan(SHOW_SECONDS[show]);
      expect(waited > 0, show).toBe(show in WAITS && waited > 0);
      expect(now).toMatchObject({ x: 200 });
    }
  });
});

describe("on each pet", () => {
  for (const stage of [0, 1, 2, 3, 4]) it(`form ${stage}: comes forward, plays it, and is as it was`, () => {
    canvas();
    tellSouls({ grown: Object.fromEntries(PETS.map(id => [id, stage])) });
    for (const [n, id] of PETS.entries()) {
      const { rig, her, run, over } = stand(id);
      rig.sync(1 / 60, true);
      const before = built(her);
      run(0.3);
      // Two of the seven each, so that every one of them is met by someone in every form.
      for (const show of [SHOWS[n % 7], SHOWS[(n + 3) % 7]]) {
        expect(rig.play(id, show), `${id}: ${show}`).toBe(true);
        // One move is over before the next: no second, and nothing small over it.
        expect(rig.play(id, "stars")).toBe(false);
        run(1);
        const sight = rig.sight(id)!;
        expect(sight.standing.show, id).toBe(show);
        expect(sight.standing.on, id).toBeGreaterThan(0.99);
        // In front of her; in the flip it has gone round behind, to come through her.
        expect(Math.sign(sight.standing.middle.z), id).toBe(show === "flip" ? -1 : 1);
        expect(Math.max(sight.standing.half.x, sight.standing.half.y), id).toBeGreaterThan(0.6);
        expect(built(her).every(Number.isFinite), id).toBe(true);
        run(SHOW_SECONDS[show] + (WAITS[show]?.most ?? 0));
        expect(rig.sight(id), `${id} is still at ${show}`).toBeNull();
      }
      // Stopped in the middle, by the reader and then by a page that may not move.
      rig.play(id, "flip");
      run(1.4);
      rig.guide(id, { end: true });
      run(0.6);
      expect(rig.sight(id), id).toBeNull();
      rig.play(id, "watch");
      run(1.2);
      rig.sync(1 / 60, true);
      expect(apart(built(her), before), `${id} did not go back`).toBeLessThan(1e-3);
      over();
    }
  }, 120_000);

  it("has a hand or a wing to hold out", () => {
    canvas();
    const point = new THREE.Vector3(), without: string[] = [];
    for (const stage of [0, 4]) {
      tellSouls({ grown: Object.fromEntries(PETS.map(id => [id, stage])) });
      for (const id of PETS) {
        const { rig, run, over } = stand(id);
        rig.play(id, "hand");
        run(1.3);
        const { limbs } = rig.sight(id)!;
        if (!limbs.tipOf("hand", point) && !limbs.tipOf("wing", point)) without.push(`${id}@${stage}`);
        over();
      }
    }
    // Who has neither (the snail) touches with its side, and the ring of light is there.
    expect(without.filter(one => one.endsWith("@4"))).toEqual(["pal-snail@4"]);
  }, 60_000);
});

describe("its habits", () => {
  it("none begins while it performs, and what it was in the middle of is soon over", () => {
    for (const [id, every, lasts] of [[3, 9, 4], [5, 3, 1]] as const) {
      let now = -1, onStage = false;
      const body = new THREE.Group(), whole = new THREE.Group(), her = new THREE.Group();
      body.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)));
      whole.add(body);
      her.add(whole);
      body.userData.talks = {};
      const soul = new Soul(new Piece("pal-test", [whole]), () => f => { now = f.act(id, every, lasts); onStage = f.onStage; });
      const around = { world: { rain: 0, snow: 0, moon: 0, hour: 12, study: 0, word: null, tongues: {}, egg: 0, eggTone: null, eggVoice: null, grown: {} }, look: null, cloth: null, eye: { pupil: 1 }, tones: [], friend: () => null, friendOf: () => null } as unknown as Parameters<Soul["update"]>[3];
      let t = 0;
      const step = () => { t += 1 / 30; soul.update(t, 1 / 30, 0, around); };
      // Up to the middle of one.
      for (let n = 0; n < 3_000 && !(now > 0.3 && now < 0.5); n += 1) step();
      expect(now).toBeGreaterThan(0.3);
      expect(soul.play("sing", her)).toBe(true);
      let begun = 0, last = now, busy = 0;
      for (let n = 0; n < SHOW_SECONDS.sing * 30 - 2; n += 1) { step(); expect(onStage).toBe(true); if (now >= 0) busy += 1; if (now >= 0 && last < 0) begun += 1; last = now; }
      expect(begun).toBe(0);
      expect(busy / 30).toBeLessThan(lasts * 0.4);
      // And then it has them again.
      let again = false;
      for (let n = 0; n < every * 2 * 30; n += 1) { step(); again ||= now >= 0; }
      expect(again).toBe(true);
    }
  });
});

describe("the two that wait", () => {
  it("the hand is out until somebody takes it, and goes down when it is let go", () => {
    canvas();
    const { rig, run, over } = stand("pal-fox");
    rig.play("pal-fox", "hand");
    run(WAITS.hand!.at + 1);
    expect(rig.sight("pal-fox")).toMatchObject({ waiting: true, touchedAt: -1 });
    rig.guide("pal-fox", { lift: 0.5 });
    run(2);
    // Held as long as it is held.
    expect(rig.sight("pal-fox")).toMatchObject({ waiting: true, touching: true });
    expect(rig.sight("pal-fox")!.touchedAt).toBeGreaterThan(0.9);
    rig.guide("pal-fox", { lift: null });
    run(0.2);
    expect(rig.sight("pal-fox")!.waiting).toBe(false);
    run(SHOW_SECONDS.hand);
    expect(rig.sight("pal-fox")).toBeNull();
    over();
  });
  it("nobody comes: it shakes by itself, and the sleeper gets up", () => {
    canvas();
    const { rig, run, over } = stand("pal-fox");
    rig.play("pal-fox", "hand");
    run(SHOW_SECONDS.hand + WAITS.hand!.most + 1);
    expect(rig.sight("pal-fox")).toBeNull();
    expect(rig.play("pal-fox", "doze")).toBe(true);
    run(WAITS.doze!.at + 0.5);
    expect(rig.sight("pal-fox")!.waiting).toBe(true);
    run(WAITS.doze!.most + SHOW_SECONDS.doze);
    expect(rig.sight("pal-fox")).toBeNull();
    over();
  });
  it("the sleeper is caught by one touch, and not before it is asleep", () => {
    canvas();
    const { rig, run, over } = stand("hatch-forest-fawn");
    rig.play("hatch-forest-fawn", "doze");
    run(1);
    rig.guide("hatch-forest-fawn", { lift: 0 });
    rig.guide("hatch-forest-fawn", { lift: null });
    run(WAITS.doze!.at - 1 + 0.5);
    expect(rig.sight("hatch-forest-fawn")).toMatchObject({ waiting: true, touchedAt: -1 });
    rig.guide("hatch-forest-fawn", { lift: 0 });
    rig.guide("hatch-forest-fawn", { lift: null });
    run(0.1);
    expect(rig.sight("hatch-forest-fawn")!.waiting).toBe(false);
    expect(rig.sight("hatch-forest-fawn")!.touchedAt).toBeGreaterThan(0);
    over();
  });
});

describe("what only holds it on her", () => {
  /** How big a part is on the screen, whatever it hangs in. */
  const size = (part: THREE.Object3D) => { part.updateWorldMatrix(true, false); return part.visible ? part.getWorldScale(new THREE.Vector3()).length() : 0; };
  for (const [id, mark] of [["hatch-forest-fawn", "holdsOn"], ["pal-goldfish", "holdsUp"], ["hatch-phoenix", "holdsOn"], ["pal-fox", "wound"]] as const) it(`${id}'s is not taken along, and is there again after`, () => {
    canvas();
    tellSouls({ grown: { [id]: 1 } });
    const { rig, her, run, over } = stand(id);
    const marked: THREE.Object3D[] = [];
    her.traverse(child => { if (child.userData[mark] === true) marked.push(child); });
    expect(marked.length).toBeGreaterThan(0);
    run(0.3);
    const worn = marked.map(size);
    rig.play(id, "spin");
    run(1.5);
    for (const [i, part] of marked.entries()) expect(size(part)).toBeLessThan(worn[i] * 0.05);
    run(SHOW_SECONDS.spin);
    for (const [i, part] of marked.entries()) expect(size(part) / worn[i]).toBeCloseTo(1, 1);
    over();
  });
  it("the others she wears make room meanwhile, and come back", () => {
    canvas();
    tellSouls({ grown: { "pal-fox": 4, "hatch-dragon": 4 } });
    const pair = ["pal-fox", PETS.find(id => id !== "pal-fox" && shopItem(id)!.slot !== shopItem("pal-fox")!.slot)!];
    tellSouls({ grown: Object.fromEntries(pair.map(id => [id, 4])) });
    const { rig, her, run, over } = stand(...pair);
    rig.sync(1 / 60, true);
    const before = built(her);
    rig.play("pal-fox", "spin");
    run(1.5);
    expect(rig.sight(pair[1])).toBeNull();
    run(SHOW_SECONDS.spin + 3);
    rig.sync(1 / 60, true);
    expect(apart(built(her), before)).toBeLessThan(1e-3);
    over();
  });
});

describe("a constellation for each", () => {
  it("every little one has its own, whole and inside its square", () => {
    expect([...constellationIds()].sort()).toEqual([...PETS].sort());
    const shapes = new Set<string>();
    for (const id of PETS) {
      const { stars, lines, bright } = constellationOf(id)!;
      expect(stars[bright], id).toBeDefined();
      for (const [x, y] of stars) expect(Math.max(Math.abs(x), Math.abs(y)), id).toBeLessThanOrEqual(1);
      for (const run of lines) { expect(run.length, id).toBeGreaterThan(1); for (const at of run) expect(stars[at], `${id}: star ${at}`).toBeDefined(); }
      // Few enough to be told from each other, and none on another.
      expect(stars.length, id).toBeGreaterThan(6);
      for (const [i, a] of stars.entries()) for (const b of stars.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1]), id).toBeGreaterThan(0.1);
      shapes.add(JSON.stringify(stars));
    }
    expect(shapes.size).toBe(PETS.length);
    expect(constellationOf("bagel")).toBeNull();
  });
  it("is found by whoever has come as far as its last move", () => {
    expect(foundConstellations({ "pal-fox": STARS_AT, "pal-bat": STARS_AT - 1, "hatch-dragon": STARS_AT + 50, nobody: 999 })).toEqual(expect.arrayContaining(["pal-fox", "hatch-dragon"]));
    expect(foundConstellations({ "pal-bat": STARS_AT - 1, nobody: 999 })).toEqual([]);
  });
});

describe("the words it sings", () => {
  const kept = (...words: string[]) => words.map((word, i) => ({ id: `w${i}`, word, translation: `${word}, in English`, word_language: "es", translation_language: "en", created_at: `2026-12-${String(i + 1).padStart(2, "0")}T00:00:00Z` }) as unknown as VocabularyItem);
  it("are the reader's own, each once, and none too long for its note", () => {
    const words = songWords(kept("casa", "Casa", "sol", "un desarrollo extraordinario", "luna"), "es", "en", BEATS, () => 0.4);
    expect(words).toHaveLength(BEATS);
    const texts = words.map(word => word.text);
    for (const own of ["sol", "luna"]) expect(texts).toContain(own);
    // Too few for the whole of it, and it goes on from the top, in the same order.
    const once = new Set(texts.map(text => text.toLowerCase())).size;
    expect(once).toBeGreaterThan(3);
    texts.forEach((text, i) => expect(text).toBe(texts[i % once]));
    expect(texts.some(text => text.startsWith("un desarrollo"))).toBe(false);
    for (const word of words) expect(word.lang).toBe("es");
  });
  it("are a few to begin with where nothing is kept yet, in each of the seven", () => {
    for (const learning of ["en", "zh-TW", "es", "fr", "it", "ja", "ko"] as const) {
      const words = songWords([], learning, "en", BEATS);
      expect(words, learning).toHaveLength(BEATS);
      for (const word of words) { expect(word.lang).toBe(learning); expect(word.text.trim()).not.toBe(""); }
    }
  });
});
