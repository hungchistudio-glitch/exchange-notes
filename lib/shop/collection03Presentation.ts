import type { InterfaceLanguage } from "@/lib/appPreferences";
import type { ShopItem } from "./catalog";
import { isCollection03 } from "./collection03";
import { isCollection04Orbital, isCollection04Space } from "./collection04";
import { isCompanion } from "./companionCollection";
import { isLivingSkinItem } from "./livingSkinCollection";

export type ShopCollection = "all" | "companion" | "specimen" | "original" | "station33" | "collection03" | "earth03" | "dark03" | "finish03";
export const SHOP_COLLECTIONS: ShopCollection[] = ["all", "companion", "specimen", "original", "station33", "collection03"];
/*
 * The five collections: the Living Companions ("companion", 2026-12-10,
 * companionCollection.ts), the Living Specimens ("specimen", the shop's only
 * skins since 2026-12-07, livingSkinCollection.ts), Earth Keepsakes
 * ("original"), Orbital Atelier ("station33": the s33- pieces and Collection
 * 04's orbital ones) and Deep Space Treasures ("collection03": Collection 03
 * and Collection 04's space ones). The finer filters below are Collection
 * 03's own.
 */
export function inShopCollection(item: ShopItem, collection: ShopCollection) {
  if (collection === "all") return true;
  if (collection === "companion") return isCompanion(item.id);
  if (isCompanion(item.id)) return false;
  const specimen = isLivingSkinItem(item.id);
  if (collection === "specimen") return specimen;
  if (specimen) return false;
  const orbital = item.id.startsWith("s33-") || isCollection04Orbital(item.id);
  const deepSpace = isCollection03(item.id) || isCollection04Space(item.id);
  if (collection === "original") return !orbital && !deepSpace;
  if (collection === "station33") return orbital;
  if (collection === "collection03") return deepSpace;
  if (!isCollection03(item.id)) return false;
  if (collection === "earth03") return item.country !== "basic";
  if (collection === "finish03") return item.slot === "material";
  return item.country === "basic" && item.slot !== "material";
}
type Copy = { labels: Record<ShopCollection,string>; preview: string; newItem: string };
export const COLLECTION03_COPY: Record<InterfaceLanguage, Copy> = {
  "traditional-chinese": {labels:{all:"全部系列",companion:"活體夥伴",specimen:"活體標本",original:"地球拾光",station33:"軌道工坊",collection03:"深空珍藏",earth03:"地球紀念品",dark03:"暗黑科技",finish03:"身體材質"},preview:"第 03 系列試閱 · 新品價格為提案。試用餘額與購買只保留在此頁，不影響你的帳戶。",newItem:"新品"},
  english:{labels:{all:"All collections",companion:"Living Companions",specimen:"Living Specimens",original:"Earth Keepsakes",station33:"Orbital Atelier",collection03:"Deep Space Treasures",earth03:"Earth souvenirs",dark03:"Dark technology",finish03:"Shell finishes"},preview:"Collection 03 preview · New prices are proposals. Trial balance and purchases stay on this page and do not affect your account.",newItem:"New"},
  french:{labels:{all:"Toutes les collections",companion:"Compagnons vivants",specimen:"Spécimens vivants",original:"Souvenirs de la Terre",station33:"Atelier orbital",collection03:"Trésors de l’espace lointain",earth03:"Souvenirs de la Terre",dark03:"Technologie sombre",finish03:"Matières du corps"},preview:"Aperçu de la collection 03 · Prix proposés. Le solde et les achats d’essai restent sur cette page, sans effet sur votre compte.",newItem:"Nouveau"},
  italian:{labels:{all:"Tutte le collezioni",companion:"Compagni viventi",specimen:"Esemplari viventi",original:"Ricordi della Terra",station33:"Atelier orbitale",collection03:"Tesori dello spazio profondo",earth03:"Ricordi della Terra",dark03:"Tecnologia oscura",finish03:"Materiali del corpo"},preview:"Anteprima della collezione 03 · Prezzi proposti. Il saldo e gli acquisti di prova restano su questa pagina e non modificano il tuo account.",newItem:"Novità"},
  spanish:{labels:{all:"Todas las colecciones",companion:"Compañeros vivos",specimen:"Especímenes vivos",original:"Recuerdos de la Tierra",station33:"Taller orbital",collection03:"Tesoros del espacio profundo",earth03:"Recuerdos de la Tierra",dark03:"Tecnología oscura",finish03:"Materiales del cuerpo"},preview:"Vista previa de la colección 03 · Precios propuestos. El saldo y las compras de prueba permanecen en esta página y no afectan a tu cuenta.",newItem:"Nuevo"},
  japanese:{labels:{all:"すべてのコレクション",companion:"生きた仲間",specimen:"生きた標本",original:"地球のおみやげ",station33:"軌道の工房",collection03:"深宇宙の宝物",earth03:"地球のおみやげ",dark03:"ダークテクノロジー",finish03:"殻の質感"},preview:"コレクション03のプレビュー・新しい価格は提案です。お試しの残高と購入はこのページだけのもので、アカウントには影響しません。",newItem:"新着"},
  korean:{labels:{all:"모든 컬렉션",companion:"살아 있는 친구들",specimen:"살아 있는 표본",original:"지구의 기념품",station33:"궤도 공방",collection03:"심우주의 보물",earth03:"지구 기념품",dark03:"다크 테크놀로지",finish03:"껍질 마감"},preview:"컬렉션 03 미리보기 · 새 가격은 제안이에요. 체험 잔액과 구매는 이 페이지에만 남고 계정에는 영향을 주지 않아요.",newItem:"신상"},
};
