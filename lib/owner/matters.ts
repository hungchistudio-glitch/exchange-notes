import { fill, plural } from "@/lib/i18n/format";
import type { TranslationDictionary } from "@/lib/i18n/types";

/* =========================================================
   What is wrong, in the owner's words (Chi, 2026-12-29: 有事才推播通知我,
   一天最多一則)

   The same lines on the notice (lib/owner/watch.ts) and at the top of
   /reports, where it leads. Numbers only: never what a reader wrote.
   ========================================================= */

/** In the order they are said. */
export const MATTERS = ["backup", "uncopied", "fell", "reminders", "news", "report", "crash"] as const;

export type MatterKind = (typeof MATTERS)[number];

/** How many of each there are; for the news, the stories that did come. */
export type Matters = Partial<Record<MatterKind, number>>;

export type OwnerWatch = {
  matters: Matters;
  /** The owner's devices a notice can reach. */
  devices: number;
};

export function matterLines(matters: Matters, { watch: copy, tabs }: Pick<TranslationDictionary["reports"], "watch" | "tabs">, locale: string): string[] {
  const say: Record<MatterKind, (count: number) => string> = {
    backup: () => copy.backup,
    uncopied: () => fill(copy.uncopied, { tab: tabs.backup }),
    fell: () => copy.fell,
    reminders: () => copy.reminders,
    news: (count) => fill(copy.news, { count }),
    report: (count) => plural(count, locale, copy.reportOne, copy.reportOther),
    crash: (count) => plural(count, locale, copy.crashOne, copy.crashOther),
  };
  return MATTERS.flatMap((kind) => {
    const count = matters[kind];
    return count === undefined ? [] : [say[kind](count)];
  });
}
