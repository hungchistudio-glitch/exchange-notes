import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import en from "@/lib/i18n/en";
import es from "@/lib/i18n/es";
import fr from "@/lib/i18n/fr";
import it_ from "@/lib/i18n/it";
import ja from "@/lib/i18n/ja";
import ko from "@/lib/i18n/ko";
import zh from "@/lib/i18n/zh-TW";

/*
 * Each main page names itself in the tab, in the reader's language (Chi,
 * 2026-12-09: 分頁標題在地化): "<name> · Exchange Notes" through the root
 * layout's template. Every signed-in page used to be "Exchange Notes", and
 * the games' "Yumi's games" stayed English in every language.
 */
const ROUTES: Record<string, string> = {
  "app/(protected)/review/layout.tsx": "navigation.review",
  "app/(protected)/review/sort/page.tsx": "quickSort.title",
  "app/(protected)/discover/layout.tsx": "navigation.discover",
  "app/(protected)/friends/layout.tsx": "navigation.friends",
  "app/(protected)/profile/layout.tsx": "navigation.settings",
  "app/(protected)/vocabulary/layout.tsx": "navigation.vocabulary",
  "app/(protected)/pronunciation/layout.tsx": "navigation.pronunciation",
  "app/(protected)/notes/page.tsx": "navigation.notes",
  "app/(protected)/messages/page.tsx": "navigation.messages",
  "app/(protected)/listen/page.tsx": "listen.title",
  "app/(protected)/recap/page.tsx": "recap.title",
  "app/(protected)/shop/page.tsx": "shop.title",
  "app/(protected)/games/page.tsx": "games.title",
};

const read = (dictionary: unknown, path: string) =>
  path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], dictionary);

describe("page titles", () => {
  it("the root layout names a page '<name> · Exchange Notes' and the landing keeps its own", () => {
    const root = readFileSync("app/layout.tsx", "utf8");
    expect(root).toMatch(/template: "%s · Exchange Notes"/);
    expect(root).toMatch(/metadataBase: new URL\(SITE_ORIGIN\)/);
    expect(readFileSync("lib/landing/homeMetadata.ts", "utf8")).toMatch(/title: \{ absolute: title \}/);
    // Both doors to it: "/" and one address for each language.
    for (const page of ["app/(public)/page.tsx", "app/(public)/[home]/page.tsx"]) expect(readFileSync(page, "utf8")).toContain("buildHomeMetadata(");
  });

  for (const [file, key] of Object.entries(ROUTES)) {
    it(`${file} is named by ${key} in all seven languages`, () => {
      expect(readFileSync(file, "utf8")).toContain(`pageTitle((t) => t.${key})`);
      for (const dictionary of [en, zh, es, fr, it_, ja, ko]) {
        const name = read(dictionary, key);
        expect(typeof name).toBe("string");
        expect((name as string).trim().length).toBeGreaterThan(0);
      }
    });
  }

  it("no signed-in page keeps an English title of its own", () => {
    expect(readFileSync("app/(protected)/games/page.tsx", "utf8")).not.toContain("Yumi's games");
  });
});
