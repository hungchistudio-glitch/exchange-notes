import { readdirSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CARE_PICTURES, keepCarePictures } from "@/lib/shop/carePictures";

/* The day's small thing is settled with no signal too, so its pictures are on the phone before (2027-01-01). */

const worker = (controller: object | null) => Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { controller } });
afterEach(() => { vi.unstubAllGlobals(); Reflect.deleteProperty(navigator, "serviceWorker"); });

describe("the pictures of the day's small thing", () => {
  it("are all of them, and no others", () => {
    expect([...CARE_PICTURES].map(name => `${name}.webp`).sort()).toEqual(readdirSync("public/pet-care").filter(name => name.endsWith(".webp")).sort());
  });

  it("are asked for once, and only where the worker is there to keep them", () => {
    const fetched = vi.fn(async () => new Response());
    vi.stubGlobal("fetch", fetched);
    worker(null);
    keepCarePictures();
    expect(fetched).not.toHaveBeenCalled();
    worker({});
    keepCarePictures();
    keepCarePictures();
    expect(fetched).toHaveBeenCalledTimes(CARE_PICTURES.length);
  });
});
