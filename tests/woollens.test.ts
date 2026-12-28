// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { JOURNEY_GIFT_PIECE } from "@/lib/journey/gift";
import { SHOP_ITEMS, type YumiOutfit } from "@/lib/shop/catalog";
import { HATCHLING_ITEMS } from "@/lib/shop/companionCollection";
import { elementalIds } from "@/lib/shop/elements";
import type { GrowthStage } from "@/lib/shop/growth";
import { MYTHIC_ITEMS } from "@/lib/shop/mythicCollection";
import { NIGHTSCALE_ITEMS } from "@/lib/shop/nightscaleCollection";
import { STARWEAVER_ITEMS } from "@/lib/shop/starweaverCollection";
import { buildYumiActor } from "@/lib/yumi3d/actor";
import { createOutfitRig } from "@/lib/yumi3d/outfit";
import type { PictureKind } from "@/lib/yumi3d/realism/elsewhere";
import type { Making } from "@/lib/yumi3d/realism/making";
import { coversOf, picturesFor } from "@/lib/yumi3d/realism/woollens";
import { guestsFor, loadSkin } from "@/lib/yumi3d/skin/baked";
import FILES from "@/lib/yumi3d/skin/baked.json";
import { loadAllSouls } from "@/lib/yumi3d/souls/registry";
import { tellSouls } from "@/lib/yumi3d/souls/world";

/* Which pictures of wool, felt and feathers a piece is covered with is written
   down by its name (lib/yumi3d/realism/woollens.ts), so that they can be
   painted off the page before her scene's own code has come. This puts every
   piece there is on her, at every size it grows to, and looks at which ones
   are really there. One left out comes late: a beret a second after it had
   (2026-12-28). */

/** Every picture there is so far, by its own points. */
const { painted } = vi.hoisted(() => ({ painted: new Map<unknown, string>() }));
vi.mock("@/lib/yumi3d/realism/elsewhere", async importOriginal => {
  const real = await importOriginal<typeof import("@/lib/yumi3d/realism/elsewhere")>();
  return {
    ...real,
    pictureOf: function* (kind: PictureKind, here: () => Generator<undefined, unknown, void>): Making<unknown> {
      const made = yield* real.pictureOf(kind, here as never);
      painted.set(made.data, kind);
      return made;
    },
  };
});

const PETS = new Set(elementalIds());
const PIECES = [...SHOP_ITEMS, ...MYTHIC_ITEMS, ...STARWEAVER_ITEMS, ...NIGHTSCALE_ITEMS, ...HATCHLING_ITEMS, JOURNEY_GIFT_PIECE].filter(item => item.slot !== "material");

beforeAll(async () => {
  vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync(`public${String(url).split("?")[0]}`)));
  await loadAllSouls();
  await guestsFor(Object.keys(FILES).filter(name => name.startsWith("guest-")).map(name => name.slice(6, -2)));
}, 60_000);

/** The pictures anything on her is drawn with. */
function covering(her: THREE.Object3D) {
  const kinds: string[] = [];
  her.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    for (const material of [child.material as THREE.ShaderMaterial].flat()) {
      // What is spun brings its picture only as it is compiled (yarn.ts).
      const shader = { uniforms: { ...material.uniforms }, defines: {}, vertexShader: "", fragmentShader: "" };
      material.onBeforeCompile(shader as never, null as never);
      for (const { value } of Object.values(shader.uniforms)) if (value instanceof THREE.DataTexture && painted.has(value.image.data)) kinds.push(painted.get(value.image.data)!);
    }
  });
  return kinds;
}

describe("the pictures a piece is covered with", () => {
  it("are those written down for it", async () => {
    // A page's canvas that takes everything and draws nothing.
    const nothing: unknown = new Proxy(() => nothing, { get: (_, key) => (key === "data" ? new Uint8ClampedArray(4 * 512 * 512) : key === "width" ? 10 : nothing), set: () => true, apply: () => nothing });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => nothing) as never);
    const wrong: Record<string, unknown> = {};
    for (const { id, slot } of PIECES) {
      const found = new Set<string>();
      for (const grown of (PETS.has(id) ? [0, 1, 2, 3, 4] : [0]) as GrowthStage[]) {
        if (PETS.has(id)) await loadSkin(id, grown);
        tellSouls({ grown: { [id]: grown } });
        const actor = buildYumiActor(), her = new THREE.Group().add(actor.model), rig = createOutfitRig(actor);
        rig.apply({ [slot]: id } as YumiOutfit);
        for (const kind of covering(her)) found.add(kind);
        rig.dispose();
      }
      const on = [...found].sort(), written = coversOf([id]).sort();
      if (on.join() !== written.join()) wrong[id] = { on, written };
    }
    expect(wrong).toEqual({});
    expect(new Set(painted.values()).size).toBe(8);
  }, 240_000);

  it("are each wanted once, whoever asks, and nobody waits where nothing can paint them", () => {
    expect(coversOf(["beret", null, "espresso-fedora", undefined, "croissant"])).toEqual(["felt", "stray", "fur"]);
    expect(coversOf([])).toEqual([]);
    expect(picturesFor(["croissant"])).toBeNull();
    // No worker here: they are painted when a making comes to them.
    expect(picturesFor(["beret"])).toBeNull();
  });
});
