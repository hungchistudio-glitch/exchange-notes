import type { PGlite } from "@electric-sql/pglite";

import { sleep } from "./browser.ts";
import { arrived, atHand } from "./look.ts";
import { BEGINNERS, HATCHERS, HATCHER_IN_3D, LANGUAGES, LOOKS, NEWCOMERS, READERS, oneOf, samplesOf, type Look, type Reader } from "./readers.ts";
import { APP, type Manner, type Visit } from "./visit.ts";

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

export type Place = { db: PGlite; /** On a phone, unless said; with no 3D, unless said. */ visit: (who: Reader, path: string, manner?: Manner & { computer?: boolean; solid?: boolean }) => Promise<Visit> };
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

/** The middle of the first of them with nothing over it: where there are several, some stand behind others. */
const inTheOpen = (tab: Visit, selector: string) => until(`${selector} with nothing over it`, () => tab.run((of: string) => {
  for (const each of document.querySelectorAll(of)) {
    const { left, top, width, height } = each.getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    if (each.contains(document.elementFromPoint(x, y))) return { x, y };
  }
  return null;
}, selector));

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
    for (const key of [FIELD[look], "[data-home-review]", "[data-home-story]", "[data-home-sort]", ...(look === "standard" ? ["[data-home-notice]"] : [])]) wrong.push(...await toHand(tab, key));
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
    // Put on, it is asked once what it is called (Chi, 2026-12-31: 幫牠取名字).
    await write(tab, "[data-naming] input", "Mochi");
    wrong.push(...await press(tab, "[data-naming] button[type=submit]"));
    await until("its name", async () => (await count(db, "select count(*)::int as n from private.yumi_pet_care where user_id = $1 and name = 'Mochi'", [who.id])) === 1);
    return wrong;
  },
}));

/* The same egg where she is drawn in 3D, as on every reader's phone. The one
   in the page and the one in the scene change places as the last word goes
   in, and the one that left took the other away with it: a full egg that
   nobody saw, and every check was green, since the browser of this walk draws
   no 3D (until 2027-01-01). Drawn by the processor her scene takes half a
   minute to come, and until then the egg is a picture, which was never gone:
   nothing is kept before it stands in the scene. No more than this is done. */
const hatchedIn3D: Flow = {
  name: "the first egg is there to open, in 3D",
  async play({ db, visit }) {
    const who = HATCHER_IN_3D;
    const tab = await visit(who, "/home", { step: 0, solid: true });
    const inHerScene = (egg: string) => there(tab, `:has(> canvas) > ${egg}`);
    await until("the egg in her scene", () => inHerScene("[data-in-care]"), 180);
    for (const word of [1, 2, 3]) {
      await until("a word to keep", () => there(tab, "[data-coach-word]:not([data-state])"), 60);
      await tapOn(tab, "[data-coach-word]:not([data-state])");
      await until(`word ${word} in the library`, async () => (await count(db, "select count(*)::int as n from public.vocabulary_items where user_id = $1", [who.id])) === word, 60);
    }
    // Long enough for the two to have changed places.
    await sleep(4000);
    await until("the full egg, seen", () => inHerScene("[data-coach-target=egg]"), 60);
    await tapOn(tab, "[data-coach-target=egg]");
    await until("who was in it", () => there(tab, "[data-collection=companion]"), 60);
    return [];
  },
};

/* One of those beside her has a small thing today (Chi, 2026-12-31:
   今天的小狀況). Helped, the account knows, and nothing is left over its head
   when the page is opened again. */
const lentAHand: Flow[] = LOOKS.map((look) => ({
  name: `one of her little ones is helped · ${named(look)}`,
  async play({ db, visit }) {
    const who = oneOf(READERS, "fr", look);
    const tab = await visit(who, "/home");
    // It floats over a pet that breathes with her: never quite at rest.
    const { x, y } = await inTheOpen(tab, "[data-thought]");
    await tab.tap(x, y);
    const wrong = await press(tab, "[data-help-for-me]");
    await until("the help in the account", async () => (await count(db, "select count(*)::int as n from private.yumi_pet_care where user_id = $1 and helped_on is not null and bond > 0", [who.id])) === 1);
    return wrong;
  },
}));

/* Whoever was out is home with a postcard (Chi, 2026-12-31: 出門帶明信片). */
const aCard: Flow[] = LOOKS.map((look) => ({
  name: `a postcard is brought home and read · ${named(look)}`,
  async play({ db, visit }) {
    const who = oneOf(READERS, "ko", look);
    await db.query("delete from private.yumi_postcards where user_id = $1", [who.id]);
    const tab = await visit(who, "/home");
    const wrong = await press(tab, "[data-postcard-note] button");
    await until("the book of postcards", () => there(tab, "[data-postcards] button[aria-pressed]"));
    await until("the card, read", async () => (await count(db, "select count(*)::int as n from private.yumi_postcards where user_id = $1 and read_at is not null", [who.id])) === 1);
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

/* A capsule is a word waiting to be asked (Chi, 2026-12-30: 餵食就是複習). Put on
   her, it is asked before she eats, and what it means is not said ahead of its
   key; remembered, it is an answer like any other and she has had her meal;
   forgotten, she lets go of it, and it is asked again in ten minutes. Cosmic's
   Home had none to give her until then. */
const fed: Flow[] = LOOKS.map((look) => ({
  name: `a capsule given to her is asked first · ${named(look)}`,
  async play({ db, visit }) {
    const who = oneOf(READERS, "it", look);
    const [capsule, her] = ["[data-yumi-cookie]:not([data-out], [data-resting])", look === "standard" ? "[data-yumi-figure]" : "[data-cosmic-yumi-live]"];
    const [question, reveal] = ["[data-capsule-question]", "[data-capsule-reveal]"];
    const answered = (grade: string) => count(db, "select count(*)::int as n from public.vocabulary_items where user_id = $1 and last_review_grade = $2 and last_reviewed_at > now() - interval '2 minutes'", [who.id, grade]);
    const energy = () => count(db, "select coalesce(sum(amount), 0)::int as n from public.yumi_energy_ledger where user_id = $1 and kind = 'review'", [who.id]);
    const before = await energy();
    const tab = await visit(who, "/home");
    const wrong: string[] = [];

    const from = await inTheOpen(tab, capsule);
    await tab.drag(from, await tab.run((of: string) => {
      const { left, top, width, height } = document.querySelector(of)!.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    }, her));
    await until("her question", () => there(tab, reveal));
    const asked = await tab.run((of: string) => document.querySelector<HTMLElement>(of)!.innerText, question);
    wrong.push(...await press(tab, reveal));
    const meaning = await until("what it means", () => tab.run((of: string) => document.querySelector<HTMLElement>(`${of} p[lang=it]`)?.innerText.trim(), question));
    if (asked.includes(meaning)) wrong.push(`“${meaning}” was there to read before its key was pressed`);
    if (await answered("good")) wrong.push("it was answered before a key was pressed");
    wrong.push(...await press(tab, "[data-capsule-answer=good]"));
    await until("the answer in the database, and what it pays", async () => await answered("good") === 1 && await energy() === before + 3);
    await until("her meal in the database", async () => (await count(db, "select count(*)::int as n from public.yumi_pet_state where user_id = $1 and last_fed_at > now() - interval '2 minutes'", [who.id])) === 1);
    await until("the card to go", async () => !await there(tab, question, false));

    // The next is tapped, twice as a quick hand does: its question comes up and stays. It is not remembered.
    const { x, y } = await inTheOpen(tab, capsule);
    await tab.tap(x, y);
    await sleep(110);
    await tab.tap(x, y);
    wrong.push(...await press(tab, reveal), ...await press(tab, "[data-capsule-answer=again]"));
    await until("the forgotten one in the database", async () => await answered("again") === 1);
    const minutes = await count(db, "select round(extract(epoch from max(next_review_at) - now()) / 60)::int as n from public.vocabulary_items where user_id = $1 and last_review_grade = 'again' and last_reviewed_at > now() - interval '2 minutes'", [who.id]);
    if (minutes < 9 || minutes > 10) wrong.push(`a word forgotten just now comes back in ${minutes} minutes`);
    await until("the forgotten one, resting beside her", () => there(tab, "[data-yumi-cookie][data-resting]", false));
    return wrong;
  },
}));

/* The card is one large key and starts the round wherever it is tapped, but its
   last line is what says so, and that was below the screen in all seven
   languages (until 2026-12-30). */
const startInView: Flow[] = (["zh-TW", "es"] as const).flatMap((language) => LOOKS.map((look) => ({
  name: `the review page shows where to start · ${language}, ${named(look)}`,
  play: async ({ visit }) => toHand(await visit(oneOf(READERS, language, look), "/review"), "[data-review-start-line]"),
})));

const reviewed: Flow = {
  name: "a card is turned over and answered",
  async play({ db, visit }) {
    const who = oneOf(READERS, "zh-TW", "standard");
    const answers = () => count(db, "select coalesce(sum(review_count), 0)::int as n from public.vocabulary_items where user_id = $1", [who.id]);
    const before = await answers();
    const tab = await visit(who, "/review");
    const wrong = await press(tab, "[data-review-start-line]");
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

/* Words never asked, sorted with a thumb (Chi, 2026-12-31: 快速分類): one each
   way, the last taken back, and its key pressed twice as a quick hand does,
   which is still one card. It is all in the database, and pays nothing. */
const sortedByThumb: Flow[] = LOOKS.map((look) => ({
  name: `words never asked are sorted by a swipe · ${named(look)}`,
  async play({ db, visit }) {
    const who = oneOf(READERS, "ko", look);
    const [front, key] = ["[data-sort-card][data-place='0']", "[data-sort-key=later]"];
    const middle = (of: string) => tab.run((selector: string) => {
      const { left, top, width, height } = document.querySelector(selector)!.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    }, of);
    const saidOfTheLast = (as: string) => until(`the last one to be ${as}`, () => there(tab, `[data-sort-last][data-lean=${as}]`));
    const left = () => tab.run(() => Number(/\d+/.exec(document.querySelector<HTMLElement>("[data-sort-left]")?.innerText ?? "")?.[0]));
    const paid = () => count(db, "select coalesce(sum(amount), 0)::int as n from public.yumi_energy_ledger where user_id = $1", [who.id]);
    const before = await paid();

    // By Home's own key for it (Chi, 2027-01-01), and back there when done.
    const tab = await visit(who, "/home");
    const wrong = [...await press(tab, "[data-home-sort]"), ...await toHand(tab, key)];
    const all = await until("how many there are to sort", left);
    for (const [as, across, down] of [["known", 150, 0], ["learn", -150, 0], ["later", 0, 150]] as const) {
      const from = await middle(front);
      await tab.drag(from, { x: from.x + across, y: from.y + down });
      await saidOfTheLast(as);
      await still(tab, front);
    }
    wrong.push(...await press(tab, "[data-sort-undo]"));
    await saidOfTheLast("learn");
    await still(tab, front);
    const { x, y } = await middle(key);
    await tab.tap(x, y);
    await sleep(110);
    await tab.tap(x, y);
    await saidOfTheLast("later");
    await still(tab, front);
    const now = await left();
    if (now !== all - 3) wrong.push(`${now} of ${all} cards are left after three were sorted`);
    await until("all three in the database", async () => {
      const { rows } = await db.query<{ kind: string; n: number }>("select sorted_as as kind, count(*)::int as n from public.vocabulary_items where user_id = $1 and sorted_as is not null group by 1 order by 1", [who.id]);
      return rows.map(({ kind, n }) => `${kind} ${n}`).join() === "known 1,later 1,learn 1";
    });
    if (await paid() !== before) wrong.push("sorting was paid for");
    wrong.push(...await press(tab, "[data-act=back]"));
    await until("Home again", () => tab.run(() => location.pathname === "/home"));
    return wrong;
  },
}));

/* A card that asks for the word itself (Chi, 2026-12-31: 複習換花樣): spelled
   out of its letters, first try, which marks the key for it; the reader still
   presses one. The way chosen is the one the next card asks. */
const spelled: Flow = {
  name: "a word is spelled out of its letters",
  async play({ db, visit }) {
    const who = oneOf(READERS, "fr", "yumi-cosmic");
    const tab = await visit(who, "/review");
    const wrong = await press(tab, "[data-review-start-line]");
    wrong.push(...await press(tab, "[data-review-way=spell]"));
    const meaning = await until("what the word means", () => tab.run(() => document.querySelector<HTMLElement>("[data-review-question] p[lang=fr]")?.innerText.trim()));
    const { rows } = await db.query<{ id: string; word: string }>("select id, word from public.vocabulary_items where user_id = $1 and translation = $2", [who.id, meaning]);
    wrong.push(...await toHand(tab, "[data-spell-tile]:not(:disabled)"));
    for (let places = -1; ; places += 1) {
      const next = await tab.run((word: string) => {
        const place = document.querySelector<HTMLButtonElement>("[data-spell-place]:not([data-full])");
        if (!place) return null;
        const letter = [...new Intl.Segmenter("ko").segment(word)][[...place.parentElement!.children].indexOf(place)].segment;
        const tile = [...document.querySelectorAll<HTMLButtonElement>("[data-spell-tile]:not(:disabled)")].find((each) => each.innerText.trim() === letter);
        return tile ? `[data-spell-tile="${tile.dataset.spellTile}"]` : letter;
      }, rows[0].word);
      if (!next || places > 12) break;
      if (!next.startsWith("[")) return [...wrong, `there is no “${next}” to spell “${rows[0].word}” with`];
      await tapOn(tab, next);
      await sleep(120);
    }
    await until("the key for it, marked", () => there(tab, "[data-review-grade][data-suggested]"));
    wrong.push(...await press(tab, "[data-review-grade][data-suggested]"));
    await until("the answer in the database", async () => await count(db, "select count(*)::int as n from public.vocabulary_items where id = $1 and last_review_grade = 'good' and last_reviewed_at > now() - interval '2 minutes'", [rows[0].id]) === 1);
    await until("the next one to spell", () => there(tab, "[data-spell-tile]:not(:disabled)"));
    return wrong;
  },
};

/* Read to its end, the day's story has answered its words: Hard for the one
   that was looked up on the way, Good for the rest, each paid once (Chi,
   2026-12-31: 讀完就算複習過). */
const readThrough: Flow[] = LOOKS.map((look) => ({
  name: `today's story is read to its end · ${named(look)}`,
  async play({ db, visit }) {
    const who = oneOf(READERS, "es", look);
    const answered = (grade: string) => count(db, "select count(*)::int as n from public.vocabulary_items where user_id = $1 and last_review_grade = $2 and last_reviewed_at > now() - interval '2 minutes'", [who.id, grade]);
    const paid = () => count(db, "select coalesce(sum(amount), 0)::int as n from public.yumi_energy_ledger where user_id = $1 and kind = 'review'", [who.id]);
    const before = await paid();
    // By Home's own key for it (Chi, 2027-01-01).
    const tab = await visit(who, "/home");
    const wrong = [...await press(tab, "[data-home-story]"), ...await toHand(tab, "[data-story-finish]")];
    const words = await tab.run(() => new Set([...document.querySelectorAll<HTMLElement>("[data-story-word]")].map((each) => each.dataset.storyWord)).size);
    await tapOn(tab, "[data-story-word]");
    await until("what it means", () => there(tab, "[data-story-card=mine]", false));
    await sleep(900);
    wrong.push(...await press(tab, "[data-story-finish]"), ...await toHand(tab, "[data-story-leave]"));
    const [hard, good] = [await answered("hard"), await answered("good")];
    if (words < 3 || hard !== 1 || good !== words - 1) wrong.push(`of the ${words} words in it ${hard} were answered Hard and ${good} Good`);
    if (await paid() !== before + 3 * words) wrong.push(`${words} words paid ${await paid() - before}`);
    await until("it to be read in the database", async () => await count(db, "select count(*)::int as n from public.daily_stories where user_id = $1 and read_at is not null", [who.id]) === 1);
    // Back on Home, which has nothing more to say of it today.
    wrong.push(...await press(tab, "[data-story-leave]"), ...await toHand(tab, "[data-home-sort]"));
    if (await there(tab, "[data-home-story]")) wrong.push("Home still offers the story that was read");
    return wrong;
  },
}));

/* An invitation opens on its word, and the one large key keeps it (Chi,
   2026-12-31: 第一眼就是那個字). */
const keptFromAnInvitation: Flow = {
  name: "the word of an invitation is kept",
  async play({ db, visit }) {
    const [who, sender] = [oneOf(READERS, "en", "yumi-cosmic"), oneOf(READERS, "fr", "standard")];
    const library = () => count(db, "select count(*)::int as n from public.vocabulary_items where user_id = $1", [who.id]);
    const before = await library();
    const tab = await visit(who, `/a-word-to-invite-you/${samplesOf(sender)["/a-word-to-invite-you/[id]"]}`);
    const wrong = await press(tab, "[data-hello-keep]");
    await until("the word in the library", async () => (await library()) === before + 1);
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

/* It was drawn at its oldest message and ran down to the newest, for most of a
   second (until 2026-12-30). So every frame is looked at, from the first with a
   message in it. */
const atTheNewest: Flow = {
  name: "a conversation opens at its newest message",
  async play({ visit }) {
    const who = oneOf(READERS, "en", "standard");
    const tab = await visit(who, "/messages");
    const watch = () => {
      let [furthest, frames] = [0, 0];
      const look = () => {
        const lines = document.querySelector("section[aria-live=polite]");
        const room = lines ? lines.scrollHeight - lines.clientHeight : 0;
        if (room > 0) {
          furthest = Math.max(furthest, room - lines!.scrollTop);
          if (++frames === 30) document.documentElement.dataset.opened = JSON.stringify([Math.round(furthest), room]);
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    };
    await tab.send("Page.addScriptToEvaluateOnNewDocument", { source: `(${watch.toString()})()` });
    await tab.open(`${APP}/messages/${samplesOf(who)["/messages/[conversationId]"]}`);
    const [furthest, room] = JSON.parse(await until("the conversation", () => tab.run(() => document.documentElement.dataset.opened))) as number[];
    if (room < 300) return [`it has only ${room}px to scroll, too little to tell by`];
    return furthest > 60 ? [`it was seen ${furthest}px above its newest message`] : [];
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

/* Nothing had ever opened this room. Closed half way through its quiz, it left
   Home asking the same words again; Esc on a word's card threw the whole room
   away; and in French its quiz stood below the screen (until 2026-12-31). The
   browser draws no 3D, as this one: the list is the view, and what needs no
   picture is still there. */
const inHerRoom: Flow = {
  name: "Word Yumi asks a word, Home does not ask it again, and Esc goes one step back at a time",
  async play({ db, visit }) {
    const who = oneOf(READERS, "fr", "yumi-cosmic");
    const answers = () => count(db, "select coalesce(sum(review_count), 0)::int as n from public.vocabulary_items where user_id = $1", [who.id]);
    const before = await answers();
    const tab = await visit(who, "/home");
    const cards = () => tab.run(() => Number(/\d+/.exec(document.querySelector<HTMLElement>("[data-home-review]")?.innerText ?? "")?.[0]));
    // The library behind it has a book of cards, with grades of its own.
    const [start, reveal, good, search, found, first] = ["[data-quiz-start]", "[data-quiz-reveal]", "[data-grade=good]", "[data-word-yumi-search]", "button[aria-pressed=true] [lang]", "ul button [lang]"]
      .map((selector) => `.word-yumi-room ${selector}`);
    const back = () => tab.key("Escape", 27);

    const due = await until("how many cards Home has", cards);
    const wrong = await press(tab, "[data-word-yumi-entry]");
    wrong.push(...await toHand(tab, search), ...await press(tab, start), ...await toHand(tab, reveal));
    // Twice, as a quick hand does. The second comes down on a grade, with the word unread.
    const { x, y } = await tab.run((of: string) => {
      const { left, top, width, height } = document.querySelector(of)!.getBoundingClientRect();
      return { x: left + width * 0.62, y: top + height / 2 };
    }, reveal);
    await tab.tap(x, y);
    await sleep(110);
    await tab.tap(x, y);
    await sleep(600);
    if (await answers() !== before) wrong.push("the second of two taps on its key answered the word");
    wrong.push(...await press(tab, good));
    await until("the answer in the database", async () => (await answers()) === before + 1);
    wrong.push(...await toHand(tab, reveal));

    // The quiz, what was searched for, the word that was found; then the room.
    await back();
    await until("the quiz to go", async () => !await there(tab, reveal, false));
    if (!await there(tab, start)) return [...wrong, "Esc in the quiz closed more than the quiz"];
    await write(tab, search, await tab.run((of: string) => document.querySelector<HTMLElement>(of)!.innerText, first));
    await until("the word found", () => there(tab, found));
    await back();
    const field = await until("the field to be empty", () => tab.run((of: string) => {
      const typed = document.querySelector<HTMLInputElement>(of)?.value;
      return typed ? null : { stands: typed === "" };
    }, search));
    if (!field.stands) return [...wrong, "Esc in the search closed the room"];
    for (let steps = 0; steps < 2 && await there(tab, search, false); steps++) {
      await back();
      await sleep(400);
    }
    await until("Home", () => tab.run(() => location.pathname === "/home"));
    const now = await until("how many cards Home has left", cards);
    if (now !== due - 1) wrong.push(`Home had ${due} cards, and has ${now} after one of them was answered in the room`);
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

export const FLOWS: Flow[] = [...setUps, throughTheSetUp, ...homesAtHand, ...hatched, hatchedIn3D, ...lentAHand, ...aCard, ...keptWords, ...fed, ...startInView, reviewed, spelled, ...readThrough, ...sortedByThumb, keptFromAnInvitation, said, atTheNewest, veiled, halfWay, grown, inHerRoom, onAComputer];
