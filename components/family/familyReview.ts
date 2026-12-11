import { reviewWords } from "@/components/home/yumi/reviewWords";
import { eggClue, isLittleOne } from "@/lib/shop/companionCollection";
import { shopItem, type YumiOutfit } from "@/lib/shop/catalog";
import { wordsForPreview } from "@/lib/shop/companionWords";
import { familyForPreview } from "@/lib/shop/family";
import { stageOf, type Companionship, type GrowthStage } from "@/lib/shop/growth";
import { wearForPreview } from "@/lib/shop/wornOutfit";

/* A family for the review screens, from the address, so that none of this has
   to be tried on anyone's account:
   ?wear=pal-fox,hatch-dragon · &words=120 (with each of them) · &days=34 ·
   &egg=27 (of &needed=27, with &who=hatch-parrot in it) · &friends=a+b,c+d · &grew=1 (it has just grown, and
   nobody has said so) */
export function familyFromAddress() {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  if (!params.has("wear") && !params.has("egg")) return;
  const words = Number(params.get("words")) || 0, days = Math.max(1, Number(params.get("days")) || 1);
  const outfit: Record<string, string> = {};
  const companions: Record<string, Companionship> = {};
  const seen: Record<string, { stage: GrowthStage; day: number }> = {};
  for (const id of params.get("wear")?.split(",") ?? []) {
    const item = shopItem(id);
    if (!item) continue;
    outfit[item.slot] = id;
    if (!isLittleOne(id)) continue;
    companions[id] = { since: Date.now() - (days - 1) * 86_400_000, words };
    seen[id] = { stage: params.get("grew") === "1" ? 0 : stageOf(words), day: 0 };
  }
  const kept = Number(params.get("egg")) || 0, needed = Number(params.get("needed")) || 27;
  wearForPreview(outfit as YumiOutfit);
  wordsForPreview(reviewWords);
  familyForPreview({
    companions, seen,
    friends: (params.get("friends") ?? "").replace(/ /g, "+").split(",").filter(Boolean),
    egg: params.has("egg") ? { id: "preview-egg", words: kept, needed, ...eggClue(params.get("who") ?? "hatch-parrot", kept, needed) } : null,
  });
}
