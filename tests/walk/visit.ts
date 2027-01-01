import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { sessionCookies } from "./base.ts";
import type { Tab, openBrowser } from "./browser.ts";
import type { Language, Look, Reader } from "./readers.ts";

/* =========================================================
   A tab as one reader

   Signed in, in their language and look, with what a first visit lays over a
   page (the opening, the tour, the tips) already behind them unless asked
   otherwise; and everything the page complains of, written down.
   ========================================================= */

export const [BASE_PORT, APP_PORT] = [54_377, 3_477];
/* "localhost", as the server calls itself: some routes only answer a page of
   their own address. Cookies do not mind the port, so the stand-in can sign a
   reader in for the app beside it. */
export const APP = `http://localhost:${APP_PORT}`;
export const BASE = `http://127.0.0.1:${BASE_PORT}`;

/** What a page may say, where, and why. */
const EXPECTED: { said: RegExp; on?: RegExp; why: string }[] = [
  { said: /THREE\.WebGLRenderer|WebGL context/, why: "the walk's Chrome draws no 3D (browser.ts)" },
  { said: /answered 401 by \/api\/word-pronunciation/, on: /^\/a-word-to-invite-you\//, why: "a visitor has no account to look a word's sound up with; the invitation stands without it" },
  { said: /On-device recognition is unavailable/, on: /^\/(capture|scanner)/, why: "the camera's model comes from another address, and the walk leaves the machine for nobody" },
];

const COOKIE: Record<Language, string> = { "zh-TW": "traditional-chinese", en: "english", es: "spanish", fr: "french", it: "italian", ja: "japanese", ko: "korean" };

export const cookiesOf = (who: Reader | null, language: Language, look: Look): [name: string, value: string][] =>
  [["exchange-notes-interface-language", COOKIE[language]], ["exchange-notes-interface-mode", look], ...(who ? sessionCookies(who.id, who.email) : [])];

/** Someone who has been here a while: the opening has played, the tour and every tip are done. */
function beenHere(marks: { launch: string; tips: string[]; edition: number; step: number }) {
  try {
    const now = String(Date.now());
    sessionStorage.setItem(marks.launch, now);
    for (const [key, value] of [["yumi-coach-step", String(marks.step)], ["yumi-coach-edition", String(marks.edition)], ["yumi-tips-seen", JSON.stringify(marks.tips)],
      ["exchange-notes-pwa-install-dismissed-at", now], ["exchange-notes-lexicon-onboarded-v1", "1"], ["exchange-notes:reminders-asked", "1"]]) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  } catch {
    // about:blank has no storage; the page itself does.
  }
}

/** Read from the app's own files, so that a new tip or edition is known here the day it is made. */
const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const found = (path: string, pattern: RegExp) => {
  const match = pattern.exec(source(path));
  if (!match) throw new Error(`${path} no longer says ${pattern}: the walk reads it there.`);
  return match[1];
};
export const MARKS = {
  launch: `exchange-notes:launch:${found("components/launch/activeLaunch.tsx", /id: "([^"]+)"/)}`,
  tips: [...source("components/tutorial/PageTip.tsx").matchAll(/\bkey: "(\w+)"/g)].map(([, key]) => key),
  edition: Number(found("lib/home/tutorialCoach.ts", /COACH_EDITION = (\d+)/)),
  step: Number(found("lib/home/tutorialCoach.ts", /COACH_FINISHED = (\d+)/)),
};

/** The names set in .env files, blanked: Next reads those files itself, but never over a name that is already there. */
export const blanked = Object.fromEntries([".env", ".env.local", ".env.production", ".env.production.local"].filter((file) => existsSync(file))
  .flatMap((file) => [...readFileSync(file, "utf8").matchAll(/^(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/gm)].map(([, name]) => [name, ""])));

export type Browser = Awaited<ReturnType<typeof openBrowser>>;
export type Visit = Tab & { heard: string[] };
export type Manner = { width?: number; height?: number; density?: number; /** Which step of the tour they are on; past the last one unless said. */ step?: number };

export async function visit(browser: Browser, who: Reader | null, { language, look }: { language: Language; look: Look }, path: string, { step = MARKS.step, ...screen }: Manner = {}): Promise<Visit> {
  const tab = await browser.tab(screen);
  const heard: string[] = [];
  const say = (text: string) => { if (!EXPECTED.some(({ said, on }) => said.test(text) && (!on || on.test(path)))) heard.push(text.replace(/\s+/g, " ").slice(0, 300)); };
  tab.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    const { exception, text } = exceptionDetails as { exception?: { description?: string }; text: string };
    say(`it threw: ${exception?.description ?? text}`);
  });
  tab.on("Runtime.consoleAPICalled", ({ type, args }) => {
    if (type === "error" || type === "warning") say(`it said (${type}): ${(args as { value?: unknown; description?: string }[]).map((arg) => arg.value ?? arg.description ?? "").join(" ")}`);
  });
  tab.on("Network.responseReceived", ({ response }) => {
    const { status, url } = response as { status: number; url: string };
    if (status >= 400) say(`it was answered ${status} by ${url.replace(APP, "").replace(BASE, "database").slice(0, 160)}`);
  });
  try {
    for (const [name, value] of cookiesOf(who, language, look)) await tab.send("Network.setCookie", { name, value, url: APP });
    await tab.send("Page.addScriptToEvaluateOnNewDocument", { source: `(${beenHere.toString()})(${JSON.stringify({ ...MARKS, step })})` });
    await tab.open(APP + path);
  } catch (error) {
    await tab.close().catch(() => {});
    throw error;
  }
  return Object.assign(tab, { heard });
}
