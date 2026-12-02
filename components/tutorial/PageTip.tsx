"use client";

import { useSyncExternalStore } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import type { InterfaceMode } from "@/lib/appPreferences";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { insideIphoneApp } from "@/lib/pocket/device";

import styles from "./TutorialCoach.module.css";

/* =========================================================
   A page's first-visit tip (Chi, 2026-12-01: 教學應該重做 · 三章精簡)

   The fifth edition of the tour keeps three chapters: ask, keep, feed and
   say a word on Home; the library and one card reviewed; then the optional
   extras. What the old tour walked through page by page — the dial, the
   halo, the Lab, Messages, Notes, Discover, Settings — is said here
   instead, once, the first time the reader opens that page after the tour
   is over or skipped. One small card, one key to put it away, nothing lit
   and nothing waited for: the page is theirs to use.

   Per device, like the tour (lib/home/tutorialCoach.ts).
   ========================================================= */

type TipKey = keyof Pick<
  TranslationDictionary["tutorial"]["coach"]["steps"],
  "meet" | "halo" | "pronunciation" | "share" | "notes" | "discover" | "settings" | "readings" | "pocket"
>;

type Tip = {
  key: TipKey;
  route: string;
  /** Only in this look: the tip names something only it has. */
  mode?: InterfaceMode;
  /** Only inside the iPhone app. */
  iphoneApp?: boolean;
};

/** In order: on a page with two, the second waits for the next visit. */
export const PAGE_TIPS: readonly Tip[] = [
  { key: "meet", route: "/home", mode: "standard" },
  { key: "pocket", route: "/home", iphoneApp: true },
  { key: "halo", route: "/vocabulary", mode: "standard" },
  { key: "pronunciation", route: "/pronunciation" },
  { key: "share", route: "/messages" },
  { key: "notes", route: "/notes" },
  { key: "discover", route: "/discover" },
  { key: "settings", route: "/profile" },
  { key: "readings", route: "/profile" },
];

const SEEN_KEY = "yumi-tips-seen";

let seenCache: readonly string[] | null = null;
const listeners = new Set<() => void>();

function readSeen(): readonly string[] {
  if (seenCache) return seenCache;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
    seenCache = Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    /* Blocked storage: every tip counts as seen, rather than one that never goes away. */
    seenCache = PAGE_TIPS.map((tip) => tip.key);
  }
  return seenCache;
}

const ALL: readonly string[] = PAGE_TIPS.map((tip) => tip.key);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function markTipSeen(key: string) {
  const next = [...readSeen().filter((seen) => seen !== key), key];
  seenCache = next;
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(next));
  } catch {
    /* Gone for this page's life, which is the most it can be. */
  }
  for (const listener of listeners) listener();
}

/** Tests only. */
export function resetTipsForTests() {
  seenCache = null;
}

const subscribeNothing = () => () => {};

export default function PageTip({
  pathname,
  interfaceMode,
  hidden = false,
}: {
  pathname: string;
  interfaceMode: InterfaceMode;
  /** Something stands over the page (a mode switch, the search sheet). */
  hidden?: boolean;
}) {
  const { t } = useTranslation();
  const copy = t.tutorial.coach;
  /* The server has no storage: it says every tip was seen, so nothing flashes. */
  const seen = useSyncExternalStore(subscribe, readSeen, () => ALL);
  const iphoneApp = useSyncExternalStore(subscribeNothing, insideIphoneApp, () => false);

  if (hidden) return null;
  const tip = PAGE_TIPS.find(
    (candidate) =>
      candidate.route === pathname &&
      (!candidate.mode || candidate.mode === interfaceMode) &&
      (!candidate.iphoneApp || iphoneApp) &&
      !seen.includes(candidate.key),
  );
  if (!tip) return null;

  const stepCopy = copy.steps[tip.key];
  const tasks = "tasks" in stepCopy ? Object.values(stepCopy.tasks) : null;
  const placement = pathname === "/home" ? ` ${styles.foot}` : ` ${styles.docked}`;

  return (
    <aside className={`${styles.coach}${placement}`} role="status" aria-live="polite">
      <div className={styles.card} data-coach-card="" data-page-tip={tip.key} data-yumi-protected="">
        <p className={styles.body}>{stepCopy.body}</p>
        {tasks ? (
          <ol className={styles.tasks}>
            {tasks.map((task, at) => (
              <li key={task} data-state="later">
                <span className={styles.tick} aria-hidden="true">
                  {at + 1}
                </span>
                <span>{task}</span>
              </li>
            ))}
          </ol>
        ) : null}
        <div className={styles.keys}>
          <button type="button" className={styles.next} onClick={() => markTipSeen(tip.key)}>
            {copy.tipDismiss}
          </button>
        </div>
      </div>
    </aside>
  );
}
