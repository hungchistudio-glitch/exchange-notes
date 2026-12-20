import { readFileSync } from "node:fs";

import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { elementOf } from "@/lib/shop/elements";
import { buildCreature } from "@/lib/yumi3d/outfit";

/* =========================================================
   A form is cheap to copy (2026-12-19, 點下進化先凍住)

   Object3D.copy copies userData through JSON, and JSON writes out every
   Object3D it meets whole. `grows`, `talks` (keepsakes.ts) and the goldfish's
   `silk` named a body's parts, so each copy of a young form wrote 1–3 MB of
   text: the evolution studio copies both forms for its mirror, about 350 ms
   on a phone right after the tap. What only the object holds is `heldHere`.
   ========================================================= */

const ids = [...readFileSync("lib/shop/elements.ts", "utf8").matchAll(/^\s*"([a-z0-9-]+)": "(?:fire|water|grass|wood|stone|divine)"/gm)]
  .map(match => match[1])
  .filter(id => elementOf(id));

const copied = (root: THREE.Object3D) => {
  let chars = 0;
  root.traverse(object => { chars += JSON.stringify(object.userData)?.length ?? 0; });
  return chars;
};

describe("a form's copy", () => {
  it("knows every pet that evolves", () => {
    expect(ids.length).toBeGreaterThanOrEqual(19);
  });

  it("copies under 20 kB of userData for every form of every pet", () => {
    const heavy: string[] = [];
    for (const id of ids) for (const stage of [0, 1, 2, 3, 4]) {
      const form = buildCreature(id, stage);
      if (!form) continue;
      const chars = copied(form);
      if (chars > 20_000) heavy.push(`${id}@${stage}: ${chars}`);
    }
    expect(heavy).toEqual([]);
  }, 240_000);

  it("keeps what grows on the form itself, and gives a copy none of it", () => {
    const form = buildCreature("hatch-forest-fawn", 0)!;
    let held: { keep?: unknown } | undefined;
    form.traverse(object => { held ??= object.userData.grows as { keep?: unknown } | undefined; });
    expect(typeof held?.keep).toBe("function");
    const copy = form.clone();
    let carried = 0;
    copy.traverse(object => { if (object.userData.grows || object.userData.talks) carried += 1; });
    expect(carried).toBe(0);
  });
});
