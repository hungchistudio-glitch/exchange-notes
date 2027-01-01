import type { InterfaceLanguage } from "@/lib/appPreferences";
import type { LanguageCode } from "@/lib/languages";

import { object, other, type CareWord } from "./careWords";
import { seedOf } from "./petSituations";

/* =========================================================
   出門帶明信片 (Chi, 2026-12-31): a pet that is resting at home goes out by
   itself, and is back the next day with a postcard and a word.

   Forty-two cards: fourteen places, two for each language the app teaches,
   each in the morning, at dusk and at night. The place is a small model,
   lit and photographed (scripts/pet-care/postcards.py, public/postcards/*.webp); whoever
   went stands in front of it, in the form it has (components/family/PostcardFront.tsx).
   Each has a word of its own, in all seven languages. Places where the
   language being learned is spoken come first. Each card comes once: a book
   that is filled, not a wheel that is spun.
   ========================================================= */

export const LIGHTS = ["morning", "dusk", "night"] as const;
export type CardLight = (typeof LIGHTS)[number];

export type Place = {
  id: string;
  /** What is spoken there. */
  speaks: LanguageCode;
  names: Readonly<Record<InterfaceLanguage, string>>;
  /** Its words, in the order of LIGHTS. */
  words: readonly [CareWord, CareWord, CareWord];
};
const named = (en: string, zh: string, es: string, fr: string, it: string, ja: string, ko: string) =>
  ({ english: en, "traditional-chinese": zh, spanish: es, french: fr, italian: it, japanese: ja, korean: ko }) as const;

export const PLACES: readonly Place[] = [
  { id: "london", speaks: "en", names: named("London", "倫敦", "Londres", "Londres", "Londra", "ロンドン", "런던"), words: [
    object("A2", "umbrella", "雨傘", "paraguas", "parapluie", "ombrello", "傘", "우산"),
    object("A2", "letter", "信", "carta", "lettre", "lettera", "手紙", "편지"),
    other("B1", "fog", "霧", "niebla", "brouillard", "nebbia", "霧", "안개"),
  ] },
  { id: "cornwall", speaks: "en", names: named("Cornwall", "康瓦爾", "Cornualles", "Cornouailles", "Cornovaglia", "コーンウォール", "콘월"), words: [
    other("B1", "wave", "海浪", "ola", "vague", "onda", "波", "파도"),
    other("B1", "seagull", "海鷗", "gaviota", "mouette", "gabbiano", "カモメ", "갈매기"),
    object("B1", "lighthouse", "燈塔", "faro", "phare", "faro", "灯台", "등대"),
  ] },
  { id: "jiufen", speaks: "zh-TW", names: named("Jiufen", "九份", "Jiufen", "Jiufen", "Jiufen", "九份", "지우펀"), words: [
    object("A2", "stairs", "階梯", "escalera", "escalier", "scala", "階段", "계단"),
    other("B1", "teahouse", "茶館", "casa de té", "salon de thé", "casa da tè", "茶屋", "찻집"),
    other("B1", "alley", "巷子", "callejón", "ruelle", "vicolo", "路地", "골목"),
  ] },
  { id: "pingxi", speaks: "zh-TW", names: named("Pingxi", "平溪", "Pingxi", "Pingxi", "Pingxi", "平渓", "핑시"), words: [
    object("B1", "railway", "鐵路", "ferrocarril", "chemin de fer", "ferrovia", "鉄道", "철도"),
    other("B1", "wish", "願望", "deseo", "souhait", "desiderio", "願い", "소원"),
    other("A2", "star", "星星", "estrella", "étoile", "stella", "星", "별"),
  ] },
  { id: "provence", speaks: "fr", names: named("Provence", "普羅旺斯", "Provenza", "Provence", "Provenza", "プロヴァンス", "프로방스"), words: [
    other("B1", "lavender", "薰衣草", "lavanda", "lavande", "lavanda", "ラベンダー", "라벤더"),
    other("B1", "bee", "蜜蜂", "abeja", "abeille", "ape", "ミツバチ", "꿀벌"),
    other("B2", "cricket", "蟋蟀", "grillo", "grillon", "grillo", "コオロギ", "귀뚜라미"),
  ] },
  { id: "paris", speaks: "fr", names: named("Paris", "巴黎", "París", "Paris", "Parigi", "パリ", "파리"), words: [
    other("A2", "bakery", "麵包店", "panadería", "boulangerie", "panetteria", "パン屋", "빵집"),
    object("A2", "bridge", "橋", "puente", "pont", "ponte", "橋", "다리"),
    object("B1", "tower", "塔", "torre", "tour", "torre", "塔", "탑"),
  ] },
  { id: "venice", speaks: "it", names: named("Venice", "威尼斯", "Venecia", "Venise", "Venezia", "ヴェネツィア", "베네치아"), words: [
    other("B1", "canal", "運河", "canal", "canal", "canale", "運河", "운하"),
    object("A2", "boat", "船", "barco", "bateau", "barca", "船", "배"),
    object("B1", "mask", "面具", "máscara", "masque", "maschera", "仮面", "가면"),
  ] },
  { id: "tuscany", speaks: "it", names: named("Tuscany", "托斯卡尼", "Toscana", "Toscane", "Toscana", "トスカーナ", "토스카나"), words: [
    other("B2", "vineyard", "葡萄園", "viñedo", "vigne", "vigneto", "ぶどう畑", "포도밭"),
    other("B1", "sunset", "夕陽", "atardecer", "coucher de soleil", "tramonto", "夕焼け", "노을"),
    other("B2", "firefly", "螢火蟲", "luciérnaga", "luciole", "lucciola", "ホタル", "반딧불이"),
  ] },
  { id: "mancha", speaks: "es", names: named("La Mancha", "拉曼查", "La Mancha", "La Mancha", "La Mancha", "ラ・マンチャ", "라만차"), words: [
    object("B1", "windmill", "風車", "molino de viento", "moulin à vent", "mulino a vento", "風車", "풍차"),
    other("B2", "horizon", "地平線", "horizonte", "horizon", "orizzonte", "地平線", "지평선"),
    { ...other("B1", "knight", "騎士", "caballero", "chevalier", "cavaliere", "騎士", "기사"), category: "people" },
  ] },
  { id: "uyuni", speaks: "es", names: named("Uyuni", "烏尤尼", "Uyuni", "Uyuni", "Uyuni", "ウユニ", "우유니"), words: [
    object("A2", "salt", "鹽", "sal", "sel", "sale", "塩", "소금"),
    object("A2", "mirror", "鏡子", "espejo", "miroir", "specchio", "鏡", "거울"),
    other("B2", "galaxy", "銀河", "galaxia", "galaxie", "galassia", "銀河", "은하수"),
  ] },
  { id: "miyajima", speaks: "ja", names: named("Miyajima", "宮島", "Miyajima", "Miyajima", "Miyajima", "宮島", "미야지마"), words: [
    other("B2", "tide", "潮水", "marea", "marée", "marea", "潮", "조수"),
    object("A2", "gate", "大門", "puerta", "porte", "porta", "門", "문"),
    other("B2", "silence", "寂靜", "silencio", "silence", "silenzio", "静けさ", "고요"),
  ] },
  { id: "fuji", speaks: "ja", names: named("Mount Fuji", "富士山", "Monte Fuji", "Mont Fuji", "Monte Fuji", "富士山", "후지산"), words: [
    other("B1", "cherry blossom", "櫻花", "flor de cerezo", "fleur de cerisier", "fiore di ciliegio", "桜", "벚꽃"),
    other("B1", "volcano", "火山", "volcán", "volcan", "vulcano", "火山", "화산"),
    other("A2", "lake", "湖", "lago", "lac", "lago", "湖", "호수"),
  ] },
  { id: "bukchon", speaks: "ko", names: named("Bukchon", "北村", "Bukchon", "Bukchon", "Bukchon", "北村", "북촌"), words: [
    object("B1", "roof", "屋頂", "tejado", "toit", "tetto", "屋根", "지붕"),
    other("B2", "courtyard", "庭院", "patio", "cour", "cortile", "中庭", "마당"),
    other("A2", "moon", "月亮", "luna", "lune", "luna", "月", "달"),
  ] },
  { id: "jeju", speaks: "ko", names: named("Jeju", "濟州島", "Jeju", "Jeju", "Jeju", "済州島", "제주도"), words: [
    object("B1", "tangerine", "橘子", "mandarina", "mandarine", "mandarino", "みかん", "귤"),
    other("A2", "wind", "風", "viento", "vent", "vento", "風", "바람"),
    other("A2", "sea", "大海", "mar", "mer", "mare", "海", "바다"),
  ] },
];

export const CARDS: readonly string[] = PLACES.flatMap(place => LIGHTS.map(light => `${place.id}-${light}`));
export const HOW_MANY_CARDS = CARDS.length;

export type Card = { id: string; place: Place; light: CardLight; word: CareWord; picture: string };
export function cardOf(id: string): Card | null {
  const at = id.lastIndexOf("-"), place = PLACES.find(one => one.id === id.slice(0, at)), nth = LIGHTS.indexOf(id.slice(at + 1) as CardLight);
  return place && nth >= 0 ? { id, place, light: LIGHTS[nth], word: place.words[nth], picture: `/postcards/${id}.webp` } : null;
}

/** Which card comes next: one not had yet, from where the language being learned is spoken while there is one, chosen by the day. */
export function nextCard(had: readonly string[], learning: LanguageCode, day: string): string | null {
  const left = CARDS.filter(id => !had.includes(id));
  const near = left.filter(id => cardOf(id)!.place.speaks === learning);
  const from = near.length ? near : left;
  return from.length ? from[seedOf(`card:${day}`) % from.length] : null;
}

/**
 * Who went: one resting at home if any is, else one of those beside her
 * (out for the night and back); only who was already here before today.
 */
export function whoWent(resting: readonly string[], beside: readonly string[], cameBeforeToday: (id: string) => boolean, day: string): string | null {
  for (const some of [resting, beside]) {
    const able = some.filter(cameBeforeToday).sort();
    if (able.length) return able[seedOf(`went:${day}`) % able.length];
  }
  return null;
}
