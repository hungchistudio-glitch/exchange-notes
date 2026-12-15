import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";

import { HATCHLING_ITEMS } from "@/lib/shop/companionCollection";
import { MYTHIC_ITEMS } from "@/lib/shop/mythicCollection";
import { NIGHTSCALE_ITEMS } from "@/lib/shop/nightscaleCollection";
import { sealedPicture } from "@/lib/shop/pictures";
import { STARWEAVER_ITEMS } from "@/lib/shop/starweaverCollection";

/* =========================================================
   The outlines of what is not won yet (Chi, 2026-12-15: 商店頁很卡)

   A sealed piece shows its outline and nothing else. It was its own picture
   blacked, turned pale and haloed by a CSS filter, eighty-two of them, each
   worked out again every time a strip of the page was painted: in Safari's
   engine the shelves of sealed pieces were the slowest of the shop to
   scroll. Now each outline is a small picture of its own, with the halo and
   the faintness in it (and the piece itself is no longer sent to a reader
   who has not won it). Written by

     UPDATE_SEALED=1 npx vitest run tests/shopSealedPictures.test.ts

   after a piece's own picture changes.
   ========================================================= */

const THUMBS = join(process.cwd(), "public/shop-thumbs");
const DIR = join(THUMBS, "sealed");
const SIZE = 256;
/** A card's picture is about this many CSS px across, which the halo was measured in. */
const SHOWN = 104;

type Look = { grey: number; opacity: number; halo?: readonly [number, number, number] };
const VAULT: Look = { grey: 209, opacity: 0.32, halo: [0xe3, 0xc2, 0x7c] };
const RELIC: Look = { grey: 219, opacity: 0.3, halo: [0x9f, 0xdb, 0xe6] };
const NIGHTSCALE: Look = { grey: 214, opacity: 0.3, halo: [0xe0, 0xbd, 0x6a] };
const ALL: ReadonlyArray<{ name: string; id: string; look: Look }> = [
  ...MYTHIC_ITEMS.map(({ id }) => ({ name: id, id, look: VAULT })),
  ...STARWEAVER_ITEMS.map(({ id }) => ({ name: id, id, look: RELIC })),
  ...NIGHTSCALE_ITEMS.map(({ id }) => ({ name: id, id, look: NIGHTSCALE })),
  ...HATCHLING_ITEMS.flatMap(({ id }) => [
    { name: id, id, look: { grey: 0, opacity: 0.22 } },
    { name: `${id}-night`, id, look: { grey: 230, opacity: 0.26 } },
  ]),
];

const alphaOf = (id: string) => sharp(join(THUMBS, `${id}.webp`)).resize(SIZE, SIZE).ensureAlpha().extractChannel(3).raw().toBuffer();

async function outline(id: string, { grey, opacity, halo }: Look) {
  const shape = await alphaOf(id);
  // drop-shadow(0 0 5px): a blur whose deviation is half of that.
  const soft = halo ? await sharp(shape, { raw: { width: SIZE, height: SIZE, channels: 1 } }).blur((2.5 * SIZE) / SHOWN).extractChannel(0).raw().toBuffer() : null;
  const out = Buffer.alloc(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const a = shape[i] / 255, b = soft ? (soft[i] / 255) * (0x88 / 255) * (1 - a) : 0, whole = a + b;
    for (let c = 0; c < 3; c += 1) out[i * 4 + c] = whole ? Math.round((grey * a + (halo?.[c] ?? 0) * b) / whole) : grey;
    out[i * 4 + 3] = Math.round(whole * opacity * 255);
  }
  return sharp(out, { raw: { width: SIZE, height: SIZE, channels: 4 } }).webp({ quality: 60, alphaQuality: 90, effort: 6 }).toBuffer();
}

beforeAll(async () => {
  if (process.env.UPDATE_SEALED !== "1") return;
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(DIR, { recursive: true });
  for (const { name, id, look } of ALL) writeFileSync(join(DIR, `${name}.webp`), await outline(id, look));
}, 120_000);

describe("a sealed piece's outline", () => {
  it("is there for everything that can be sealed, and small", () => {
    expect(readdirSync(DIR).sort()).toEqual(ALL.map(one => `${one.name}.webp`).sort());
    for (const { name } of ALL) expect(statSync(join(DIR, `${name}.webp`)).size, name).toBeLessThan(9_000);
    expect(sealedPicture("hatch-fox")).toMatch(/^\/shop-thumbs\/sealed\/hatch-fox\.webp\?v=\d+$/);
    expect(sealedPicture("hatch-fox", true)).toMatch(/\/hatch-fox-night\.webp/);
  });

  it("is its piece's own (else: UPDATE_SEALED=1 npx vitest run tests/shopSealedPictures.test.ts)", async () => {
    const stale: string[] = [];
    for (const { name, id, look } of ALL) {
      const shape = await alphaOf(id);
      const { data } = await sharp(readFileSync(join(DIR, `${name}.webp`))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let off = 0, seen = 0;
      for (let i = 0; i < SIZE * SIZE; i += 1) {
        if (shape[i] !== 255 && shape[i] !== 0) continue;
        if (shape[i] === 255) { seen += 1; if (Math.abs(data[i * 4 + 3] - look.opacity * 255) > 14) off += 1; }
        else if (data[i * 4 + 3] > look.opacity * 255 * 0.62) off += 1;
      }
      if (!seen || off / seen > 0.05) stale.push(name);
    }
    expect(stale).toEqual([]);
  }, 120_000);
});
