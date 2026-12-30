/* =========================================================
   Japanese kanji in Traditional Chinese forms (2026-11-16)

   Japan simplified a few hundred characters in 1946 (新字体): 経験 is
   經驗 in Taiwan, 図書館 圖書館, 学生 學生. A reader who knows
   Traditional Chinese recognises the word at once when it is shown in the
   forms they know, so a Japanese card shows them when they differ (Chi:
   漢字橋樑).

   Only one-to-one pairs are listed. Characters Japan merged from several
   (予 for 預 and 豫, 弁 for 辯, 辨 and 瓣, 余 and 餘, 欠 and 缺, 台 and
   臺) are left as they are: picking one would sometimes be wrong, and a
   wrong character is worse than none. Forms are Taiwan's standard ones
   (為, 衛, 黃, 錄), not the older Japanese 旧字体 (爲, 衞).
   ========================================================= */

const PAIRS =
  "亜亞悪惡圧壓囲圍医醫壱壹隠隱栄榮営營駅驛円圓塩鹽縁緣艶豔応應欧歐殴毆桜櫻奥奧横橫温溫穏穩" +
  "仮假価價画畫会會壊壞懐懷絵繪拡擴殻殼覚覺学學楽樂渇渴缶罐巻卷陥陷勧勸寛寬関關歓歡観觀" +
  "気氣帰歸亀龜戯戲犠犧旧舊拠據挙舉峡峽挟挾狭狹暁曉区區駆驅勲勳薫薰径徑茎莖恵惠掲揭渓溪" +
  "経經蛍螢軽輕継繼鶏雞芸藝撃擊剣劍県縣倹儉険險圏圈検檢献獻権權顕顯験驗厳嚴広廣効效恒恆" +
  "黄黃鉱礦号號国國黒黑砕碎済濟斎齋剤劑雑雜参參桟棧蚕蠶惨慘賛贊残殘糸絲歯齒児兒辞辭湿濕" +
  "実實写寫釈釋寿壽収收従從渋澀獣獸縦縱粛肅処處叙敘将將称稱渉涉焼燒証證奨獎条條状狀乗乘" +
  "浄淨剰剩畳疊縄繩壌壤嬢孃譲讓醸釀触觸嘱囑寝寢尽盡図圖粋粹酔醉穂穗随隨髄髓枢樞数數瀬瀨" +
  "声聲斉齊静靜窃竊摂攝専專浅淺戦戰践踐銭錢潜潛繊纖禅禪双雙壮壯争爭荘莊捜搜挿插巣巢装裝" +
  "総總騒騷増增蔵藏臓臟属屬続續堕墮対對体體帯帶滞滯滝瀧択擇沢澤担擔単單胆膽団團断斷弾彈" +
  "遅遲痴癡虫蟲昼晝鋳鑄庁廳徴徵聴聽逓遞鉄鐵転轉点點伝傳灯燈当當党黨盗盜稲稻闘鬥徳德独獨" +
  "読讀届屆弐貳悩惱脳腦覇霸拝拜廃廢売賣麦麥発發髪髮抜拔蛮蠻浜濱払拂仏佛辺邊変變歩步宝寶" +
  "豊豐毎每万萬満滿黙默弥彌訳譯薬藥誉譽揺搖様樣謡謠来來頼賴乱亂覧覽竜龍両兩猟獵緑綠涙淚" +
  "塁壘礼禮励勵戻戾霊靈齢齡暦曆歴歷恋戀炉爐労勞楼樓禄祿録錄湾灣説說税稅鋭銳脱脫閲閱悦悅" +
  "姫姬郷鄉内內呉吳娯娛値值舎舍遥遙歳歲曽曾錬鍊隣鄰団團駐駐郵郵剣劍鎮鎮翻翻巣巢査查";

let table: Map<string, string> | null = null;

function pairs(): Map<string, string> {
  if (table) return table;
  table = new Map();
  const chars = [...PAIRS];
  for (let index = 0; index + 1 < chars.length; index += 2) {
    if (chars[index] !== chars[index + 1]) table.set(chars[index], chars[index + 1]);
  }
  return table;
}

/** `text` with each simplified kanji in its Traditional form. */
export function toTraditionalForms(text: string): string {
  const known = pairs();
  return [...text].map((char) => known.get(char) ?? char).join("");
}

/**
 * The Traditional Chinese forms of a Japanese word, or null when they are
 * the forms it is already written in (本, 日本, 先生): a card shows the
 * line only when it teaches something.
 */
export function japaneseInTraditional(text: string): string | null {
  const written = text.trim();
  if (!/\p{Script=Han}/u.test(written)) return null;
  const traditional = toTraditionalForms(written);
  return traditional === written ? null : traditional;
}

/*
 * Forms that only Japan writes: neither Taiwan's (經) nor the mainland's
 * simplified (经). 学, 国, 会, 体, 万, 来 and the rest that the mainland
 * shares are left out, and so are forms seen in Taiwan's own handwriting
 * (台, 画, 点, 豊) and characters Chinese uses for something else (芸, 糸,
 * 缶, 浜):
 * one of these in a word written in kanji alone says it is Japanese (the
 * 2026-12-17 audit: 経験, 図書館 and 駅 were taken for Chinese).
 */
const JAPANESE_ONLY = new Set(
  "亜悪圧囲隠壱栄営駅円塩縁艶応穏仮価壊懐拡殻覚渇巻陥勧寛関歓観気帰亀戯犠拠挙暁駆勲薫恵掲渓" +
  "経蛍軽継鶏撃剣県倹険圏検権顕験厳広鉱黒砕済斎剤雑桟賛歯児実釈収従渋獣縦粛処渉焼証奨乗浄" +
  "剰畳縄壌嬢譲醸図粋酔穂髄瀬斉摂専戦銭繊荘捜挿巣総騒増蔵臓続対帯滝択沢単団弾遅鋳庁徴聴逓" +
  "鉄転伝稲闘徳読弐悩脳覇拝廃売発髪抜払仏辺変歩毎満黙訳薬揺様謡頼覧竜両猟緑涙塁戻霊齢" +
  "暦歴労録説鋭閲姫郷呉娯値舎歳曽錬隣",
);

/** Whether `text` holds a kanji form only Japanese writes (経, 図, 駅). */
export function hasJapaneseOnlyKanji(text: string): boolean {
  for (const char of text) if (JAPANESE_ONLY.has(char)) return true;
  return false;
}

/*
 * Characters the mainland simplified to and Japan writes as well: 学 and 会,
 * and also 猫, 机 (a desk) and 洒 (洒落). lib/chinese/toTraditional.ts takes
 * every one of them for Simplified Chinese, which in a Japanese word they are
 * not: a learner of Japanese was shown 學校 and 貓 (2026-12-30). The table's
 * own characters that are in JIS level 1, and eight of level 2 that everyday
 * words are written with; tests/japaneseCharacters.test.ts compares the two.
 */
const SHARED_WITH_THE_MAINLAND = new Set(
  "芦医嘘厩云悦奥横欧殴黄温画会碍蛎学机却脚旧虚侠峡挟狭区躯径携茎献后号麹国晒参惨蚕残辞湿屡写寿准叙将" +
  "庄称蒋条状嘱触寝晋尽厨随数枢据栖声静税窃蝉浅潜践禅双壮争装属堕体滞脱担箪胆断着昼虫猪掴点砺党梼盗" +
  "涛灯当祷独届内迩葱猫剥麦蛮彦桧宝没俣弥薮与誉遥来莱乱里励怜礼恋炉楼禄亘湾洒刹几凛痒惧弯踪",
);

/** Whether Japan writes this character the way Simplified Chinese does. */
export const isSharedWithTheMainland = (character: string) =>
  SHARED_WITH_THE_MAINLAND.has(character);
