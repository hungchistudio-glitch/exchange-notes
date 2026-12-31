import { describe, expect, it } from "vitest";

import { LANGUAGE_CODES } from "@/lib/languages";

import { GOES_TO, openings, pagesOf } from "./walk/pages";
import { LANGUAGES, OWNER } from "./walk/readers";
import { MARKS } from "./walk/visit";

/* The walk opens every page there is (Chi, 2026-12-29: 自動走查所有頁面).
   What it takes for granted is held here, in a second, instead of being found
   out after a build. */
describe("the walk of every page", () => {
  it("has somewhere to stand on every page, in brackets or not", () => {
    // `openings` says which page has no sample.
    const paths = openings(true).map(({ path }) => path);
    expect(paths.filter((path) => path.includes("["))).toEqual([]);
  });

  it("walks every page in both looks, and goes through all seven languages", () => {
    const [pages, walked] = [pagesOf().map(({ page }) => page), openings(false)];
    expect(pages.length).toBeGreaterThan(40);
    expect(new Set(pages).size).toBe(pages.length);
    for (const page of pages) {
      const looks = walked.filter((each) => each.page === page).map(({ look }) => look).sort();
      // The owner's page has one reader, and so one look.
      expect([page, looks]).toEqual([page, page === "/reports" ? [OWNER.look] : ["standard", "yumi-cosmic"]]);
    }
    expect(new Set(walked.map(({ language }) => language)).size).toBe(LANGUAGE_CODES.length);
    expect([...LANGUAGES].sort()).toEqual([...LANGUAGE_CODES].sort());
  });

  it("opens a signed-in page as someone signed in, and leaves the review screens out", () => {
    const walked = openings(false);
    expect(walked.find(({ page }) => page === "/home")?.who).toBeTruthy();
    expect(walked.find(({ page }) => page === "/login")?.who).toBeNull();
    expect(walked.filter(({ page }) => page === "/reports").map(({ who }) => who)).toEqual([OWNER]);
    expect(walked.some(({ page }) => page.split("/")[1].endsWith("-review"))).toBe(false);
    for (const page of Object.keys(GOES_TO)) expect(walked.some((each) => each.page === page)).toBe(true);
    // Word Yumi's room has an address, and no page of its own: it had never been opened (until 2026-12-31).
    expect(walked.filter(({ path }) => path === "/vocabulary?view=word-yumi")).toHaveLength(1);
  });

  it("knows what the app calls its opening, its tour and its tips", () => {
    expect(MARKS.launch).toMatch(/^exchange-notes:launch:.+/);
    expect(MARKS.edition).toBeGreaterThanOrEqual(7);
    expect(MARKS.step).toBeGreaterThan(3);
    expect(MARKS.tips.length).toBeGreaterThan(5);
  });
});
