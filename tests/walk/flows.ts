import type { PGlite } from "@electric-sql/pglite";

import { sleep } from "./browser.ts";
import { arrived, atHand } from "./look.ts";
import { BEGINNERS, HATCHERS, LANGUAGES, LOOKS, NEWCOMERS, READERS, oneOf, samplesOf, type Look, type Reader } from "./readers.ts";
import type { Manner, Visit } from "./visit.ts";

/* =========================================================
   What a reader does, done (Chi, 2026-12-29)

   Opening a page says that it stands. These press its keys, and look in the
   database for what came of it. Each is something the app is for, and most
   were broken once in a way no other check could see: a key that was there,
   and below the screen.

   The screen is an iPhone's in Safari, 390 by 664, the shortest the app is
   held to. Nothing is scrolled before a key is looked for: it has to be
   where the reader's thumb is.
   ========================================================= */

export type Place = { db: PGlite; /** On a phone, unless said. */ visit: (who: Reader, path: string, manner?: Manner & { computer?: boolean }) => Promise<Visit> };
export type Flow = { name: string; play: (place: Place) => Promise<string[]> };

/** Asks until there is an answer. */
async function until<T>(what: string, ask: () => Promise<T | null | undefined | false>, seconds = 20): Promise<T> {
  for (const from = Date.now(); Date.now() - from < seconds * 1000; await sleep(150)) {
    const got = await ask();
    if (got) return got;
  }
  throw new Error(`waited ${seconds} seconds for ${what}`);
}

/** Until it has come to rest, and the page with it: a key on its way in is not where it will be. */
async function still(tab: Visit, selector: string) {
  let last = "";
  await until(`${selector} to stand still`, async () => {
    const now = await tab.run((of: string) => [...document.querySelectorAll(of)].map((each) => { const { top, left } = each.getBoundingClientRect(); return `${Math.round(top)},${Math.round(left)}`; }).join(" "), selector);
    const same = now === last && await tab.run(arrived);
    last = now;
    if (!same) await sleep(250);
    return same;
  });
}

const there = (tab: Visit, selector: string, enabled = true) => tab.run((of: string, open: boolean) =>
  [...document.querySelectorAll<HTMLButtonElement>(of)].some((key) => key.checkVisibility({ visibilityProperty: true }) && !(open && (key.disabled || key.closest("[inert]")))), selector, enabled);

/** Waits for a key to be there and at rest, and says what is wrong with where it stands. */
async function toHand(tab: Visit, selector: string): Promise<string[]> {
  await until(selector, () => there(tab, selector));
  await still(tab, selector);
  return tab.run(atHand, selector);
}

/** A tap in the middle of it: the first of them, or the one asked for. */
async function tapOn(tab: Visit, selector: string, which = 0) {
  const { x, y } = await tab.run((of: string, nth: number) => {
    const box = [...document.querySelectorAll(of)][nth].getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }, selector, which);
  await tab.tap(x, y);
}

/** Both, one after the other. */
async function press(tab: Visit, selector: string, which = 0): Promise<string[]> {
  const wrong = await toHand(tab, selector);
  await tapOn(tab, selector, which);
  return wrong;
}

/** Puts the cursor in a field and types, as a keyboard would. */
async function write(tab: Visit, selector: string, text: string) {
  await until(selector, () => there(tab, selector));
  await tab.run((of: string) => document.querySelector<HTMLElement>(of)!.focus(), selector);
  await tab.type(text);
}

const count = async (db: PGlite, sql: string, given: unknown[]) => Number((await db.query<{ n: number }>(sql, given)).rows[0].n);

const setUps: Flow[] = LANGUAGES.map((language) => ({
  name: `the set-up shows the way on · ${language}`,
  async play({ visit }) {
    const tab = await visit(oneOf(NEWCOMERS, language, "standard"), "/onboarding");
    return tab.run(atHand, "[data-step-foot] button");
  },
}));

const throughTheSetUp: Flow = {
  name: "a newcomer gets through the set-up",
  async play({ db, visit }) {
    const who = oneOf(NEWCOMERS, "en", "yumi-cosmic");
    const tab = await visit(who, "/onboarding");
    const wrong = await press(tab, "[data-step-foot] button");
    await write(tab, "input[autocomplete=name]", "Robin");
    wrong.push(...await press(tab, "[data-step-foot] button"));
    await until("Home after the set-up", () => tab.run(() => location.pathname === "/home"));
    const kept = (await db.query("select 1 from public.profiles where id = $1 and onboarding_completed and display_name = 'Robin'", [who.id])).rows.length;
    return kept ? wrong : [...wrong, "the set-up was not kept"];
  },
};

const named = (look: Look) => (look === "standard" ? "Standard" : "Cosmic");
const FIELD: Record<Look, string> = { standard: "[data-coach-target=search-field] input", "yumi-cosmic": "[data-coach-target=cosmic-omni] input" };

/* What the homes are for, on the screen as the page opens: with cards to
   review, messages and friends had fallen below it (until 2026-12-29), and
   where the browser draws no 3D, as this one, Standard's was an empty ring
   with nothing round it (until 2026-12-30). A tap on Yumi is the menu. */
const homesAtHand: Flow[] = (["zh-TW", "es"] as const).flatMap((language) => LOOKS.map((look) => ({
  name: `Home has what it is for to hand · ${language}, ${named(look)}`,
  async play({ visit }) {
    const tab = await visit(oneOf(READERS, language, look), "/home");
    const wrong: string[] = [];
    for (const key of [FIELD[look], "[data-home-review]", ...(look === "standard" ? ["[data-home-notice]"] : [])]) wrong.push(...await toHand(tab, key));
    if (look !== "standard") return wrong;
    // Her place in the page, which is not seen: she is drawn over it.
    await tapOn(tab, "[data-yumi-figure]");
    await until("the menu round her", () => there(tab, "[data-yumi-ring-open=true] [data-dial-item]"));
    return [...wrong, ...await toHand(tab, "[data-dial-item]")];
  },
})));

const hatched: Flow[] = HATCHERS.map((who) => ({
  name: `the first three words hatch the first egg · ${named(who.look)}`,
  async play({ db, visit }) {
    const tab = await visit(who, "/home", { step: 0 });
    const wrong: string[] = [];
    for (const word of [1, 2, 3]) {
      wrong.push(...await press(tab, "[data-coach-word]:not([data-state])"));
      await until(`word ${word} in the library`, async () => (await count(db, "select count(*)::int as n from public.vocabulary_items where user_id = $1", [who.id])) === word);
    }
    wrong.push(...await press(tab, "[data-coach-target=egg]"));
    const reveal = "[data-collection=companion]:not([data-waiting]) button";
    await until("who was in it", () => there(tab, reveal));
    // The first is the way out; the next puts it on.
    wrong.push(...await press(tab, reveal, 1));
    await until("the little one beside her", async () => (await count(db, "select count(*)::int as n from public.yumi_wardrobe where user_id = $1 and outfit::text like '%hatch-%'", [who.id])) === 1);
    return wrong;
  },
}));

/* With the tour's second step on the screen: on Cosmic's its card stood on
   the key that keeps the word until 2026-12-29. */
const keptWords: Flow[] = BEGINNERS.map((who) => ({
  name: `a word looked up is kept · ${named(who.look)}`,
  async play({ db, visit }) {
    const tab = await visit(who, "/home", { step: 1 });
    await write(tab, FIELD[who.look], "bread");
    await tab.key("Enter", 13);
    const wrong = await press(tab, "[data-coach-target=save-word]");
    await until("the word in the library", async () => (await count(db, "select count(*)::int as n from public.vocabulary_items where user_id = $1 and word = 'bread'", [who.id])) === 1);
    return wrong;
  },
}));

const reviewed: Flow = {
  name: "a card is turned over and answered",
  async play({ db, visit }) {
    const who = oneOf(READERS, "zh-TW", "standard");
    const answers = () => count(db, "select coalesce(sum(review_count), 0)::int as n from public.vocabulary_items where user_id = $1", [who.id]);
    const before = await answers();
    const tab = await visit(who, "/review");
    const wrong = await press(tab, "[data-coach-target=review-start]");
    wrong.push(...await press(tab, "[data-review-reveal]"));
    await until("the four keys", () => there(tab, "[data-review-grade]"));
    const said = await tab.run(() => [...document.querySelectorAll("[data-review-grade] [data-comes-back]")].map((each) => each.textContent?.trim() ?? ""));
    if (said.length !== 4 || said.some((each) => !each)) wrong.push(`the four keys do not all say when the word comes back: ${JSON.stringify(said)}`);
    wrong.push(...await press(tab, "[data-review-grade]", 2));
    await until("the answer in the database", async () => (await answers()) === before + 1);
    await until("the next card", () => there(tab, "[data-review-reveal]"));
    return wrong;
  },
};

const said: Flow = {
  name: "a message is sent",
  async play({ db, visit }) {
    const who = oneOf(READERS, "fr", "standard");
    const text = "Merci, à demain !";
    const tab = await visit(who, `/messages/${samplesOf(who)["/messages/[conversationId]"]}`);
    await write(tab, "form textarea", text);
    const wrong = await press(tab, "form button[type=submit]");
    await until("the message in the database", async () => (await count(db, "select count(*)::int as n from public.messages where sender_id = $1 and body = $2", [who.id, text])) === 1);
    await sleep(1500); // Told again by the live channel: it must not be drawn twice.
    const drawn = await tab.run((body: string) => document.querySelector("main")!.innerText.split(body).length - 1, text);
    return drawn === 1 ? wrong : [...wrong, `the message stands ${drawn} times in the conversation`];
  },
};

/* One window stands for them all: each takes its veil from the same hook, and
   tests/nightVeils.test.tsx holds them to it. What the browser makes of it is
   seen only here: the day's own `bg-black/35` is on the same element, and in
   Cosmic that is a pale fog (until 2026-12-30). */
const veiled: Flow = {
  name: "a window darkens the page behind it · Cosmic",
  async play({ db, visit }) {
    const who = oneOf(READERS, "en", "yumi-cosmic");
    const [word] = (await db.query<{ id: string }>("select id from public.vocabulary_items where user_id = $1 limit 1", [who.id])).rows;
    const tab = await visit(who, `/vocabulary?widgetAction=open-word&widgetWordId=${word.id}`);
    const open = "[role=dialog][aria-modal=true]";
    await until("the word's own window", () => there(tab, open));
    const [light, hides] = await tab.run((of: string) => {
      const paint = document.createElement("canvas").getContext("2d")!;
      paint.fillStyle = getComputedStyle(document.querySelector(of)!.previousElementSibling!).backgroundColor;
      paint.fillRect(0, 0, 1, 1);
      const [red, green, blue, alpha] = paint.getImageData(0, 0, 1, 1).data;
      return [Math.max(red, green, blue), alpha / 255];
    }, open);
    return light < 24 && hides > 0.6 ? [] : [`what lies over the page is ${light} of 255 light, and hides ${Math.round(hides * 100)}% of it`];
  },
};

/* What brings a window in goes on while the page is busy, but only the page can
   draw its height: a long one that was still shrinking to half way was seen
   whole until the phone had a moment. And where React is late, nothing was
   there to measure on the second frame, and it stayed whole (until 2026-12-30).
   So it is opened twice, as it is and with React late, and no frame of it may
   be over half way. */
const halfWay: Flow = {
  name: "a long window opens half way on a busy phone",
  async play({ visit }) {
    const tab = await visit(oneOf(READERS, "en", "standard"), "/profile/devices");
    const [install, open] = ["button:has(.lucide-download)", "[role=dialog][data-visible]"];
    const wrong = await toHand(tab, install);
    await tab.run(() => {
      const post = MessagePort.prototype.postMessage;
      MessagePort.prototype.postMessage = function (...said: unknown[]) { setTimeout(() => Reflect.apply(post, this, said), Number(document.documentElement.dataset.late)); };
    });
    for (const late of [0, 120]) {
      await tab.run((of: string, ms: number) => {
        const page = document.documentElement;
        page.dataset.late = String(ms);
        delete page.dataset.tallest;
        const seen: number[] = [];
        const look = () => {
          const panel = document.querySelector<HTMLElement>(of);
          if (panel?.dataset.visible === "true") seen.push(panel.offsetHeight / innerHeight);
          if (seen.length < 40) requestAnimationFrame(look);
          else page.dataset.tallest = String(Math.round(Math.max(...seen) * 100));
        };
        requestAnimationFrame(look);
      }, open, late);
      await tapOn(tab, install);
      const tallest = Number(await until("the window", () => tab.run(() => document.documentElement.dataset.tallest)));
      if (tallest > 57) wrong.push(`${late ? "with React late, it" : "it"} was seen ${tallest}% of the screen high, and half way is 56`);
      await tab.key("Escape", 27);
      await until("the window to go", async () => !await tab.run((of: string) => !!document.querySelector(of), open));
    }
    return wrong;
  },
};

/* A window is put over the row or key that was tapped, and grows out of it.
   Its styles always said so, and yet every one came in at its own place, where
   it had just been measured (until 2026-12-30). So the browser is asked where a
   window is as it is let in; a slow machine changes nothing about the answer. */
const grown: Flow = {
  name: "a window grows out of what was tapped",
  async play({ visit }) {
    const wrong: string[] = [];
    const places: [look: Look, path: string, ...keys: string[]][] = [
      ["standard", "/notes", "button:has(.lucide-plus)", "button[aria-label=Search]"],
      ["yumi-cosmic", "/profile", "button:has(.lucide-pencil)"],
    ];
    for (const [look, path, ...keys] of places) {
      const tab = await visit(oneOf(READERS, "en", look), path);
      await tab.run(() => {
        new MutationObserver((changes) => changes.forEach(({ target }) => {
          if (!(target instanceof HTMLElement) || !target.matches("[data-presentation][data-visible=true]")) return;
          const { left, top, width } = target.getBoundingClientRect();
          document.documentElement.dataset.from = JSON.stringify([Math.round(left), Math.round(top), width / target.offsetWidth]);
        })).observe(document.body, { subtree: true, attributeFilter: ["data-visible"] });
      });
      for (const key of keys) {
        wrong.push(...await toHand(tab, key));
        const row = await tab.run((of: string) => document.querySelector(of)!.getBoundingClientRect().top, key);
        await tapOn(tab, key);
        const [left, top, size] = JSON.parse(await until("the window", () => tab.run(() => document.documentElement.dataset.from))) as number[];
        // It gives a little under the finger, and is still coming back from that.
        if (Math.abs(top - row) > 4 || left < 0 || size > 0.93) wrong.push(`${key} is ${Math.round(row)} from the top, and its window came in at ${left}, ${top}, at ${Math.round(size * 100)}% of its size`);
        await tab.key("Escape", 27);
        await until("the window to go", async () => !await tab.run(() => { delete document.documentElement.dataset.from; return !!document.querySelector("[data-presentation]"); }));
      }
    }
    return wrong;
  },
};

/* The worker is in charge from the second opening on, and gave a computer the
   whole page across its screen instead of the column (until 2026-12-29). */
const onAComputer: Flow = {
  name: "a computer shows the app in its column, every time",
  async play({ visit }) {
    const page = "/vocabulary";
    const tab = await visit(oneOf(READERS, "ko", "standard"), page, { computer: true });
    const wrong: string[] = [];
    const look = async (time: string) => {
      const inside = await tab.run(() => document.querySelector<HTMLIFrameElement>("iframe#page")?.contentWindow?.location.pathname ?? null);
      if (inside !== page) wrong.push(inside ? `the column shows ${inside} on the ${time} opening` : `not on the ${time} opening`);
    };
    await look("first");
    await until("the app's worker", () => tab.run(async () => !!(await navigator.serviceWorker.getRegistration())?.active));
    for (const time of ["second", "third"]) {
      await tab.open(await tab.run(() => location.href));
      if (!await tab.run(() => !!navigator.serviceWorker.controller)) wrong.push(`the worker was not in charge on the ${time} opening`);
      await look(time);
    }
    return wrong;
  },
};

export const FLOWS: Flow[] = [...setUps, throughTheSetUp, ...homesAtHand, ...hatched, ...keptWords, reviewed, said, veiled, halfWay, grown, onAComputer];
