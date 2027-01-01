import type { LanguageCode } from "@/lib/languages";

import { composeStory } from "./compose";
import type { DailyStory } from "./types";

/* Stories written by hand for the page without an account (app/story-review) and the tests: the answer a model gives, put through the same checks. */
const SAMPLES = {
  en: {
    words: [["borrow", "借入"], ["umbrella", "雨傘"], ["harbour", "港口"], ["reluctant", "不情願的"], ["take for granted", "視為理所當然"], ["journey", "旅程"]],
    title: "The Blue Umbrella", titleMeaning: "藍色的雨傘",
    sentences: [
      ["It was raining at the harbour, and Mia had no umbrella.", "港口下著雨，米亞沒有帶傘。"],
      ["An old man on the bench said, “You can borrow mine.”", "長椅上的老先生說：「我的借你。」"],
      ["She was reluctant, but the rain was very cold.", "她有點不好意思，可是雨真的很冷。"],
      ["On the long journey home, she wrote a small thank-you card.", "在回家的長路上，她寫了一張小小的感謝卡。"],
      ["The next day she gave it to him, with the blue umbrella.", "隔天，她把卡片和藍色的雨傘一起還給他。"],
      ["“People take for granted that it will stop raining,” he said, “but not that someone comes back.”", "他說：「大家都以為雨一定會停，卻不敢以為有人會回來。」"],
    ],
  },
  ja: {
    words: [["経験", "經驗"], ["駅", "車站"], ["親切", "親切"], ["忘れる", "忘記"]],
    title: "駅の小さな親切", titleMeaning: "車站裡的小小親切",
    sentences: [
      ["朝、私は駅で切符をなくしました。", "早上，我在車站弄丟了車票。"],
      ["知らない人が一緒に探してくれました。", "一個不認識的人陪我一起找。"],
      ["とても親切な人でした。", "是個非常親切的人。"],
      ["切符は私の本の中にありました。", "原來車票夾在我的書裡。"],
      ["いい経験だったので、忘れません。", "這是很好的經驗，我不會忘記。"],
    ],
  },
  "zh-TW": {
    words: [["旅行", "travel"], ["窗戶", "window"], ["安靜", "quiet"], ["約定", "promise"]],
    title: "窗邊的約定", titleMeaning: "A Promise by the Window",
    sentences: [
      ["小安第一次一個人去旅行。", "Xiao An went travelling alone for the first time."],
      ["火車上很安靜，她看著窗戶外面的海。", "The train was quiet, and she looked at the sea outside the window."],
      ["她打電話給奶奶，說海是藍色的。", "She called her grandmother and said the sea was blue."],
      ["奶奶笑了，她們有了一個新的約定：明年一起來。", "Her grandmother laughed, and they made a new promise: next year, together."],
    ],
  },
} as const;

export type StorySample = keyof typeof SAMPLES;
export const isStorySample = (value: unknown): value is StorySample => typeof value === "string" && value in SAMPLES;

export function storySample(language: StorySample): DailyStory {
  const { words, title, titleMeaning, sentences } = SAMPLES[language];
  const meaningLanguage: LanguageCode = language === "zh-TW" ? "en" : "zh-TW";
  const asked = words.map(([term, meaning], at) => ({ id: `sample-${at}`, term, meaning }));
  const story = composeStory({ title, titleMeaning, sentences: sentences.map(([text, meaning]) => ({ text, meaning })), words: [] }, asked, language, meaningLanguage);
  if (!story) throw new Error("The sample story does not hold.");
  return { day: "2026-12-31", language, meaningLanguage, ...story, createdAt: "2026-12-31T08:00:00.000Z", readAt: null };
}
