import type { ReviewUpdate } from "@/lib/review/sm2";

/* =========================================================
   The reader's own words in the games (Chi, 2026-12-28: 遊戲先出自己存的
   字，不夠再用內建字)

   Playing one is reviewing it, so the games deal those due today first and
   the bank's after them. Which word comes, and what playing it does, is the
   database's (*_games_deal_own_words.sql). Here: whether this device wants
   them (on until switched off in the rules sheet), and when a word played
   comes back, in words.
   ========================================================= */

const STORAGE_KEY = "hangyumi-own-words";

export function ownWordsFirst(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setOwnWordsFirst(on: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    // Private mode: the choice lasts the page.
  }
}

/** When a word just reviewed comes back, counted from its review: "in 10 minutes", "tomorrow", "in 6 days". */
export function comesBack({ last_reviewed_at, next_review_at }: Pick<ReviewUpdate, "last_reviewed_at" | "next_review_at">, locale: string): string {
  const minutes = Math.max(1, Math.round((Date.parse(next_review_at) - Date.parse(last_reviewed_at)) / 60_000));
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const say = (count: number, unit: "minute" | "hour" | "day") => {
    const said = relative.format(count, unit);
    /* 「6 日後」 is 「6日後」 everywhere else in the app's Japanese. */
    return locale.startsWith("ja") ? said.replace(/(\d)\s+/g, "$1") : said;
  };
  if (minutes < 60) return say(minutes, "minute");
  const hours = Math.round(minutes / 60);
  return hours < 24 ? say(hours, "hour") : say(Math.round(hours / 24), "day");
}
