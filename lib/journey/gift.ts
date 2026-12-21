import type { ShopItem } from "@/lib/shop/catalog";

/** Its id, permanent. */
export const JOURNEY_GIFT = "journey-seven-lights";

/** Yumi's gift for the first seven days (Chi, 2026-12-21: 走完給一份 Yumi 的專屬小禮物):
    seven lights on a chain, each a little brighter than the last. Never sold,
    in no chest; built in lib/yumi3d/journeyGift.ts. */
export const JOURNEY_GIFT_PIECE: ShopItem & { intro: ShopItem["names"] } = {
  id: JOURNEY_GIFT, country: "basic", slot: "necklace", price: 99, tone: "#5a9bd8",
  names: {
    "traditional-chinese": "七日光珠鍊", english: "Seven-day lights", french: "Collier des sept lueurs", italian: "Collana delle sette luci",
    spanish: "Collar de las siete luces", japanese: "七日のあかりの首飾り", korean: "일곱 날의 빛 목걸이",
  },
  intro: {
    "traditional-chinese": "七顆光珠，一天點亮一顆。最亮的那顆，是你走到第七天的那一刻。",
    english: "Seven lights, one lit each day. The brightest is the day you made it all the way here.",
    french: "Sept lueurs, une par jour. La plus vive est celle du septième jour, le vôtre.",
    italian: "Sette luci, una per ogni giorno. La più viva è quella del settimo giorno, il tuo.",
    spanish: "Siete luces, una por cada día. La más viva es la del día en que llegaste hasta aquí.",
    japanese: "一日にひとつ灯った、七つのあかり。いちばん明るいのは、七日目にたどり着いたあなたの一粒です。",
    korean: "하루에 하나씩 켜진 일곱 개의 빛. 가장 밝은 빛은 일곱째 날에 다다른 당신의 것이에요.",
  },
};
