import { useSyncExternalStore } from "react";

import type { Mood } from "@/lib/yumi3d/souls/moves";

import { object, other, type CareWord } from "./careWords";
import { carePreview, getCare, today } from "./petCare";

/* =========================================================
   今天的小狀況 (Chi, 2026-12-31): one small thing a day that one of those
   beside her would like a hand with. It is caught in the rain, or its fur
   is in a knot, or it has the hiccups; it takes the reader a few seconds,
   the two are closer for it (petCare.ts), and it says the name of what was
   used, in the language being learned.

   Chosen once a day, by the hour and the weather there is (a wet pet on a
   wet day), and kept for that day, so it is not another thing each time the
   page opens. One pet a day, not every pet every day: this is a favour, not
   a list of chores. It is never hungry, hurt or sad, and a day on which
   nobody helps is a day like any other.
   ========================================================= */

export type Tool = "towel" | "blanket" | "comb" | "sponge" | "glass" | "lantern" | "fan" | "ball" | "pillow";
export const SITUATIONS = ["wet", "cold", "tangled", "muddy", "hiccups", "dark", "hot", "bored", "sleepy"] as const;
export type SituationKind = (typeof SITUATIONS)[number];
/** What is left to be rubbed off it, drawn on it while it is helped (components/family/PetHelp.tsx). */
export type Mess = "drops" | "mud" | "knots";

export type Situation = {
  tool: Tool;
  /** `rub`: to and fro on it until it is done. `bring`: carried to it. */
  how: "rub" | "bring";
  mood: Mood;
  mess?: Mess;
  /** What it says afterwards: what was used, then two more for other days. */
  words: readonly [CareWord, CareWord, CareWord];
};

export const SITUATION: Readonly<Record<SituationKind, Situation>> = {
  wet: { tool: "towel", how: "rub", mood: "shiver", mess: "drops", words: [
    object("A2", "towel", "毛巾", "toalla", "serviette", "asciugamano", "タオル", "수건"),
    other("B1", "raindrop", "雨滴", "gota de lluvia", "goutte de pluie", "goccia di pioggia", "雨粒", "빗방울"),
    other("B1", "puddle", "水窪", "charco", "flaque", "pozzanghera", "水たまり", "물웅덩이"),
  ] },
  cold: { tool: "blanket", how: "bring", mood: "sneezy", words: [
    object("A2", "blanket", "毯子", "manta", "couverture", "coperta", "毛布", "담요"),
    other("B1", "sneeze", "噴嚏", "estornudo", "éternuement", "starnuto", "くしゃみ", "재채기"),
    other("B2", "warmth", "溫暖", "calidez", "chaleur", "calore", "ぬくもり", "온기"),
  ] },
  tangled: { tool: "comb", how: "rub", mood: "fidget", mess: "knots", words: [
    object("B1", "comb", "梳子", "peine", "peigne", "pettine", "くし", "빗"),
    object("B1", "knot", "結", "nudo", "nœud", "nodo", "結び目", "매듭"),
    other("A2", "tail", "尾巴", "cola", "queue", "coda", "しっぽ", "꼬리"),
  ] },
  muddy: { tool: "sponge", how: "rub", mood: "fidget", mess: "mud", words: [
    object("B1", "sponge", "海綿", "esponja", "éponge", "spugna", "スポンジ", "스펀지"),
    other("B1", "foam", "泡沫", "espuma", "mousse", "schiuma", "泡", "거품"),
    other("B1", "mud", "泥巴", "barro", "boue", "fango", "泥", "진흙"),
  ] },
  hiccups: { tool: "glass", how: "bring", mood: "hiccups", words: [
    object("A2", "glass", "玻璃杯", "vaso", "verre", "bicchiere", "コップ", "유리컵"),
    other("B2", "hiccup", "打嗝", "hipo", "hoquet", "singhiozzo", "しゃっくり", "딸꾹질"),
    other("B2", "sip", "一小口", "sorbo", "gorgée", "sorso", "ひと口", "한 모금"),
  ] },
  dark: { tool: "lantern", how: "bring", mood: "fidget", words: [
    object("B1", "lantern", "提燈", "farol", "lanterne", "lanterna", "ランタン", "랜턴"),
    other("A2", "shadow", "影子", "sombra", "ombre", "ombra", "影", "그림자"),
    other("B1", "moonlight", "月光", "luz de la luna", "clair de lune", "chiaro di luna", "月明かり", "달빛"),
  ] },
  hot: { tool: "fan", how: "rub", mood: "pant", words: [
    object("B1", "fan", "扇子", "abanico", "éventail", "ventaglio", "扇子", "부채"),
    other("B2", "breeze", "微風", "brisa", "brise", "brezza", "そよ風", "산들바람"),
    other("A2", "summer", "夏天", "verano", "été", "estate", "夏", "여름"),
  ] },
  bored: { tool: "ball", how: "bring", mood: "droop", words: [
    object("A2", "ball", "球", "pelota", "balle", "palla", "ボール", "공"),
    object("A2", "toy", "玩具", "juguete", "jouet", "giocattolo", "おもちゃ", "장난감"),
    other("A2", "game", "遊戲", "juego", "jeu", "gioco", "遊び", "놀이"),
  ] },
  sleepy: { tool: "pillow", how: "bring", mood: "droop", words: [
    object("A2", "pillow", "枕頭", "almohada", "oreiller", "cuscino", "枕", "베개"),
    other("B1", "yawn", "哈欠", "bostezo", "bâillement", "sbadiglio", "あくび", "하품"),
    other("A2", "dream", "夢", "sueño", "rêve", "sogno", "夢", "꿈"),
  ] },
};

const WATER: readonly string[] = ["pal-goldfish", "pal-jellyfish", "pal-octopus", "hatch-star-whale", "hatch-axolotl"];
const SHAGGY: readonly string[] = ["pal-fox", "pal-red-panda", "pal-bat", "pal-hummingbird", "hatch-cloud-lamb", "hatch-forest-fawn", "hatch-phoenix", "hatch-parrot"];
const FIERY: readonly string[] = ["hatch-dragon", "hatch-phoenix"];
/** What can happen to whom: a fish is never wet, a snail has no fur to comb. */
export function fits(kind: SituationKind, id: string): boolean {
  switch (kind) {
    case "wet": case "muddy": return !WATER.includes(id) && id !== "pal-firefly-jar";
    case "tangled": return SHAGGY.includes(id);
    case "hot": case "cold": return !FIERY.includes(id);
    case "dark": return id !== "pal-firefly-jar" && id !== "hatch-phoenix";
    default: return true;
  }
}

export type Outside = { hour: number; rain: number; snow: number };
/** What is likely now: the weather and the hour first, the rest on any day. */
export function likely(id: string, { hour, rain, snow }: Outside): SituationKind[] {
  const night = hour >= 20 || hour < 6;
  const now: SituationKind[] = rain > 0.1 ? ["wet", "muddy"] : snow > 0.1 ? ["cold"] : night ? ["dark", "sleepy"] : hour >= 12 && hour < 16 ? ["hot", "bored"] : [];
  const fitting = now.filter(kind => fits(kind, id));
  if (fitting.length) return fitting;
  const any: SituationKind[] = night ? ["cold", "sleepy", "hiccups", "tangled"] : ["tangled", "hiccups", "bored", "muddy", "cold", "hot"];
  return any.filter(kind => fits(kind, id));
}

/** The same number for the same words, on every device. */
export function seedOf(text: string): number {
  let seed = 2166136261;
  for (let i = 0; i < text.length; i += 1) seed = Math.imul(seed ^ text.charCodeAt(i), 16777619);
  return seed >>> 0;
}

export type DayThing = { day: string; id: string; kind: SituationKind };
const KEY = "exchange-notes:pet-day";
let kept: DayThing | null = null;
let read = false;
const listeners = new Set<() => void>();
const isThing = (value: unknown): value is DayThing => {
  const one = value as DayThing | null;
  return !!one && typeof one.day === "string" && typeof one.id === "string" && SITUATIONS.includes(one.kind);
};
function load() {
  if (read || typeof window === "undefined") return;
  read = true;
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    if (isThing(stored)) kept = stored;
  } catch { /* Nothing kept: chosen anew. */ }
}
function keep(thing: DayThing | null) {
  kept = thing;
  if (!carePreview()) try { window.localStorage.setItem(KEY, JSON.stringify(thing)); } catch { /* Chosen again by the same rule. */ }
  for (const listener of listeners) listener();
}

/** Has one of them been helped today already? That was the day's. */
const helpedToday = (day: string) => Object.values(getCare().pets).some(pet => pet.helped === day);

/**
 * Sees to it that the day has its small thing, for one of those beside her.
 * Called when a home is at rest; the same answer however often it is asked.
 */
export function chooseDayThing(beside: readonly string[], outside: Outside, now = Date.now()): DayThing | null {
  load();
  const day = today(now);
  if (!beside.length || helpedToday(day)) return null;
  if (kept?.day === day && beside.includes(kept.id) && fits(kept.kind, kept.id)) return kept;
  const order = [...beside].sort();
  const id = order[seedOf(`who:${day}`) % order.length];
  const kinds = likely(id, outside);
  keep({ day, id, kind: kinds[seedOf(`what:${day}:${id}`) % kinds.length] });
  return kept;
}
/** A review screen's. */
export function dayThingForPreview(id: string, kind: SituationKind) {
  read = true;
  kept = { day: today(), id, kind };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const current = () => { load(); return kept; };
/** The day's thing if it is this one's and still to be done; whether it has been helped is for the caller to ask (useCare). */
export const useDayThing = (): DayThing | null => useSyncExternalStore(subscribe, current, () => null);

/** Which of its three words it says: the tool's own name first, and another for each time it has happened since. */
export function wordOfHelp(kind: SituationKind, known: (word: CareWord) => boolean, day = today()): CareWord {
  const { words } = SITUATION[kind];
  return words.find(word => !known(word)) ?? words[seedOf(`word:${day}`) % words.length];
}
