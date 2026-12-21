import { describe, expect, it, vi } from "vitest";

/* /ja is the landing in Japanese; /anything-else is nowhere. A production
   build does not keep that rule from dynamicParams alone (2026-12-21). */

vi.mock("../app/(public)/page", () => ({ default: () => null, viewport: {} }));

import HomeAtItsAddress, { generateMetadata } from "@/app/(public)/[home]/page";
import { HOME_ADDRESSES } from "@/lib/i18n/firstVisit";

const at = (home: string) => ({ params: Promise.resolve({ home }) });

describe("the landing's addresses", () => {
  it("opens each language's own", async () => {
    for (const address of Object.values(HOME_ADDRESSES)) {
      await expect(HomeAtItsAddress(at(address.slice(1)))).resolves.toBeTruthy();
      await expect(generateMetadata(at(address.slice(1)))).resolves.toHaveProperty("alternates.canonical");
    }
  });

  it("is not found anywhere else", async () => {
    for (const home of ["xx", "japanese", "wp-login", "JA"]) {
      await expect(HomeAtItsAddress(at(home))).rejects.toThrow(/404/);
      await expect(generateMetadata(at(home))).rejects.toThrow(/404/);
    }
  });
});
