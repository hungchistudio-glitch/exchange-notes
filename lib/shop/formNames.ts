import type { InterfaceLanguage } from "@/lib/appPreferences";

import { shopItem } from "./catalog";
import type { GrowthStage } from "./growth";

/* =========================================================
   What each form of a little one is called (Chi, 2026-12-13: 對話框顯示形態名稱)

   Its first form is the piece in the shop, called what the shop calls it.
   The four after it (9, 33, 99 and 333 words; growth.ts) are named here,
   as the preview sheet Chi approved named them (.local-backups/pet-evolution,
   2026-12-12), in all seven languages. lib/yumi3d/forms/ builds them.
   ========================================================= */

type Names = Record<InterfaceLanguage, string>;

const n = (zh: string, en: string, fr: string, it: string, es: string, ja: string, ko: string): Names => ({
  "traditional-chinese": zh, english: en, french: fr, italian: it, spanish: es, japanese: ja, korean: ko,
});

/** Stages 1 to 4, in order. */
export const FORM_NAMES: Readonly<Record<string, readonly [Names, Names, Names, Names]>> = {
  "pal-fox": [
    n("燈火小狐", "Lantern fox kit", "Renardeau lanterne", "Volpacchiotto lanterna", "Zorrito farol", "ともしびコギツネ", "등불 아기여우"),
    n("水晶狐", "Crystal fox", "Renard de cristal", "Volpe di cristallo", "Zorro de cristal", "クリスタルギツネ", "수정 여우"),
    n("狐火武士", "Foxfire warrior", "Guerrier feu follet", "Guerriero fuoco fatuo", "Guerrero fuego fatuo", "狐火の武士", "여우불 무사"),
    n("九尾天狐", "Nine-tailed sky fox", "Renard céleste à neuf queues", "Volpe celeste a nove code", "Zorro celestial de nueve colas", "九尾の天狐", "구미 천호"),
  ],
  "pal-chameleon": [
    n("稜鏡變色龍", "Prism chameleon", "Caméléon prisme", "Camaleonte prisma", "Camaleón prisma", "プリズムカメレオン", "프리즘 카멜레온"),
    n("偽裝變色龍", "Camouflage chameleon", "Caméléon camouflé", "Camaleonte mimetico", "Camaleón camuflado", "迷彩カメレオン", "위장 카멜레온"),
    n("稜鏡忍者", "Prism ninja", "Ninja prisme", "Ninja prisma", "Ninja prisma", "プリズム忍者", "프리즘 닌자"),
    n("虹光守護", "Rainbow guardian", "Gardien arc-en-ciel", "Guardiano arcobaleno", "Guardián arcoíris", "虹光の守護者", "무지갯빛 수호자"),
  ],
  "pal-red-panda": [
    n("竹燈小貓熊", "Bamboo-lantern red panda", "Panda roux lanterne de bambou", "Panda rosso lanterna di bambù", "Panda rojo farol de bambú", "竹あかりのレッサーパンダ", "대나무 등불 레서판다"),
    n("午睡貓熊", "Siesta red panda", "Panda roux de la sieste", "Panda rosso della siesta", "Panda rojo de la siesta", "おひるねレッサーパンダ", "낮잠 레서판다"),
    n("竹影武僧", "Bamboo-shadow monk", "Moine guerrier ombre de bambou", "Monaco guerriero ombra di bambù", "Monje guerrero sombra de bambú", "竹影の武僧", "대그림자 무승"),
    n("月輪守護", "Moon-ring guardian", "Gardien de l’anneau lunaire", "Guardiano dell’anello lunare", "Guardián del anillo lunar", "月輪の守護者", "달고리 수호자"),
  ],
  "pal-hermit-crab": [
    n("尖塔寄居蟹", "Spire hermit crab", "Bernard-l’ermite à flèche", "Paguro della guglia", "Ermitaño de aguja", "尖塔ヤドカリ", "첨탑 소라게"),
    n("水晶城寄居蟹", "Crystal-castle hermit crab", "Bernard-l’ermite château de cristal", "Paguro castello di cristallo", "Ermitaño castillo de cristal", "水晶城のヤドカリ", "수정성 소라게"),
    n("鉗盾騎士", "Claw-shield knight", "Chevalier pince-bouclier", "Cavaliere chela-scudo", "Caballero pinza-escudo", "ハサミ盾の騎士", "집게방패 기사"),
    n("城塞守護", "Fortress guardian", "Gardien forteresse", "Guardiano fortezza", "Guardián fortaleza", "城塞の守護者", "성채 수호자"),
  ],
  "pal-goldfish": [
    n("長鰭金魚", "Long-fin goldfish", "Poisson rouge à longues nageoires", "Pesce rosso dalle pinne lunghe", "Pez dorado de aletas largas", "ながヒレ金魚", "긴지느러미 금붕어"),
    n("水帶金魚", "Water-ribbon goldfish", "Poisson rouge ruban d’eau", "Pesce rosso nastro d’acqua", "Pez dorado cinta de agua", "水リボン金魚", "물리본 금붕어"),
    n("水鰭騎士", "Waterfin knight", "Chevalier nageoire d’eau", "Cavaliere pinna d’acqua", "Caballero aleta de agua", "水ヒレの騎士", "물지느러미 기사"),
    n("水晶龍魚", "Crystal dragonfish", "Poisson-dragon de cristal", "Pesce drago di cristallo", "Pez dragón de cristal", "水晶の竜魚", "수정 용물고기"),
  ],
  "pal-jellyfish": [
    n("光邊水母", "Light-rim jellyfish", "Méduse au bord de lumière", "Medusa dal bordo di luce", "Medusa de borde de luz", "光ふちクラゲ", "빛테두리 해파리"),
    n("浮空水母", "Sky-drifting jellyfish", "Méduse qui flotte dans le ciel", "Medusa sospesa nel cielo", "Medusa que flota en el cielo", "空うきクラゲ", "하늘을 떠도는 해파리"),
    n("極光術士", "Aurora mage", "Mage de l’aurore", "Mago dell’aurora", "Mago de la aurora", "オーロラの術士", "오로라 술사"),
    n("極光聖堂", "Aurora sanctum", "Sanctuaire de l’aurore", "Santuario dell’aurora", "Santuario de la aurora", "オーロラの聖堂", "오로라 성당"),
  ],
  "pal-bat": [
    n("水晶耳蝙蝠", "Crystal-eared bat", "Chauve-souris aux oreilles de cristal", "Pipistrello dalle orecchie di cristallo", "Murciélago de orejas de cristal", "水晶耳コウモリ", "수정귀 박쥐"),
    n("披翼蝙蝠", "Wing-cloaked bat", "Chauve-souris drapée dans ses ailes", "Pipistrello avvolto nelle ali", "Murciélago envuelto en sus alas", "つばさ衣のコウモリ", "날개를 두른 박쥐"),
    n("音波刺客", "Sonic assassin", "Assassin sonique", "Assassino sonico", "Asesino sónico", "音波の刺客", "음파 자객"),
    n("夜幕守護", "Night-veil guardian", "Gardien du voile nocturne", "Guardiano del velo notturno", "Guardián del manto nocturno", "夜幕の守護者", "밤장막 수호자"),
  ],
  "pal-hummingbird": [
    n("寶石蜂鳥", "Gem hummingbird", "Colibri joyau", "Colibrì gioiello", "Colibrí joya", "宝石ハチドリ", "보석 벌새"),
    n("棲枝蜂鳥", "Perching hummingbird", "Colibri perché", "Colibrì sul ramo", "Colibrí posado", "えだとまりハチドリ", "가지에 앉은 벌새"),
    n("噴射騎士", "Jet knight", "Chevalier à réaction", "Cavaliere a reazione", "Caballero a reacción", "ジェットの騎士", "제트 기사"),
    n("千翼守護", "Thousand-wing guardian", "Gardien aux mille ailes", "Guardiano dalle mille ali", "Guardián de mil alas", "千翼の守護者", "천익 수호자"),
  ],
  "pal-octopus": [
    n("晶盤章魚", "Crystal-sucker octopus", "Pieuvre aux ventouses de cristal", "Polpo dalle ventose di cristallo", "Pulpo de ventosas de cristal", "水晶吸盤のタコ", "수정 빨판 문어"),
    n("抱環章魚", "Ring-hugging octopus", "Pieuvre qui enlace l’anneau", "Polpo che abbraccia l’anello", "Pulpo que abraza el anillo", "わっかだっこタコ", "고리를 안은 문어"),
    n("深海騎士", "Deep-sea knight", "Chevalier des abysses", "Cavaliere degli abissi", "Caballero de las profundidades", "深海の騎士", "심해 기사"),
    n("擁抱巨章", "Great hugging octopus", "Pieuvre géante câline", "Polpo gigante affettuoso", "Pulpo gigante abrazador", "だきしめ大ダコ", "꼭 안는 거대 문어"),
  ],
  "pal-firefly-jar": [
    n("領頭螢火", "Lead firefly", "Luciole de tête", "Lucciola guida", "Luciérnaga guía", "先導ホタル", "선두 반딧불이"),
    n("螢光女王", "Glow queen", "Reine lumineuse", "Regina luminosa", "Reina luminosa", "蛍光の女王", "형광 여왕"),
    n("燈籠騎士", "Lantern knight", "Chevalier lanterne", "Cavaliere lanterna", "Caballero farol", "灯籠の騎士", "등롱 기사"),
    n("星座守護", "Constellation guardian", "Gardien des constellations", "Guardiano delle costellazioni", "Guardián de las constelaciones", "星座の守護者", "별자리 수호자"),
  ],
  "pal-snail": [
    n("螺旋蝸牛", "Spiral snail", "Escargot spirale", "Lumaca a spirale", "Caracol espiral", "らせんカタツムリ", "나선 달팽이"),
    n("時鐘蝸牛", "Clock snail", "Escargot horloge", "Lumaca orologio", "Caracol reloj", "時計カタツムリ", "시계 달팽이"),
    n("慢步騎士", "Slow-step knight", "Chevalier à pas lents", "Cavaliere dal passo lento", "Caballero de paso lento", "ゆっくり歩みの騎士", "느린걸음 기사"),
    n("銀河螺守護", "Galaxy-shell guardian", "Gardien coquille galaxie", "Guardiano conchiglia galassia", "Guardián caracola galaxia", "銀河巻貝の守護者", "은하 소라 수호자"),
  ],
  "pal-caterpillar": [
    n("晶斑毛毛蟲", "Crystal-spotted caterpillar", "Chenille aux taches de cristal", "Bruco dalle macchie di cristallo", "Oruga de manchas de cristal", "水晶もようのイモムシ", "수정 무늬 애벌레"),
    n("水晶蛹", "Crystal chrysalis", "Chrysalide de cristal", "Crisalide di cristallo", "Crisálida de cristal", "水晶のさなぎ", "수정 번데기"),
    n("蝶翼騎士", "Butterfly-wing knight", "Chevalier aux ailes de papillon", "Cavaliere ali di farfalla", "Caballero alas de mariposa", "蝶翼の騎士", "나비날개 기사"),
    n("彩窗蝶守護", "Stained-glass butterfly guardian", "Gardien papillon vitrail", "Guardiano farfalla di vetrata", "Guardián mariposa vitral", "ステンドグラス蝶の守護者", "스테인드글라스 나비 수호자"),
  ],
  "hatch-dragon": [
    n("角晶小龍", "Crystal-horn dragonling", "Dragonnet aux cornes de cristal", "Draghetto dalle corna di cristallo", "Dragoncito de cuernos de cristal", "水晶ヅノの子ドラゴン", "수정뿔 아기 용"),
    n("盤環龍", "Ring-coiled dragon", "Dragon enroulé sur l’anneau", "Drago avvolto all’anello", "Dragón enroscado en el anillo", "わっか巻きの竜", "고리를 감은 용"),
    n("龍騎士", "Dragon knight", "Chevalier dragon", "Cavaliere drago", "Caballero dragón", "竜騎士", "용기사"),
    n("盤天龍", "Sky-coiling dragon", "Dragon qui enlace le ciel", "Drago che avvolge il cielo", "Dragón que envuelve el cielo", "天を巻く竜", "하늘을 감은 용"),
  ],
  "hatch-phoenix": [
    n("火冠鳳凰", "Flame-crest phoenix", "Phénix à crête de feu", "Fenice dalla cresta di fuoco", "Fénix de cresta de fuego", "炎冠のフェニックス", "불꽃볏 불사조"),
    n("棲環鳳凰", "Ring-perched phoenix", "Phénix perché sur l’anneau", "Fenice posata sull’anello", "Fénix posado en el anillo", "わっかにとまるフェニックス", "고리에 앉은 불사조"),
    n("炎翼騎士", "Flame-wing knight", "Chevalier aux ailes de flammes", "Cavaliere ali di fiamma", "Caballero alas de llama", "炎翼の騎士", "불꽃날개 기사"),
    n("日輪鳳凰", "Sun-disc phoenix", "Phénix au disque solaire", "Fenice del disco solare", "Fénix del disco solar", "日輪のフェニックス", "일륜 불사조"),
  ],
  "hatch-star-whale": [
    n("星斑鯨", "Star-spotted whale", "Baleine tachetée d’étoiles", "Balena a macchie di stelle", "Ballena de manchas de estrellas", "星もようクジラ", "별무늬 고래"),
    n("巡游鯨", "Cruising whale", "Baleine voyageuse", "Balena viaggiatrice", "Ballena viajera", "めぐりクジラ", "순항 고래"),
    n("星艦領航員", "Starship navigator", "Pilote du vaisseau étoilé", "Navigatore dell’astronave", "Navegante de la nave estelar", "星艦の航海士", "성함 항해사"),
    n("宇宙鯨", "Cosmic whale", "Baleine cosmique", "Balena cosmica", "Ballena cósmica", "宇宙クジラ", "우주 고래"),
  ],
  "hatch-cloud-lamb": [
    n("晶角小羊", "Crystal-horn lamb", "Agneau aux cornes de cristal", "Agnellino dalle corna di cristallo", "Corderito de cuernos de cristal", "水晶ヅノの子ヒツジ", "수정뿔 아기 양"),
    n("雲床羊", "Cloud-bed sheep", "Mouton au lit de nuages", "Pecora dal letto di nuvole", "Oveja de cama de nubes", "雲のベッドのヒツジ", "구름침대 양"),
    n("雷雲騎士", "Thundercloud knight", "Chevalier nuage d’orage", "Cavaliere nube temporalesca", "Caballero nube de tormenta", "雷雲の騎士", "뇌운 기사"),
    n("風暴公羊", "Storm ram", "Bélier des tempêtes", "Ariete della tempesta", "Carnero de la tormenta", "嵐のオヒツジ", "폭풍 숫양"),
  ],
  "hatch-forest-fawn": [
    n("花角小鹿", "Flower-antler fawn", "Faon aux bois fleuris", "Cerbiatto dalle corna fiorite", "Cervatillo de astas floridas", "花ヅノの子ジカ", "꽃뿔 아기 사슴"),
    n("花冠鹿", "Flower-crown deer", "Cerf à couronne de fleurs", "Cervo dalla corona di fiori", "Ciervo de corona de flores", "花かんむりのシカ", "꽃관 사슴"),
    n("森林騎士", "Forest knight", "Chevalier de la forêt", "Cavaliere della foresta", "Caballero del bosque", "森の騎士", "숲의 기사"),
    n("森之守護", "Forest guardian", "Gardien de la forêt", "Guardiano della foresta", "Guardián del bosque", "森の守護者", "숲의 수호자"),
  ],
  "hatch-axolotl": [
    n("晶鰓六角", "Crystal-gill axolotl", "Axolotl aux branchies de cristal", "Axolotl dalle branchie di cristallo", "Ajolote de branquias de cristal", "水晶えらのウーパールーパー", "수정 아가미 우파루파"),
    n("趴環六角", "Ring-lounging axolotl", "Axolotl allongé sur l’anneau", "Axolotl sdraiato sull’anello", "Ajolote tumbado en el anillo", "わっかでねそべるウーパールーパー", "고리에 엎드린 우파루파"),
    n("水靈術士", "Water-spirit mage", "Mage esprit de l’eau", "Mago spirito dell’acqua", "Mago espíritu del agua", "水霊の術士", "물의 정령 술사"),
    n("河靈守護", "River-spirit guardian", "Gardien esprit du fleuve", "Guardiano spirito del fiume", "Guardián espíritu del río", "河霊の守護者", "강의 정령 수호자"),
  ],
  "hatch-parrot": [
    n("冠羽鸚鵡", "Crested parrot", "Perruche huppée", "Pappagallino dal ciuffo", "Periquito copetudo", "かんむり羽のインコ", "관깃 앵무새"),
    n("棲環鸚鵡", "Ring-perched parrot", "Perruche perchée sur l’anneau", "Pappagallino posato sull’anello", "Periquito posado en el anillo", "わっかにとまるインコ", "고리에 앉은 앵무새"),
    n("傳令騎士", "Herald knight", "Chevalier héraut", "Cavaliere araldo", "Caballero heraldo", "伝令の騎士", "전령 기사"),
    n("七語守護", "Seven-tongue guardian", "Gardien aux sept langues", "Guardiano dalle sette lingue", "Guardián de las siete lenguas", "七つの言葉の守護者", "일곱 언어 수호자"),
  ],
};

/** What this form of it is called: the shop's name for its first, this table's after. */
export function formName(id: string, stage: GrowthStage, language: InterfaceLanguage): string {
  const later = stage > 0 ? FORM_NAMES[id]?.[stage - 1] : undefined;
  return later?.[language] ?? shopItem(id)?.names[language] ?? id;
}
