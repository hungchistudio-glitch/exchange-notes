import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { LANGUAGES, LOOKS, NEWCOMERS, OWNER, READERS, oneOf, samplesOf, type Language, type Look, type Reader } from "./readers.ts";

/* =========================================================
   Which pages there are

   Read from app/ itself, so a new page is walked from the day it is made. A
   page with something in brackets needs a sample to stand there: a row in
   `samplesOf` (readers.ts), or a page whose first link leads to one
   (FIRST_LINK_ON). tests/walkPages.test.ts says so when one is missing.

   Not walked: the review screens, which only open in development.
   ========================================================= */

export type Opening = { page: string; path: string; follow?: string; who: Reader | null; language: Language; look: Look };

/** A page in brackets that is found by following the first link to one from another. */
export const FIRST_LINK_ON: Record<string, string> = { "/pronunciation/sounds/[unitId]": "/pronunciation/sounds" };

/** Where a page sends this reader on purpose: "new" finds or makes the conversation with that friend. */
export const GOES_TO: Record<string, RegExp> = { "/messages/new": /^\/messages\/[\da-f-]{36}$/ };

/** What fills the screen over a page, at an address of its own, in the one look that has it: looked at as a page is. In French, whose keys are the longest. */
const OVER_A_PAGE: { page: string; path: string; language: Language; look: Look }[] = [
  { page: "/vocabulary, Word Yumi", path: "/vocabulary?view=word-yumi", language: "fr", look: "yumi-cosmic" },
];

/** The owner's own page, which nobody else is told exists. The owner is one account, in one look. */
const OWNERS = "/reports";

const APP = join(process.cwd(), "app");
const HOMES: Record<Language, string> = { en: "/en", "zh-TW": "/zh-tw", es: "/es", fr: "/fr", it: "/it", ja: "/ja", ko: "/ko" };

export function pagesOf(): { page: string; signedIn: boolean }[] {
  return readdirSync(APP, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith("page.tsx") && !readFileSync(join(APP, file), "utf8").includes("reviewRouteOnly"))
    .map((file) => ({ file, page: `/${relative(APP, join(APP, file)).replace(/\\/g, "/").replace(/\([^)]+\)\//g, "").replace(/\/?page\.tsx$/, "")}` }))
    .filter(({ page }) => !page.split("/")[1].endsWith("-review"))
    .map(({ file, page }) => ({ page, signedIn: file.startsWith("(protected)") || page === "/onboarding" }))
    .sort((a, b) => a.page.localeCompare(b.page));
}

/** One page as one reader opens it. */
export function opening(page: string, signedIn: boolean, language: Language, look: Look): Opening {
  const who = signedIn ? oneOf(page === "/onboarding" ? NEWCOMERS : READERS, language, look) : null;
  if (page === "/[home]") return { page, path: HOMES[language], who, language, look };
  if (FIRST_LINK_ON[page]) return { page, path: FIRST_LINK_ON[page], follow: page.slice(0, page.indexOf("[")), who, language, look };
  const path = samplesOf(oneOf(READERS, language, look))[page];
  if (!page.includes("[")) return { page, path: page + (path ?? ""), who, language, look };
  if (!path) throw new Error(`${page} has no sample: add one to samplesOf in tests/walk/readers.ts.`);
  return { page, path: page.replace(/\[[^\]]+\]/, path), who, language, look };
}

/**
 * Every page in Standard and in Cosmic, each time in another language, so
 * that a walk goes through all seven; or every page in all of them.
 */
export function openings(everyLanguage: boolean): Opening[] {
  const over = OVER_A_PAGE.flatMap(({ language, ...each }) => (everyLanguage ? LANGUAGES : [language]).map((said) => ({ ...each, language: said, who: oneOf(READERS, said, each.look) })));
  return [...pagesOf().flatMap(({ page, signedIn }, i) => page === OWNERS ? [{ page, path: page, who: OWNER, language: OWNER.language, look: OWNER.look }] : LOOKS.flatMap((look, l) => {
    const languages = everyLanguage ? LANGUAGES : [LANGUAGES[(i + l * 3) % LANGUAGES.length]];
    return languages.map((language) => opening(page, signedIn, language, look));
  })), ...over];
}
