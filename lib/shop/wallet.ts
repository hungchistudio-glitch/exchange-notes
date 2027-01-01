import type { SupabaseClient } from "@supabase/supabase-js";

import { cleanOutfit, shopItem, type YumiOutfit } from "./catalog";
import { EGG_ID, EGG_VOICES, HATCHLING_ITEMS, allHatched, eggClue, eggNeeds, isHatchling, isLittleOne, type EggClue } from "./companionCollection";
import type { Companionship } from "./growth";
import { NO_CARE, readCare, type CareKind, type CareState } from "./petCare";
import { isMythic } from "./mythicCollection";
import { JOURNEY_GIFT } from "@/lib/journey/gift";
import { isNightscale } from "./nightscaleCollection";
import { isStarweaver } from "./starweaverCollection";

/* =========================================================
   Energy cookies, and what they have bought

   Cookies come from one ledger on the server (lib/shop/energy.ts for the
   rules, supabase/migrations/*_yumi_energy_ledger.sql for the ledger): the
   first save of a word, a review round passed in full, Hangyumi's letters
   (lib/hangyumi), and one day paid supply. Nothing in the browser can write to it, so a balance cannot be
   raised by writing a number, and nothing earned is taken back when a word
   is deleted. A purchase never touches a word, a review or Yumi's feeding.

   Every write goes through a database function that locks the reader's row
   (supabase/migrations/*_yumi_shop.sql): two taps, two tabs or two devices
   buying at once cannot charge twice or go below zero, and a piece already
   owned is never charged again. The browser is never trusted with a price.
   ========================================================= */

/** The egg the reader is bringing up: words kept since it was bought, of those it needs, and what its shell has let out so far. */
export type EggState = { id: string; words: number; needed: number } & Partial<EggClue>;

export type WardrobeState = {
  /** From saving and reviewing words, including what was there before the ledger. */
  earned: number;
  /** From paid energy supply; kept apart so it can never pass for learning. */
  paid: number;
  /** From Hangyumi; a game, so it is not learning either. */
  game: number;
  spent: number;
  balance: number;
  owned: string[];
  outfit: YumiOutfit;
  /** Null without one (and on a database that does not know eggs yet). */
  egg: EggState | null;
  /** The companions and hatchlings owned: since when, and the words kept in that time (growth.ts). */
  companions: Record<string, Companionship>;
  /** The friendships seen (lib/yumi3d/souls/friends.ts), in the order they were met. */
  friends: string[];
  /**
   * The highest form each little one has been watched evolving into, kept
   * with the account (private.yumi_forms_seen, 2026-12-18); absent for one
   * nobody has watched since then, and on a database that does not know it.
   */
  formsSeen: Record<string, number>;
  /** How each has been looked after, and the postcards they brought (petCare.ts); absent on a database that does not know of it. */
  care?: CareState;
};

export type BuyStatus = "bought" | "owned" | "insufficient";

export type BuyResult = { status: BuyStatus; state: WardrobeState };

/** `item` is who came out; null while the egg still waits for words. */
export type HatchResult = { item: string | null; state: WardrobeState };

export type ShopWallet = {
  load(): Promise<WardrobeState>;
  buy(itemId: string): Promise<BuyResult>;
  wear(outfit: YumiOutfit): Promise<WardrobeState>;
  /** Opens an egg that has had its words. Asked twice, it answers the same. */
  hatch(eggId: string): Promise<HatchResult>;
  /** Keeps friendships seen; answers with every one met so far. */
  meet(pairs: readonly string[]): Promise<string[]>;
  /** Keeps the form a little one was watched evolving into; answers the form kept. */
  see(itemId: string, stage: number): Promise<number>;
  /** Names a little one, or takes its name back (""). */
  name(itemId: string, name: string): Promise<CareState>;
  /** Something done for one of them; `closer`, whether it was a step of the bond. */
  care(itemId: string, kind: CareKind, detail: string | null, day: string): Promise<{ closer: boolean; care: CareState }>;
  /** One of them is home with a postcard: one a day, each picture once. */
  postcard(itemId: string, cardId: string, day: string): Promise<{ arrived: boolean; care: CareState }>;
};

/** The database functions are not there yet: try-on works, buying waits. */
export class ShopClosedError extends Error {
  constructor() {
    super("The shop's database functions are not available.");
    this.name = "ShopClosedError";
  }
}

function readEgg(value: unknown): EggState | null {
  const row = value as Partial<Record<keyof EggState, unknown>> | null | undefined;
  if (!row || typeof row.id !== "string") return null;
  const needed = Math.max(1, Math.floor(Number(row.needed)) || eggNeeds(Infinity));
  const tone = typeof row.tone === "string" && /^#[0-9a-f]{6}$/i.test(row.tone) ? row.tone : null;
  const voice = EGG_VOICES.find(known => known === row.voice) ?? null;
  return { id: row.id, needed, words: Math.min(needed, Math.max(0, Math.floor(Number(row.words)) || 0)), tone, voice };
}

const readFriends = (value: unknown) => (Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : []);

function readCompanions(value: unknown): Record<string, Companionship> {
  const companions: Record<string, Companionship> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return companions;
  const count = (given: unknown) => Math.max(0, Math.floor(Number(given)) || 0);
  for (const [id, one] of Object.entries(value as Record<string, { since?: unknown; words?: unknown; reviewed?: unknown } | null>)) {
    const since = Date.parse(String(one?.since ?? ""));
    if (isLittleOne(id) && Number.isFinite(since)) companions[id] = { since, words: count(one?.words), reviewed: count(one?.reviewed) };
  }
  return companions;
}

function readFormsSeen(value: unknown): Record<string, number> {
  const seen: Record<string, number> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return seen;
  for (const [id, one] of Object.entries(value as Record<string, { seen?: unknown } | null>)) {
    const stage = Number(one?.seen);
    if (isLittleOne(id) && one?.seen !== null && one?.seen !== undefined && Number.isInteger(stage) && stage >= 0 && stage <= 4) seen[id] = stage;
  }
  return seen;
}

function readState(value: unknown): WardrobeState {
  const row = (value ?? {}) as Record<string, unknown>;
  const number = (key: string) => {
    const n = Number(row[key]);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  };
  const owned = Array.isArray(row.owned)
    ? row.owned.filter((id): id is string => typeof id === "string" && !!shopItem(id))
    : [];
  return {
    earned: number("earned"),
    paid: number("paid"),
    game: number("game"),
    spent: number("spent"),
    balance: number("balance"),
    owned,
    outfit: cleanOutfit(row.outfit),
    egg: readEgg(row.egg),
    // Absent on a database that does not know them yet.
    companions: readCompanions(row.companions),
    friends: readFriends(row.friends),
    formsSeen: readFormsSeen(row.companions),
    care: readCare(row.care) ?? undefined,
  };
}

/** PostgREST answers PGRST202 for a function it does not know. */
function isMissingFunction(error: { code?: string } | null) {
  return error?.code === "PGRST202" || error?.code === "42883";
}

export function createSupabaseWallet(supabase: SupabaseClient): ShopWallet {
  async function call(name: string, args?: Record<string, unknown>) {
    const { data, error } = await supabase.rpc(name, args);
    if (isMissingFunction(error)) throw new ShopClosedError();
    if (error) throw new Error(error.message);
    return data;
  }

  return {
    async load() {
      return readState(await call("get_yumi_wardrobe"));
    },
    async buy(itemId) {
      const data = (await call("buy_yumi_item", { p_item_id: itemId })) as Record<string, unknown> | null;
      const status = data?.status;
      if (status !== "bought" && status !== "owned" && status !== "insufficient") {
        throw new Error("Invalid shop purchase result.");
      }
      return {
        status: status === "owned" || status === "insufficient" ? status : "bought",
        state: readState(data?.state),
      };
    },
    async wear(outfit) {
      return readState(await call("wear_yumi_outfit", { p_outfit: cleanOutfit(outfit) }));
    },
    async hatch(eggId) {
      const data = (await call("hatch_yumi_egg", { p_egg_id: eggId })) as Record<string, unknown> | null;
      if (data?.status !== "hatched" && data?.status !== "waiting") throw new Error("Invalid hatching result.");
      const item = typeof data.item === "string" && isHatchling(data.item) ? data.item : null;
      if (data.status === "hatched" && !item) throw new Error("Invalid hatching result.");
      return { item, state: readState(data.state) };
    },
    async meet(pairs) {
      return readFriends(await call("meet_yumi_friends", { p_pairs: pairs }));
    },
    async see(itemId, stage) {
      return Number(await call("see_yumi_form", { p_item: itemId, p_stage: stage })) || 0;
    },
    async name(itemId, name) {
      return readCare(await call("name_yumi_pet", { p_item: itemId, p_name: name })) ?? NO_CARE;
    },
    async care(itemId, kind, detail, day) {
      const data = (await call("care_for_yumi_pet", { p_item: itemId, p_kind: kind, p_detail: detail, p_day: day })) as Record<string, unknown> | null;
      const care = readCare(data?.care);
      if (!care) throw new Error("Invalid care result.");
      return { closer: data?.closer === true, care };
    },
    async postcard(itemId, cardId, day) {
      const data = (await call("receive_yumi_postcard", { p_item: itemId, p_card: cardId, p_day: day })) as Record<string, unknown> | null;
      const care = readCare(data?.care);
      if (!care) throw new Error("Invalid postcard result.");
      return { arrived: data?.arrived === true, care };
    },
  };
}

/**
 * The egg brought home from the landing page, with whoever was met there in
 * it (`*_landing_first_egg.sql`): a gift, and only ever a first egg. `given`
 * is false for a reader who has had one already.
 */
export async function claimLandingEgg(supabase: SupabaseClient, itemId: string): Promise<{ given: boolean; state: WardrobeState }> {
  const { data, error } = await supabase.rpc("claim_landing_egg", { p_item_id: itemId });
  if (isMissingFunction(error)) throw new ShopClosedError();
  if (error) throw new Error(error.message);
  const answer = data as Record<string, unknown> | null;
  if (answer?.status !== "given" && answer?.status !== "already") throw new Error("Invalid first egg result.");
  return { given: answer.status === "given", state: readState(answer.state) };
}

/**
 * The review screen's wallet: the same rules, in memory, so the whole flow
 * can be tried without an account and without touching anyone's cookies.
 */
export function createPreviewWallet(startingBalance = 240, startOwned: readonly string[] = [], eggWords = 0, startOutfit: YumiOutfit = {}): ShopWallet {
  const unmet = (owned: readonly string[]) => HATCHLING_ITEMS.filter(piece => !owned.includes(piece.id));
  let inside = "";
  /** An egg with somebody in it, who shows through as the words come (the database's `yumi_egg_state`). */
  const lay = (owned: readonly string[]): EggState => {
    const left = unmet(owned), needed = eggNeeds(HATCHLING_ITEMS.length - left.length), words = Math.min(needed, eggWords);
    inside = left[Math.floor(Math.random() * left.length)]?.id ?? "";
    return { id: "preview", words, needed, ...eggClue(inside, words, needed) };
  };
  let state: WardrobeState = {
    earned: startingBalance, paid: 0, game: 0, spent: 0, balance: startingBalance, owned: [...startOwned], outfit: startOutfit,
    egg: startOwned.includes(EGG_ID) ? lay(startOwned) : null,
    companions: Object.fromEntries(startOwned.filter(isLittleOne).map(id => [id, { since: Date.now(), words: 0 }])),
    friends: [],
    formsSeen: {},
    care: NO_CARE,
  };
  const settle = () => new Promise(resolve => setTimeout(resolve, 260));

  return {
    async load() {
      await settle();
      return state;
    },
    async buy(itemId) {
      await settle();
      const item = shopItem(itemId);
      /* Limited pieces are won, never sold: the database refuses them too. */
      if (!item || isMythic(itemId) || isStarweaver(itemId) || isNightscale(itemId) || isHatchling(itemId) || itemId === JOURNEY_GIFT) throw new Error("Unknown item.");
      if (state.owned.includes(itemId)) return { status: "owned", state };
      if (itemId === EGG_ID && allHatched(new Set(state.owned))) throw new Error("Every egg has hatched.");
      if (state.balance < item.price) return { status: "insufficient", state };
      state = {
        ...state,
        spent: state.spent + item.price,
        balance: state.balance - item.price,
        owned: [...state.owned, itemId],
        companions: isLittleOne(itemId) ? { ...state.companions, [itemId]: { since: Date.now(), words: 0 } } : state.companions,
        egg: itemId === EGG_ID ? lay(state.owned) : state.egg,
      };
      return { status: "bought", state };
    },
    async wear(outfit) {
      await settle();
      const clean = cleanOutfit(outfit);
      const next: YumiOutfit = {};
      for (const [slot, id] of Object.entries(clean)) {
        if (id && state.owned.includes(id)) next[slot as keyof YumiOutfit] = id;
      }
      state = { ...state, outfit: next };
      return state;
    },
    async hatch() {
      await settle();
      if (!state.egg || state.egg.words < state.egg.needed) return { item: null, state };
      const item = inside;
      const outfit = Object.fromEntries(Object.entries(state.outfit).filter(([, id]) => id !== EGG_ID)) as YumiOutfit;
      state = { ...state, egg: null, outfit, companions: { ...state.companions, [item]: { since: Date.now(), words: 0 } }, owned: [...state.owned.filter(id => id !== EGG_ID), item] };
      return { item, state };
    },
    async meet(pairs) {
      await settle();
      state = { ...state, friends: [...new Set([...state.friends, ...pairs])] };
      return state.friends;
    },
    async see(itemId, stage) {
      await settle();
      const kept = Math.max(state.formsSeen[itemId] ?? 0, stage);
      state = { ...state, formsSeen: { ...state.formsSeen, [itemId]: kept } };
      return kept;
    },
    // Looked after on the page alone (petCare.ts, careForPreview): nobody asks this wallet.
    async name() { return NO_CARE; },
    async care() { return { closer: false, care: NO_CARE }; },
    async postcard() { return { arrived: false, care: NO_CARE }; },
  };
}
