"use client";

import { useMemo, useState } from "react";

import useMinuteTick from "@/hooks/useMinuteTick";
import type { LanguageCode } from "@/lib/languages";
import { capsuleQueue, isResting, keepPlaces } from "@/lib/pet/capsules";
import { buildCookies } from "@/lib/pet/moodEngine";
import type { Cookie } from "@/lib/pet/types";
import type { VocabularyItem } from "@/lib/types/app";

/** The queue as it stands now, by id. */
function queueNow(items: readonly VocabularyItem[], now = Date.now()) {
  const { words, today } = capsuleQueue(items, now);
  const ids = words.map((word) => word.id);
  return {
    ids,
    today: ids.slice(0, today),
    words: new Map(words.map((word) => [word.id, word])),
    resting: new Set(words.filter((word) => isResting(word, now)).map((word) => word.id)),
  };
}

/**
 * The letter capsules to feed Yumi, for a screen with room for `places` of
 * them: both homes and the library (lib/pet/capsules.ts says which words
 * those are, and why).
 *
 * The first `places` are the ones to show, each in the place it had. What
 * comes after is the rest of what the day asks for, for a tray that says how
 * many more there are and can open; new words beyond the day's ten wait for a
 * free place without being counted, as on every other screen.
 *
 * Read again every minute: a word falls due, and a forgotten one is asked
 * again, while the app stays open.
 */
export default function useCapsules(
  items: readonly VocabularyItem[],
  { places, learningLanguage, supportLanguage }: {
    places: number;
    learningLanguage: LanguageCode;
    supportLanguage?: LanguageCode;
  },
): Cookie[] {
  const minute = useMinuteTick();
  // minute: which words are due reads the clock.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const queue = useMemo(() => queueNow(items), [items, minute]);

  /* Who stands where, kept from one render to the next. Worked out while
     rendering, so a capsule that was just answered is never drawn once more. */
  const [shown, setShown] = useState<readonly string[]>([]);
  const next = useMemo(() => keepPlaces(shown, queue.ids, places, queue.resting), [shown, queue, places]);
  if (next.length !== shown.length || next.some((id, at) => id !== shown[at])) setShown(next);

  return useMemo(() => {
    const onScreen = new Set(shown);
    const words = [...shown, ...queue.today.filter((id) => !onScreen.has(id))]
      .flatMap((id) => queue.words.get(id) ?? []);
    return buildCookies(items, { words, display: { learningLanguage, supportLanguage } });
  }, [items, queue, shown, learningLanguage, supportLanguage]);
}
