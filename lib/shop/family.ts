import { useSyncExternalStore } from "react";

import { soulWorld, tellSouls } from "@/lib/yumi3d/souls/world";

import { daysTogether, growthOf, isAnniversary, LAST_STAGE, stageOf, type Companionship, type GrowthStage } from "./growth";
import { noteEgg } from "./eggMoment";
import { tellCare } from "./petCare";
import { tellEgg } from "./soulSigns";
import type { EggState, WardrobeState } from "./wallet";

/* =========================================================
   What Yumi's little ones remember (Chi, 2026-12-10)

   Who lives with her and since when, the friendships the reader has seen
   happen, and the egg: told by every answer the shop's database gives
   (`tellFamily`), kept on the device so that the first frame already shows
   them as big as they are, and read by both homes, the shop and her pieces
   (souls/world.ts).

   A friendship is found by seeing it (`metFriends`): kept here at once, and
   sent to the account as soon as it can be. Nothing found is ever lost to
   an older answer: what the device knows and what the account knows are put
   together.

   No database client here and no three.js: it is on the homes' first render.
   ========================================================= */

const KEY = "exchange-notes:yumi-family";

/** How many pairs of pieces know each other (souls/friends.ts, which is only fetched with her scene). */
export const FRIENDSHIPS_IN_ALL = 63;

/**
 * `assumed`: never watched, only taken to be as it was when this device
 * first heard of it; the account's word goes before it (2026-12-18).
 */
type Seen = { stage: GrowthStage; day: number; assumed?: true };
type Family = {
  companions: Readonly<Record<string, Companionship>>;
  friends: readonly string[];
  /** Found here and not yet told to the account. */
  unsent: readonly string[];
  /** Forms watched evolving here and not yet told to the account. */
  unsentForms: Readonly<Record<string, GrowthStage>>;
  egg: EggState | null;
  /** What has been said about each already: the size it had, and the day last kept. */
  seen: Readonly<Record<string, Seen>>;
  /** Whether the account has answered since the page opened: until then no egg only means none heard of. */
  told: boolean;
};

const NONE: Family = { companions: {}, friends: [], unsent: [], unsentForms: {}, egg: null, seen: {}, told: false };
let family: Family = NONE;
let hydrated = false;
let keeping = true;
const listeners = new Set<() => void>();
/* The sixty-three themselves are souls/friends.ts, which comes with her scene: here a pair is only known by its shape. */
const isPair = (id: string) => /^[a-z0-9-]+\+[a-z0-9-]+$/.test(id);

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const pairs = (value: unknown) => (Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === "string" && isPair(id)))] : []);

/** Whose evolution is playing: already in its new form under the film's cover, though it has not been told yet. */
let covered: Readonly<Record<string, GrowthStage>> = {};

/**
 * The form one is shown in (Chi, 2026-12-15: 該寵物應該保持尚未進化的樣子).
 * The words it has had may be enough for the next, but it keeps the form the
 * reader last saw until its evolution has been watched on the home.
 */
export function formOf(id: string): GrowthStage {
  hydrate();
  return formIn(family, id);
}
function formIn(of: Family, id: string): GrowthStage {
  const one = of.companions[id];
  if (!one) return 0;
  const stage = stageOf(growthOf(one));
  return Math.min(stage, covered[id] ?? of.seen[id]?.stage ?? stage) as GrowthStage;
}

function tellPieces() {
  const grown: Record<string, GrowthStage> = {};
  for (const id of Object.keys(family.companions)) grown[id] = formIn(family, id);
  tellSouls({ grown });
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    if (!isRecord(kept)) return;
    const companions: Record<string, Companionship> = {};
    for (const [id, one] of Object.entries(isRecord(kept.companions) ? kept.companions : {})) {
      if (isRecord(one) && Number.isFinite(one.since) && Number.isFinite(one.words)) companions[id] = { since: one.since as number, words: one.words as number, ...(Number.isFinite(one.reviewed) ? { reviewed: one.reviewed as number } : {}) };
    }
    const seen: Record<string, Seen> = {};
    for (const [id, one] of Object.entries(isRecord(kept.seen) ? kept.seen : {})) {
      if (isRecord(one) && Number.isFinite(one.stage) && Number.isFinite(one.day)) {
        seen[id] = { stage: one.stage as GrowthStage, day: one.day as number, ...(one.assumed === true ? { assumed: true as const } : {}) };
      }
    }
    const unsentForms: Record<string, GrowthStage> = {};
    for (const [id, stage] of Object.entries(isRecord(kept.unsentForms) ? kept.unsentForms : {})) {
      if (Number.isInteger(stage) && (stage as number) >= 0 && (stage as number) <= LAST_STAGE) unsentForms[id] = stage as GrowthStage;
    }
    family = { companions, friends: pairs(kept.friends), unsent: pairs(kept.unsent), unsentForms, egg: null, seen, told: false };
    tellPieces();
  } catch {
    // Nothing kept, or something else's: the account will say.
  }
}

function become(next: Partial<Family>) {
  family = { ...family, ...next };
  if (keeping) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ companions: family.companions, friends: family.friends, unsent: family.unsent, unsentForms: family.unsentForms, seen: family.seen }));
    } catch {
      // Private browsing or a full disk: the account still knows.
    }
  }
  for (const listener of listeners) listener();
}

/** What the database says, whenever it has been asked. */
export function tellFamily(state: Pick<WardrobeState, "companions" | "friends" | "egg"> & Partial<Pick<WardrobeState, "formsSeen" | "care">>) {
  hydrate();
  tellCare(state.care);
  const friends = [...new Set([...state.friends.filter(id => isPair(id)), ...family.friends])];
  const unsent = friends.filter(id => !state.friends.includes(id));
  const kept = state.formsSeen ?? {};
  const unsentForms = Object.fromEntries(Object.entries(family.unsentForms).filter(([id, stage]) => (kept[id] ?? -1) < stage)) as Record<string, GrowthStage>;
  const seen: Record<string, Seen> = {};
  for (const [id, one] of Object.entries(state.companions)) {
    const here = family.seen[id];
    const day = here?.day ?? daysTogether(one.since);
    /*
     * The form watched is the highest anyone knows of: the account's (watched
     * on any device), this device's own, and one watched here not yet sent.
     * One this device only assumed gives way to the account's. Someone nobody
     * has watched starts as they are: nothing is announced that happened
     * before (2026-12-18: kept with the account, the 2026-12-17 audit).
     */
    const watched = Math.max(kept[id] ?? -1, here && !here.assumed ? here.stage : -1, unsentForms[id] ?? -1);
    if (watched >= 0) seen[id] = { stage: watched as GrowthStage, day };
    else seen[id] = here ?? { stage: stageOf(growthOf(one)), day, assumed: true };
  }
  const before = family.egg;
  become({ companions: state.companions, friends, unsent, unsentForms, egg: state.egg, seen, told: true });
  tellPieces();
  tellEgg(state.egg);
  noteEgg(before, state.egg);
  if (unsent.length) sendFriends();
  if (Object.keys(unsentForms).length) sendForms();
}

/** Asks the account who lives with her now and how far the egg has come. Without a signal, nothing changes. */
export async function askFamily(): Promise<void> {
  if (!keeping) return;
  const [{ createSupabaseWallet }, { createClient }] = await Promise.all([import("./wallet"), import("@/lib/supabase/client")]);
  tellFamily(await createSupabaseWallet(createClient()).load());
}

let sendingForms = 0;
/** Tells the account the forms watched here; whatever does not reach it is tried with the next answer. */
function sendForms() {
  if (!keeping || typeof window === "undefined") return;
  window.clearTimeout(sendingForms);
  sendingForms = window.setTimeout(() => {
    const asked = Object.entries(family.unsentForms);
    if (!asked.length || !navigator.onLine) return;
    void Promise.all([import("./wallet"), import("@/lib/supabase/client")])
      .then(([{ createSupabaseWallet }, { createClient }]) => {
        const wallet = createSupabaseWallet(createClient());
        return Promise.all(asked.map(([id, stage]) => wallet.see(id, stage).then(kept => [id, kept] as const)));
      })
      .then(answers => {
        const left = { ...family.unsentForms };
        for (const [id, kept] of answers) if ((left[id] ?? -1) <= kept) delete left[id];
        become({ unsentForms: left });
      })
      // Signed out, no signal, or a database that does not know it yet: the next answer tries again.
      .catch(() => undefined);
  }, 1_000);
}

/** A review screen's family: in memory only, and nobody is asked. */
export function familyForPreview(next: Partial<Pick<Family, "companions" | "friends" | "egg" | "seen">>) {
  hydrated = true;
  keeping = false;
  const before = family.egg;
  become({ ...NONE, ...next, told: true });
  tellPieces();
  tellEgg(family.egg);
  noteEgg(before, family.egg);
}

/** True on a review screen: nothing here is anyone's, and nothing is saved. */
export const familyIsPreview = () => !keeping;

// ------------------------------------------------------------ friendships

let sending = 0;
function sendFriends() {
  if (!keeping || typeof window === "undefined") return;
  window.clearTimeout(sending);
  // Found in a row, they are told together; and not in the middle of what they do.
  sending = window.setTimeout(() => {
    const asked = family.unsent;
    if (!asked.length || !navigator.onLine) return;
    void Promise.all([import("./wallet"), import("@/lib/supabase/client")])
      .then(([{ createSupabaseWallet }, { createClient }]) => createSupabaseWallet(createClient()).meet(asked))
      .then(known => become({ unsent: family.unsent.filter(id => !known.includes(id)) }))
      // Signed out, no signal, or a database that does not know them yet: the next answer tries again.
      .catch(() => undefined);
  }, 2_500);
}

const found = new Set<(id: string) => void>();
/** Hears each friendship the first time the reader sees it. */
export function onFriendsFound(listener: (id: string) => void) {
  found.add(listener);
  return () => { found.delete(listener); };
}

/** Two pieces have begun what they do together, in front of the reader. True the first time. */
export function metFriends(id: string): boolean {
  hydrate();
  if (!isPair(id) || family.friends.includes(id)) return false;
  become({ friends: [...family.friends, id], unsent: [...family.unsent, id] });
  sendFriends();
  for (const listener of found) listener(id);
  return true;
}

// ------------------------------------------------------------ growing up

/** One that has had the words for its next form, and waits in the one it has: `from`, where its evolution starts (components/family/EvolutionStage.tsx). */
export type Grew = { kind: "grew"; id: string; stage: Exclude<GrowthStage, 0>; words: number; from: GrowthStage };
export type FamilyNews = Grew | { kind: "day"; id: string; day: number };

const wornFirst = (ids: string[], worn: readonly string[]) => ids.sort((a, b) => Number(worn.includes(b)) - Number(worn.includes(a)));

/**
 * Those ready to evolve, whoever is worn first (Chi, 2026-12-15: 返回主頁去
 * 進化 · 點牠才進化). They wait as they are: one evolves when the reader taps
 * it on the home, and nothing is announced of it there before that.
 */
export function ripePets(of: Family = read(), worn: readonly string[] = []): Grew[] {
  return wornFirst(Object.keys(of.companions), worn).flatMap((id): Grew[] => {
    const { words } = of.companions[id], stage = stageOf(growthOf(of.companions[id])), from = of.seen[id]?.stage ?? stage;
    return stage > from ? [{ kind: "grew", id, stage: stage as Grew["stage"], words, from }] : [];
  });
}

/** Its evolution has begun, over everything: she is dressed in its new form out of sight. Null: it was left half way, and is as it was. */
export function coverForm(id: string, stage: GrowthStage | null) {
  const next = { ...covered };
  if (stage === null) delete next[id];
  else next[id] = stage;
  covered = next;
  tellPieces();
}

/** A day worth keeping that has not been said yet, whoever is worn first. */
export function familyNews(worn: readonly string[], now = Date.now()): FamilyNews | null {
  hydrate();
  for (const id of wornFirst(Object.keys(family.companions), worn)) {
    const day = daysTogether(family.companions[id].since, now);
    if (isAnniversary(day) && family.seen[id]?.day !== day) return { kind: "day", id, day };
  }
  return null;
}

/** It has been said; one that has grown is in its new form from now on. */
export function heardNews(news: FamilyNews, now = Date.now()) {
  const one = family.companions[news.id];
  if (!one) return;
  const before = family.seen[news.id];
  const watched = news.kind === "grew";
  // Watched already (the film's name, then its end; a note answered): once is enough.
  if (watched && before && !before.assumed && before.stage >= news.stage) return;
  become({
    seen: { ...family.seen, [news.id]: {
      stage: watched ? news.stage : before?.stage ?? stageOf(growthOf(one)),
      day: news.kind === "day" ? daysTogether(one.since, now) : before?.day ?? 0,
      ...(!watched && before?.assumed ? { assumed: true as const } : {}),
    } },
    ...(watched ? { unsentForms: { ...family.unsentForms, [news.id]: news.stage } } : {}),
  });
  if (watched) {
    coverForm(news.id, null);
    sendForms();
  }
}

/** Whether another word would bring someone on. */
export const familyIsGrowing = ({ companions } = family) => Object.values(companions).some(one => stageOf(growthOf(one)) < LAST_STAGE);

// ------------------------------------------------------------ for React

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const read = () => { hydrate(); return family; };
/** How big each of them is as far as this device knows, for something that has to be ready for it. */
export function keptSizes(): Readonly<Record<string, number>> {
  hydrate();
  return soulWorld().grown;
}
/* The server knows nobody, and the first client render agrees with it. */
export const useFamily = () => useSyncExternalStore(subscribe, read, () => NONE);
export const getFamily = read;

/** The egg, once it has had all its words. */
export function readyEgg(egg: EggState | null): EggState | null {
  return egg && egg.words >= egg.needed ? egg : null;
}
