import type { InterfaceLanguage } from "@/lib/appPreferences";

import type { ShopItem } from "./catalog";

/* =========================================================
   Living Specimens: the shop's skins since 2026-12-07

   Chi replaced every skin in the shop with four textures from her
   references, each in four colourways (lib/yumi3d/livingSkins.ts builds
   them): 透視標本玻璃, 點陣掃描, 虹膜纖維, 電顯白瓷絨毛. They are priced far
   above anything before them, because on Yumi they move as her films do
   (Chi: 這些新的特殊 skin 想要特別貴). The colourway drawn from the
   reference itself costs 33 more than its family's other three.

   The skins they replace are no longer sold; whoever bought one keeps it
   and can wear it (catalog.ts, RETIRED_ITEMS).
   ========================================================= */

export type LivingFamilyKey = "xray" | "scan" | "iris" | "sem";

type Row = [id: string, family: LivingFamilyKey, price: number, tone: string, names: Record<InterfaceLanguage, string>];

const n = (zh: string, en: string, fr: string, it: string, es: string, ja: string, ko: string): Record<InterfaceLanguage, string> => ({
  "traditional-chinese": zh, english: en, french: fr, italian: it, spanish: es, japanese: ja, korean: ko,
});

const ROWS: Row[] = [
  ["lv-xray-mint", "xray", 243, "#7fe3c9", n("薄荷薰衣草透視標本", "Mint-lavender X-ray specimen", "Spécimen aux rayons X menthe-lavande", "Esemplare ai raggi X menta e lavanda", "Espécimen de rayos X menta y lavanda", "ミントラベンダーの透視標本", "민트 라벤더 투시 표본")],
  ["lv-xray-amber", "xray", 210, "#ffc46e", n("琥珀透視標本", "Amber X-ray specimen", "Spécimen aux rayons X ambré", "Esemplare ai raggi X ambra", "Espécimen de rayos X ámbar", "琥珀の透視標本", "호박빛 투시 표본")],
  ["lv-xray-rose", "xray", 210, "#ffb3cb", n("玫瑰透視標本", "Rose X-ray specimen", "Spécimen aux rayons X rose", "Esemplare ai raggi X rosa", "Espécimen de rayos X rosa", "ローズの透視標本", "장밋빛 투시 표본")],
  ["lv-xray-ice", "xray", 210, "#a6dcff", n("冰藍透視標本", "Ice-blue X-ray specimen", "Spécimen aux rayons X bleu glacier", "Esemplare ai raggi X blu ghiaccio", "Espécimen de rayos X azul hielo", "アイスブルーの透視標本", "아이스 블루 투시 표본")],

  ["lv-scan-abyss", "scan", 183, "#2f70bd", n("深海藍點陣掃描", "Abyss-blue point scan", "Scan à points bleu abysse", "Scansione a punti blu abisso", "Escaneo de puntos azul abisal", "深海ブルーの点群スキャン", "심해 블루 점묘 스캔")],
  ["lv-scan-ember", "scan", 150, "#d4512b", n("熔岩點陣掃描", "Ember point scan", "Scan à points braise", "Scansione a punti brace", "Escaneo de puntos brasa", "熔岩の点群スキャン", "용암 점묘 스캔")],
  ["lv-scan-sonar", "scan", 150, "#1fcf8c", n("聲納綠點陣掃描", "Sonar-green point scan", "Scan à points vert sonar", "Scansione a punti verde sonar", "Escaneo de puntos verde sonar", "ソナーグリーンの点群スキャン", "소나 그린 점묘 스캔")],
  ["lv-scan-gilt", "scan", 150, "#c9a44c", n("金箔點陣掃描", "Gilt point scan", "Scan à points doré", "Scansione a punti dorata", "Escaneo de puntos dorado", "金箔の点群スキャン", "금박 점묘 스캔")],

  ["lv-iris-coral", "iris", 213, "#e2795a", n("珊瑚虹膜纖維", "Coral iris fibre", "Fibres d’iris corail", "Fibre d’iride corallo", "Fibras de iris coral", "コーラルの虹彩ファイバー", "코랄 홍채 섬유")],
  ["lv-iris-hazel", "iris", 180, "#a7722c", n("榛果虹膜纖維", "Hazel iris fibre", "Fibres d’iris noisette", "Fibre d’iride nocciola", "Fibras de iris avellana", "ヘーゼルの虹彩ファイバー", "헤이즐 홍채 섬유")],
  ["lv-iris-glacier", "iris", 180, "#6c9ec6", n("冰河虹膜纖維", "Glacier iris fibre", "Fibres d’iris glacier", "Fibre d’iride ghiacciaio", "Fibras de iris glaciar", "氷河の虹彩ファイバー", "빙하 홍채 섬유")],
  ["lv-iris-amethyst", "iris", 180, "#8a5ec9", n("紫晶虹膜纖維", "Amethyst iris fibre", "Fibres d’iris améthyste", "Fibre d’iride ametista", "Fibras de iris amatista", "アメジストの虹彩ファイバー", "자수정 홍채 섬유")],

  ["lv-sem-bone", "sem", 273, "#ebe6dc", n("骨瓷白電顯絨毛", "Bone-china SEM fur", "Fourrure MEB porcelaine", "Pelliccia SEM porcellana", "Pelaje MEB porcelana", "ボーンチャイナの電顕ファー", "본차이나 전자현미경 솜털")],
  ["lv-sem-obsidian", "sem", 240, "#1d1d21", n("黑曜電顯絨毛", "Obsidian SEM fur", "Fourrure MEB obsidienne", "Pelliccia SEM ossidiana", "Pelaje MEB obsidiana", "黒曜の電顕ファー", "흑요석 전자현미경 솜털")],
  ["lv-sem-gold", "sem", 240, "#c7a356", n("金粉電顯絨毛", "Gold-coated SEM fur", "Fourrure MEB dorée", "Pelliccia SEM dorata", "Pelaje MEB dorado", "金蒸着の電顕ファー", "금 코팅 전자현미경 솜털")],
  ["lv-sem-frost", "sem", 240, "#adbbca", n("冷光灰藍電顯絨毛", "Frost-blue SEM fur", "Fourrure MEB bleu givre", "Pelliccia SEM blu brina", "Pelaje MEB azul escarcha", "フロストブルーの電顕ファー", "서리 블루 전자현미경 솜털")],
];

export const LIVING_SKIN_ITEMS: readonly ShopItem[] = ROWS.map(([id, , price, tone, names]) => ({
  id, country: "basic", slot: "material", price, tone, names,
}));

const FAMILY = new Map(ROWS.map(([id, family]) => [id, family]));

export function livingSkinFamily(id: string): LivingFamilyKey | undefined {
  return FAMILY.get(id);
}

export function isLivingSkinItem(id: string): boolean {
  return FAMILY.has(id);
}

export const LIVING_FAMILIES: readonly LivingFamilyKey[] = ["xray", "scan", "iris", "sem"];

/** Each texture's name, for the specimen card, the texture filter and the search. */
export const LIVING_FAMILY_NAMES: Record<LivingFamilyKey, Record<InterfaceLanguage, string>> = {
  xray: n("透視標本玻璃", "X-ray specimen glass", "Verre de spécimen aux rayons X", "Vetro da esemplare ai raggi X", "Vidrio de espécimen de rayos X", "透視標本ガラス", "투시 표본 유리"),
  scan: n("點陣掃描", "Point scan", "Scan à points", "Scansione a punti", "Escaneo de puntos", "点群スキャン", "점묘 스캔"),
  iris: n("虹膜纖維", "Iris fibre", "Fibres d’iris", "Fibre d’iride", "Fibras de iris", "虹彩ファイバー", "홍채 섬유"),
  sem: n("電顯白瓷絨毛", "SEM porcelain fur", "Fourrure MEB porcelaine", "Pelliccia SEM di porcellana", "Pelaje MEB de porcelana", "電顕の白磁ファー", "전자현미경 백자 솜털"),
};

/**
 * What each texture's plate is labelled with, as an instrument would label
 * it: the same in every language, like the price bands. `scale` is the
 * scale bar an electron micrograph carries.
 */
export const LIVING_FAMILY_MARKS: Record<LivingFamilyKey, { instrument: string; reading: string; scale?: string }> = {
  xray: { instrument: "XR", reading: "40 kVp" },
  scan: { instrument: "PT", reading: "0.3 mm" },
  iris: { instrument: "MACRO", reading: "5:1" },
  sem: { instrument: "SEM", reading: "15 kV ×2000", scale: "100 µm" },
};

const CODES = new Map(ROWS.map(([id], index) => [id, `LV·${String(index + 1).padStart(2, "0")}`]));

/** A specimen's catalogue number, LV·01 to LV·16. */
export function livingSkinCode(id: string): string | undefined {
  return CODES.get(id);
}
