import { reviewWords } from "@/components/home/yumi/reviewWords";
import { eggClue, isLittleOne } from "@/lib/shop/companionCollection";
import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { wordsForPreview } from "@/lib/shop/companionWords";
import { cardStoodAt } from "@/lib/shop/eggMoment";
import { familyForPreview } from "@/lib/shop/family";
import { tellSouls } from "@/lib/yumi3d/souls/world";
import { growthOf, stageOf, type Companionship, type GrowthStage } from "@/lib/shop/growth";
import { broughtForPreview, petWordsForPreview, type DiaryLine } from "@/lib/shop/petWords";
import { careForPreview, today, type PetCare } from "@/lib/shop/petCare";
import { dayThingForPreview, SITUATIONS, type SituationKind } from "@/lib/shop/petSituations";
import { CARDS } from "@/lib/shop/postcards";
import { awayForPreview } from "@/lib/home/lastHome";
import type { BroughtWord, WordLevel } from "@/lib/shop/petWordLevels";
import { wearForPreview } from "@/lib/shop/wornOutfit";
import type { LanguageCode } from "@/lib/languages";

/* A family for the review screens, from the address, so that none of this has
   to be tried on anyone's account:
   ?wear=pal-fox,hatch-dragon · &words=120 (with each of them) · &days=34 ·
   &egg=27 (of &needed=27, with &who=hatch-parrot in it; &next=1 keeps one more word after a moment) · &friends=a+b,c+d · &grew=1 (it has had the words for
   its next form and waits to be tapped, in the first one or in &from=2) · &diary=1 (a few days of its diary, and a word it is keeping) ·
   &bond=44 (how close each is) · &name=Mochi (the first one's) · &help=wet (the day's small thing, for the first of them) ·
   &cards=3 (postcards brought, the newest not read; or their names, a+b) · &away=3 (days since the last visit) */

/* The words a companion brings on a review screen, in each language it may be
   learning (no server is asked): two of each level, meanings in Chinese. */
const BROUGHT: readonly [WordLevel, Record<LanguageCode, string>][] = [
  ["A2", { en: "rainbow", es: "arcoíris", fr: "arc-en-ciel", it: "arcobaleno", ja: "虹", ko: "무지개", "zh-TW": "彩虹" }],
  ["A2", { en: "neighbor", es: "vecino", fr: "voisin", it: "vicino", ja: "隣人", ko: "이웃", "zh-TW": "鄰居" }],
  ["B1", { en: "recipe", es: "receta", fr: "recette", it: "ricetta", ja: "レシピ", ko: "레시피", "zh-TW": "食譜" }],
  ["B1", { en: "habit", es: "hábito", fr: "habitude", it: "abitudine", ja: "習慣", ko: "습관", "zh-TW": "習慣" }],
  ["B2", { en: "itinerary", es: "itinerario", fr: "itinéraire", it: "itinerario", ja: "旅程", ko: "여행 일정", "zh-TW": "行程" }],
  ["B2", { en: "courage", es: "valentía", fr: "courage", it: "coraggio", ja: "勇気", ko: "용기", "zh-TW": "勇氣" }],
];
const reviewBrought = (): BroughtWord[] => BROUGHT.flatMap(([level, forms]) => (Object.keys(forms) as LanguageCode[]).map(language => ({
  term: forms[language],
  translation: language === "zh-TW" ? forms.en : forms["zh-TW"],
  termLanguage: language,
  translationLanguage: language === "zh-TW" ? "en" : "zh-TW",
  partOfSpeech: "noun" as const,
  category: "other" as const,
  level,
})));

function reviewDiary(): DiaryLine[] {
  const day = 86_400_000, now = Date.now();
  const line = (ago: number, kind: DiaryLine["kind"], index: number, level?: WordLevel): DiaryLine => {
    const item = reviewWords[index];
    return { at: now - ago, kind, text: item.word, meaning: item.translation, lang: item.word_language, meaningLang: item.translation_language, ...(level ? { level } : {}) };
  };
  return [line(60_000, "remembered", 4), line(2 * 60_000, "kept", 9, "B1"), line(day, "forgot", 1), line(day + 60_000, "wish", 6, "A2"), line(2 * day, "remembered", 0)];
}
export function familyFromAddress() {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  if (!params.has("wear") && !params.has("egg")) return;
  const words = Number(params.get("words")) || 0, reviewed = Number(params.get("reviewed")) || 0, days = Math.max(1, Number(params.get("days")) || 1);
  const outfit: Record<string, string> = {};
  const companions: Record<string, Companionship> = {};
  const seen: Record<string, { stage: GrowthStage; day: number }> = {};
  for (const id of params.get("wear")?.split(",") ?? []) {
    const item = shopItem(id);
    if (!item) continue;
    outfit[item.slot] = id;
    if (!isLittleOne(id)) continue;
    const one = companions[id] = { since: Date.now() - (days - 1) * 86_400_000, words, reviewed }, stage = stageOf(growthOf(one));
    seen[id] = { stage: params.get("grew") === "1" ? Math.min(stage, Number(params.get("from")) || 0) as GrowthStage : stage, day: 0 };
  }
  const kept = Number(params.get("egg")) || 0, needed = Number(params.get("needed")) || 27;
  wearForPreview(outfit as YumiOutfit);
  wordsForPreview(reviewWords);
  if (params.get("diary") === "1") {
    petWordsForPreview(Object.fromEntries(Object.keys(companions).map(id => [id, { diary: reviewDiary(), held: [{ id: reviewWords[1].id, at: 0 }] }])));
  }
  const friends = (params.get("friends") ?? "").replace(/ /g, "+").split(",").filter(Boolean);
  const eggAt = (words: number) => (params.has("egg") ? { id: "preview-egg", words, needed, ...eggClue(params.get("who") ?? "hatch-parrot", words, needed) } : null);
  familyForPreview({ companions, seen, friends, egg: eggAt(kept) });
  /* One more word kept, as the database would answer it: the egg's moment
     plays (components/family/EggMoment.tsx). `&next=1` keeps one a moment
     after the page opens; window.__eggWord() keeps another each time. */
  let eggWords = kept;
  const keepOne = () => {
    // The word kept, which the light carries into the egg from where its cookie card stands.
    tellSouls({ word: reviewWords[(eggWords + 3) % reviewWords.length].word });
    cardStoodAt(window.innerWidth - 90, 88);
    eggWords = Math.min(needed, eggWords + 1);
    familyForPreview({ companions, seen, friends, egg: eggAt(eggWords) });
  };
  (window as unknown as { __eggWord?: () => void }).__eggWord = keepOne;
  broughtForPreview(reviewBrought(), keepOne);
  // How it is looked after (lib/shop/petCare.ts): nothing of it is kept.
  const little = Object.keys(companions), bond = Number(params.get("bond")) || 0, name = params.get("name");
  const pet = (id: string): PetCare => ({ name: id === little[0] && name ? name : null, bond, helped: null, helpedWith: null, stroked: null, spots: [] });
  const asked = (params.get("cards") ?? "").replace(/ /g, "+"), many = Number(asked);
  const brought = !asked ? [] : Number.isFinite(many) ? Array.from({ length: Math.min(many, CARDS.length) }, (_, i) => CARDS[(i * 17 + 4) % CARDS.length]) : asked.split("+").filter(id => CARDS.includes(id));
  careForPreview({
    day: today(),
    pets: Object.fromEntries(little.map(id => [id, pet(id)])),
    cards: little.length ? brought.map((card, i) => ({ card, item: little[i % little.length], on: today(Date.now() - i * 86_400_000), read: i > 0 })) : [],
  });
  const help = params.get("help") as SituationKind | null;
  if (help && SITUATIONS.includes(help) && little[0]) dayThingForPreview(little[0], help);
  awayForPreview(Number(params.get("away")) || 0);
  if (params.get("next") === "1") window.setTimeout(keepOne, 2_600);
}
