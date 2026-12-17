import type { InterfaceLanguage } from "@/lib/appPreferences";

import type { ShopItem } from "./catalog";

/* =========================================================
   活體夥伴 · the companions (Chi, 2026-12-10: 活體夥伴系列, 會孵化的蛋,
   今日單字墜子 · 全部要做就要做到最好)

   - Twelve animals that live on Yumi (`pal-*`), each alive from the start
     (lib/yumi3d/companions.ts). Priced between a living piece and a Living
     Specimen.
   - The egg (`egg-yumi`): bought once at a time, it cracks with the words
     the reader saves, and after so many (`eggNeeds`: 3, 9, 27, then 81) it
     hatches into one of seven hatchlings (`hatch-*`) they do not have yet,
     one for each language the app teaches. Who it will be is drawn when it
     is laid, and the shell lets it out by thirds: a colour, then a voice.
     The database counts the words, draws the hatchling and tells the clues
     (`*_yumi_shop_companions.sql`, `*_yumi_shop_seventh_egg.sql`); an egg that
     has hatched is gone from the wardrobe and another can be bought, until
     all seven have come.
   - The word locket (`word-locket`): its type blocks set themselves into
     the last word kept, in the language being learned.

   Never in a game's chest: an egg has to be brought up, and the rest are
   only bought. The hatchlings are never sold (`reward_pool = 'egg'`).
   Ids are permanent. Built in lib/yumi3d/{companions,hatchlings,wordLocket}.ts.
   ========================================================= */

/* Yumi counts by threes (Chi, 2026-12-11: 孵化規則要以3進位為基準). Said here, counted by the database. */
const EGG_STAIRS = [3, 9, 27, 81] as const;
/** The words an egg takes, when so many have hatched before it. */
export const eggNeeds = (hatched: number) => EGG_STAIRS[Math.max(0, Math.min(EGG_STAIRS.length - 1, Math.floor(hatched)))];
export const EGG_ID = "egg-yumi";
export const LOCKET_ID = "word-locket";

const n = (zh: string, en: string, fr: string, it: string, es: string, ja: string, ko: string): Record<InterfaceLanguage, string> => ({
  "traditional-chinese": zh, english: en, french: fr, italian: it, spanish: es, japanese: ja, korean: ko,
});

type Row = [id: string, slot: ShopItem["slot"], price: number, tone: string, names: ShopItem["names"]];

const COMPANIONS: Row[] = [
  ["pal-fox", "neck", 141, "#db6a28", n("愛睏狐狸圍巾", "Sleepy fox scarf", "Écharpe renard assoupi", "Sciarpa volpe assonnata", "Bufanda de zorro dormilón", "ねむねむキツネのマフラー", "졸린 여우 목도리")],
  ["pal-chameleon", "head", 144, "#58b34c", n("愛跟風的變色龍", "Copycat chameleon", "Caméléon copieur", "Camaleonte copione", "Camaleón imitador", "まねっこカメレオン", "따라쟁이 카멜레온")],
  ["pal-red-panda", "head", 138, "#c4582b", n("打盹小貓熊", "Napping red panda", "Panda roux assoupi", "Panda rosso assonnato", "Panda rojo dormilón", "うたたねレッサーパンダ", "꾸벅꾸벅 레서판다")],
  ["pal-hermit-crab", "head", 126, "#ef6a3c", n("帶著家的寄居蟹", "Hermit crab at home", "Bernard-l’ermite chez lui", "Paguro a casa sua", "Ermitaño en su casa", "おうち自慢のヤドカリ", "집 자랑하는 소라게")],
  ["pal-goldfish", "necklace", 132, "#f26a22", n("金魚玻璃球項鍊", "Goldfish bowl necklace", "Collier bocal à poisson rouge", "Collana con pesciolino rosso", "Collar pecera con pez dorado", "金魚鉢のネックレス", "금붕어 어항 목걸이")],
  ["pal-jellyfish", "earrings", 120, "#8fd0ff", n("漂浮水母單耳環", "Drifting jellyfish earring", "Boucle méduse flottante", "Orecchino medusa fluttuante", "Pendiente medusa flotante", "ただようクラゲのイヤリング", "떠다니는 해파리 귀걸이")],
  ["pal-bat", "earrings", 120, "#4b3a55", n("倒掛小蝙蝠單耳環", "Upside-down bat earring", "Boucle chauve-souris tête en bas", "Orecchino pipistrello a testa in giù", "Pendiente murciélago boca abajo", "さかさコウモリのイヤリング", "거꾸로 박쥐 귀걸이")],
  ["pal-hummingbird", "pin", 129, "#1f9a6b", n("採蜜蜂鳥胸針", "Hovering hummingbird brooch", "Broche colibri en vol", "Spilla colibrì in volo", "Broche colibrí en vuelo", "ホバリングハチドリのブローチ", "꿀 찾는 벌새 브로치")],
  ["pal-octopus", "charm", 126, "#f0665a", n("抱抱章魚吊飾", "Hugging octopus charm", "Breloque pieuvre câline", "Ciondolo polpo affettuoso", "Colgante pulpo mimoso", "だっこタコのチャーム", "꼭 안는 문어 참")],
  ["pal-firefly-jar", "charm", 126, "#d9ef6a", n("螢火蟲罐吊飾", "Firefly jar charm", "Breloque bocal de lucioles", "Ciondolo barattolo di lucciole", "Colgante tarro de luciérnagas", "ホタル瓶のチャーム", "반딧불이 병 참")],
  ["pal-snail", "brow", 111, "#d9714f", n("慢慢來蝸牛眉環", "Unhurried snail brow cuff", "Arcade escargot sans hâte", "Anello per sopracciglio lumaca senza fretta", "Aro de ceja caracol sin prisa", "のんびりカタツムリの眉カフ", "느긋한 달팽이 눈썹 커프")],
  ["pal-caterpillar", "mouth", 129, "#8ed04b", n("蛻變毛毛蟲葉片", "Caterpillar on its leaf", "Chenille sur sa feuille", "Bruco sulla sua foglia", "Oruga en su hoja", "葉っぱのイモムシ", "잎사귀 위 애벌레")],
  [LOCKET_ID, "necklace", 99, "#c9a55a", n("今日單字墜子", "Today’s word locket", "Médaillon du mot du jour", "Medaglione della parola di oggi", "Medallón de la palabra de hoy", "きょうの単語のロケット", "오늘의 단어 로켓")],
  [EGG_ID, "charm", 99, "#bfe3f2", n("會孵化的蛋", "Hatching egg", "Œuf à éclore", "Uovo da schiudere", "Huevo por eclosionar", "孵化するたまご", "부화하는 알")],
];

const HATCHLINGS: Row[] = [
  ["hatch-dragon", "charm", 99, "#d9483b", n("噴煙圈小龍", "Smoke-ring dragonling", "Dragonnet aux ronds de fumée", "Draghetto dagli anelli di fumo", "Dragoncito de los aros de humo", "けむりの輪の子ドラゴン", "연기 고리 아기 용")],
  ["hatch-phoenix", "head", 99, "#f2662c", n("餘燼小鳳凰", "Ember phoenix chick", "Poussin phénix de braise", "Pulcino di fenice ardente", "Polluelo de fénix en ascuas", "残り火のひなフェニックス", "불씨 아기 불사조")],
  ["hatch-star-whale", "earrings", 99, "#2d4fa8", n("星空小鯨魚", "Starry whale calf", "Baleineau étoilé", "Balenottero stellato", "Ballenato estrellado", "星空の子クジラ", "별하늘 아기 고래")],
  ["hatch-cloud-lamb", "pin", 99, "#eef4fb", n("雲朵小羊", "Cloud lamb", "Agneau nuage", "Agnellino nuvola", "Corderito nube", "雲の子ヒツジ", "구름 아기 양")],
  ["hatch-forest-fawn", "necklace", 99, "#c98a52", n("開花小鹿", "Blossoming fawn", "Faon en fleurs", "Cerbiatto in fiore", "Cervatillo en flor", "花咲く子ジカ", "꽃 피는 아기 사슴")],
  ["hatch-axolotl", "brow", 99, "#f7a8bf", n("羽鰓六角恐龍", "Feather-gilled axolotl", "Axolotl aux branchies de plume", "Axolotl dalle branchie piumate", "Ajolote de branquias de pluma", "ふわふわえらのウーパールーパー", "깃털 아가미 우파루파")],
  ["hatch-parrot", "neck", 99, "#8f7be8", n("七語小鸚鵡", "Seven-tongue parrot", "Perruche aux sept langues", "Pappagallino dalle sette lingue", "Periquito de las siete lenguas", "七つの言葉の子インコ", "일곱 언어 아기 앵무새")],
];

/** What whoever is inside sounds like, through the shell (lib/sound/interfaceSounds.ts). */
export const EGG_VOICES = ["puff", "cheep", "song", "bleat", "leaves", "bubbles", "chatter"] as const;
export type EggVoice = (typeof EGG_VOICES)[number];
export type EggClue = { tone: string | null; voice: EggVoice | null };
/** The colour each shows through the shell, and its voice; the same seven lines stand in `private.yumi_egg_clue`. */
export const EGG_CLUES: Readonly<Record<string, { tone: string; voice: EggVoice }>> = {
  // Redder than its own coral: through a white shell that would pass for the phoenix.
  "hatch-dragon": { tone: "#cf2f3c", voice: "puff" },
  "hatch-phoenix": { tone: "#f2662c", voice: "cheep" },
  "hatch-star-whale": { tone: "#2d4fa8", voice: "song" },
  // The sky it came from: its own white would not show on a white shell.
  "hatch-cloud-lamb": { tone: "#9fd2f7", voice: "bleat" },
  "hatch-forest-fawn": { tone: "#c98a52", voice: "leaves" },
  "hatch-axolotl": { tone: "#f58fb0", voice: "bubbles" },
  "hatch-parrot": { tone: "#8f7be8", voice: "chatter" },
};

/** What an egg lets out by now of who is in it: its colour from the first third of its words, its voice from the second. The database's rule, for a review screen. */
export function eggClue(id: string, words: number, needed: number): EggClue {
  const clue = EGG_CLUES[id];
  return {
    tone: clue && words * 3 >= needed ? clue.tone : null,
    voice: clue && words * 3 >= needed * 2 ? clue.voice : null,
  };
}

/** How deep the shell's colour has come through, 0 to 1: faint at a third of its words, whole when it is ready. */
export const eggShade = (warmth: number) => (warmth < 0.333 ? 0 : 0.3 + 0.7 * Math.min(1, (warmth - 1 / 3) * 1.5));

const item = ([id, slot, price, tone, names]: Row): ShopItem => ({ id, country: "basic", slot, price, tone, names });

/** On the shelves: the twelve, the locket and the egg. */
export const COMPANION_ITEMS: readonly ShopItem[] = COMPANIONS.map(item);
/** Only ever out of an egg. */
export const HATCHLING_ITEMS: readonly ShopItem[] = HATCHLINGS.map(item);

const COMPANION_IDS = new Set(COMPANION_ITEMS.map(piece => piece.id));
const HATCHLING_IDS = new Set(HATCHLING_ITEMS.map(piece => piece.id));

export const isCompanion = (id: string) => COMPANION_IDS.has(id) || HATCHLING_IDS.has(id);
export const isHatchling = (id: string) => HATCHLING_IDS.has(id);
/** Somebody, who grows up and remembers (growth.ts): not the locket, and not the egg. */
export const isLittleOne = (id: string) => HATCHLING_IDS.has(id) || (COMPANION_IDS.has(id) && id !== LOCKET_ID && id !== EGG_ID);

/**
 * What each is called when it is spoken of (Chi, 2026-12-10: 會長大、記得你),
 * rather than what it is sold as: a fox, not a fox scarf. With its article
 * where the language has one, in the middle of a sentence; `littleName`
 * gives it a capital at the start of one.
 */
const LITTLE_NAMES: Readonly<Record<string, ShopItem["names"]>> = {
  "pal-fox": n("小狐狸", "the fox", "le renard", "la volpe", "el zorro", "キツネ", "여우"),
  "pal-chameleon": n("變色龍", "the chameleon", "le caméléon", "il camaleonte", "el camaleón", "カメレオン", "카멜레온"),
  "pal-red-panda": n("小貓熊", "the red panda", "le panda roux", "il panda rosso", "el panda rojo", "レッサーパンダ", "레서판다"),
  "pal-hermit-crab": n("寄居蟹", "the hermit crab", "le bernard-l’ermite", "il paguro", "el ermitaño", "ヤドカリ", "소라게"),
  "pal-goldfish": n("金魚", "the goldfish", "le poisson rouge", "il pesciolino", "el pez dorado", "金魚", "금붕어"),
  "pal-jellyfish": n("水母", "the jellyfish", "la méduse", "la medusa", "la medusa", "クラゲ", "해파리"),
  "pal-bat": n("小蝙蝠", "the bat", "la chauve-souris", "il pipistrello", "el murciélago", "コウモリ", "박쥐"),
  "pal-hummingbird": n("蜂鳥", "the hummingbird", "le colibri", "il colibrì", "el colibrí", "ハチドリ", "벌새"),
  "pal-octopus": n("章魚", "the octopus", "la pieuvre", "il polpo", "el pulpo", "タコ", "문어"),
  "pal-firefly-jar": n("螢火蟲", "the firefly", "la compagnie de lucioles", "lo sciame di lucciole", "el enjambre de luciérnagas", "ホタルたち", "반딧불이들"),
  "pal-snail": n("蝸牛", "the snail", "l’escargot", "la lumaca", "el caracol", "カタツムリ", "달팽이"),
  "pal-caterpillar": n("毛毛蟲", "the caterpillar", "la chenille", "il bruco", "la oruga", "イモムシ", "애벌레"),
  "hatch-dragon": n("小龍", "the dragonling", "le dragonnet", "il draghetto", "el dragoncito", "子ドラゴン", "아기 용"),
  "hatch-phoenix": n("小鳳凰", "the phoenix chick", "le poussin phénix", "il pulcino di fenice", "el polluelo de fénix", "ひなフェニックス", "아기 불사조"),
  "hatch-star-whale": n("小鯨魚", "the whale calf", "le baleineau", "il balenottero", "el ballenato", "子クジラ", "아기 고래"),
  "hatch-cloud-lamb": n("小羊", "the lamb", "l’agneau", "l’agnellino", "el corderito", "子ヒツジ", "아기 양"),
  "hatch-forest-fawn": n("小鹿", "the fawn", "le faon", "il cerbiatto", "el cervatillo", "子ジカ", "아기 사슴"),
  "hatch-axolotl": n("六角恐龍", "the axolotl", "l’axolotl", "l’axolotl", "el ajolote", "ウーパールーパー", "우파루파"),
  "hatch-parrot": n("小鸚鵡", "the parrot", "la perruche", "il pappagallino", "el periquito", "子インコ", "아기 앵무새"),
};

/** What one is called in a sentence: `fill` with it, then `sentence`. Its shop name for anything else. */
export const littleName = (item: ShopItem, language: InterfaceLanguage) => LITTLE_NAMES[item.id]?.[language] ?? item.names[language];
/**
 * The first letter of each filled sentence, past an opening ¡ or «, made a
 * capital: "That’s all right. the fox…" was what a name after a full stop
 * gave (2026-12-11).
 */
export const sentence = (text: string) => text.replace(/(^|[.!?…]\s+)([¡¿«“]*\s*)(\p{Ll})/gu, (_, end: string, before: string, letter: string) => end + before + letter.toLocaleUpperCase());

/** A line about each, said as it hatches (components/starweaver/RelicReveal.tsx). */
const HATCHLING_INTROS: Readonly<Record<string, ShopItem["names"]>> = {
  "hatch-dragon": n(
    "第一口氣就吐成了煙圈，自己也嚇一跳。", "Its first breath came out as a smoke ring, and surprised it most of all.",
    "Son premier souffle fut un rond de fumée, et c’est lui le plus surpris.", "Il suo primo respiro è stato un anello di fumo, e il più sorpreso è lui.",
    "Su primer aliento fue un aro de humo, y nadie se sorprendió más que él.", "はじめての息はけむりの輪。いちばん驚いたのは本人です。", "첫 숨이 연기 고리가 되어 나왔어요. 가장 놀란 건 자기 자신이에요."),
  "hatch-phoenix": n(
    "還不會飛，羽毛末端已經亮著餘燼。", "It cannot fly yet, but the tips of its feathers already glow.",
    "Il ne vole pas encore, mais le bout de ses plumes rougeoie déjà.", "Non vola ancora, ma la punta delle piume è già di brace.",
    "Aún no vuela, pero la punta de sus plumas ya brilla como brasa.", "まだ飛べませんが、羽の先にはもう残り火がともっています。", "아직 날지 못하지만 깃털 끝에는 벌써 불씨가 빛나요."),
  "hatch-star-whale": n(
    "背上帶著一小片夜空，游到哪裡，哪裡就有星星。", "It carries a small piece of the night on its back, and brings stars wherever it swims.",
    "Elle porte un bout de nuit sur le dos et sème des étoiles partout où elle nage.", "Porta sul dorso un pezzetto di notte e ovunque nuoti ci sono stelle.",
    "Lleva un pedacito de noche en el lomo, y donde nada hay estrellas.", "背中に小さな夜空をのせて、泳ぐところに星がともります。", "등에 작은 밤하늘을 싣고, 헤엄치는 곳마다 별이 떠요."),
  "hatch-cloud-lamb": n(
    "住在自己的雲上，下雨時雲會跟著灰一點。", "It lives on a cloud of its own, which greys a little when it rains where you are.",
    "Il vit sur son propre nuage, qui grisonne un peu quand il pleut chez vous.", "Vive su una nuvola tutta sua, che si fa un po’ grigia quando da te piove.",
    "Vive en su propia nube, que se pone gris cuando llueve donde estás.", "自分だけの雲に住んでいて、雨の日は雲も少し灰色になります。", "자기만의 구름에 살아요. 비가 오면 구름도 조금 흐려져요."),
  "hatch-forest-fawn": n(
    "你今天收藏的字愈多，牠角上開的花就愈多。", "The more words you keep today, the more flowers open on its antlers.",
    "Plus vous gardez de mots aujourd’hui, plus ses bois fleurissent.", "Più parole conservi oggi, più fiori sbocciano sulle sue corna.",
    "Cuantas más palabras guardes hoy, más flores se abren en sus astas.", "今日とっておいた単語が多いほど、角にたくさん花が咲きます。", "오늘 간직한 단어가 많을수록 뿔에 꽃이 더 많이 피어요."),
  "hatch-axolotl": n(
    "永遠都在微笑，鰓像粉紅色的羽毛一樣擺動。", "Always smiling, with gills that wave like pink feathers.",
    "Toujours souriant, avec des branchies qui ondulent comme des plumes roses.", "Sorride sempre, con le branchie che ondeggiano come piume rosa.",
    "Siempre sonríe, con branquias que se mecen como plumas rosas.", "いつもにっこり。えらはピンクの羽のようにゆれます。", "언제나 웃고 있고, 아가미는 분홍 깃털처럼 살랑여요."),
  "hatch-parrot": n(
    "還在蛋裡就聽你唸過七種語言，七根尾羽，一根記一種。", "It heard all seven languages from inside the egg, and keeps one in each tail feather.",
    "Dans l’œuf déjà, elle écoutait les sept langues : une pour chaque plume de sa queue.", "Già nell’uovo ascoltava tutte e sette le lingue: una per ogni piuma della coda.",
    "Ya en el huevo escuchaba las siete lenguas, y guarda una en cada pluma de la cola.", "たまごの中から七つの言葉を聞いていました。尾羽の一本に、ひとつずつ。", "알 속에서부터 일곱 언어를 들었어요. 꽁지깃 하나에 하나씩 담아 두었지요."),
};

/** A hatchling with the line said as it hatches. */
export function hatchlingItem(id: string | null | undefined): (ShopItem & { intro: ShopItem["names"] }) | null {
  const piece = HATCHLING_ITEMS.find(candidate => candidate.id === id);
  return piece ? { ...piece, intro: HATCHLING_INTROS[piece.id] } : null;
}

/** Nothing left to hatch: the egg is not on the shelf any more. */
export const allHatched = (owned: ReadonlySet<string>) => HATCHLING_ITEMS.every(piece => owned.has(piece.id));
