"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import Screen from "@/components/foundation/layout/Screen";
import { NOTHING_EARNED, withAnswer } from "@/components/review/ReviewEarned";
import { useOptionalLexiconSearchSheet } from "@/contexts/LexiconSearchContext";
import { useVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { aiOffHereOnDevice } from "@/lib/ai/regionClient";
import { announceHomeMoment } from "@/lib/home/homeMoments";
import { getLanguage } from "@/lib/languages";
import { recapBackHref } from "@/lib/navigation/cameFrom";
import { reviewWordsOf } from "@/lib/review/getTodaysReview";
import { gradeCard } from "@/lib/review/saveReviewResult";
import { scheduleOf } from "@/lib/review/schedule";
import { isDueAt } from "@/lib/review/today";
import { ENERGY_PER_REVIEWED_WORD, tellReviewEnergyHere } from "@/lib/shop/energy";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { storyWords } from "@/lib/story/pick";
import { keptStory, readStory, sayRead, StoryError, writeStory, type WriteFailure } from "@/lib/story/todaysStory";
import { FEWEST_WORDS, type DailyStory } from "@/lib/story/types";
import type { VocabularyItem } from "@/lib/types/app";

import StoryView, { type Finish } from "./StoryView";
import StoryWriting from "./StoryWriting";
import styles from "./Story.module.css";

const sameDay = (value: string | null | undefined, now: number) => Boolean(value) && new Date(value!).toDateString() === new Date(now).toDateString();

/** What reading it answers: its words that are still due, and how many of those pay today. */
function stillDue(story: DailyStory, items: readonly VocabularyItem[], now: number) {
  const due = story.words.flatMap(({ id }) => items.find((item) => item.id === id && isDueAt(item, now)) ?? []);
  return { due, energy: due.filter((item) => !sameDay(item.last_reviewed_at, now)).length * ENERGY_PER_REVIEWED_WORD };
}

/** Today's short story, for whoever is signed in (Chi, 2026-12-31: 今天的小故事). */
export default function StoryPage() {
  const { t } = useTranslation();
  const copy = t.story;
  const { items, loading, error, updateItem } = useVocabulary();
  const { learningLanguage } = useDisplayLanguages();
  const openSearch = useOptionalLexiconSearchSheet()?.openSearch;
  const from = useSearchParams().get("from");
  const back = { href: recapBackHref(from), label: from === "home" ? t.review.backToHome : t.quickSort.backToReview };

  const [story, setStory] = useState<DailyStory | null>(null);
  const [failed, setFailed] = useState<WriteFailure | null>(null);
  const [asked, setAsked] = useState(false);
  const [finish, setFinish] = useState<Extract<Finish, { is: "saving" | "done" }> | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  const [now] = useState(() => Date.now());

  /* The one there is, first: on this phone at once, then from the server. */
  useEffect(() => {
    let here = true;
    const kept = keptStory();
    void Promise.resolve().then(() => { if (here && kept) setStory(kept); });
    readStory().then(
      (read) => {
        if (!here) return;
        if (read) setStory(read);
        setAsked(true);
      },
      (problem) => {
        console.error(problem);
        if (!here) return;
        // Nobody answered. With one on the phone there is nothing to say.
        if (!kept) setFailed("offline");
      },
    );
    return () => { here = false; };
  }, []);

  const words = useMemo(() => storyWords(reviewWordsOf(items, now), learningLanguage, now), [items, learningLanguage, now]);
  const ready = asked && !story && !failed && (!loading || items.length > 0);

  /* None yet: she writes it, once. */
  const writing = useRef(false);
  const write = useCallback(async () => {
    if (writing.current) return;
    writing.current = true;
    setFailed(null);
    try {
      const fresh = (await readStory().catch(() => null)) ?? (await writeStory(words.map(({ id }) => id)));
      setStory(fresh);
      interfaceSounds.page();
    } catch (problem) {
      console.error(problem);
      setFailed(problem instanceof StoryError ? problem.why : "busy");
    } finally {
      writing.current = false;
    }
  }, [words]);
  useEffect(() => {
    if (!ready || words.length < FEWEST_WORDS || aiOffHereOnDevice()) return;
    const timer = window.setTimeout(() => void write(), 0);
    return () => window.clearTimeout(timer);
  }, [ready, words, write]);

  if (story) {
    const { due, energy } = stillDue(story, items, now);

    const read = async (lookedUp: ReadonlySet<string>) => {
      setNotSaved(false);
      setFinish({ is: "saving", done: 0, words: due.length });
      const over = tellReviewEnergyHere();
      let earned = NOTHING_EARNED;
      try {
        for (const [at, item] of due.entries()) {
          const { update, ...paid } = await gradeCard({ ...scheduleOf(item), id: item.id }, lookedUp.has(item.id) ? "hard" : "good");
          earned = withAnswer(earned, paid);
          updateItem({ ...item, ...update });
          if (paid.energy) interfaceSounds.capsule();
          setFinish({ is: "saving", done: at + 1, words: due.length });
        }
        if (due.length) announceHomeMoment("review-graded");
        void sayRead(story).catch((problem) => console.error(problem));
        interfaceSounds.formed(false);
        setFinish({ is: "done", words: due.length, energy: earned.capsules });
      } catch (problem) {
        // Those answered are answered; the key asks for the rest.
        console.error(problem);
        setNotSaved(true);
        setFinish(null);
      } finally {
        over(earned.capsules + earned.bonus);
      }
    };

    return (
      <Screen contentClassName="flex flex-col pb-0!">
        <StoryView
          key={story.day}
          story={story}
          finish={finish ?? { is: "reading", words: due.length, energy, failed: notSaved }}
          onFinish={(lookedUp) => void read(lookedUp)}
          onLookUp={openSearch ? (word) => openSearch({ query: word.trim(), autoSubmit: true }) : undefined}
          back={back}
        />
      </Screen>
    );
  }

  const why: WriteFailure | null = failed ?? (ready && aiOffHereOnDevice() ? "region" : ready && words.length < FEWEST_WORDS && error !== "load-failed" ? "words" : null);
  return (
    <Screen contentClassName="flex flex-col pb-0!">
      <StoryWriting
        writing={why === null}
        words={why === null ? words.map(({ id, term, termLanguage }) => ({ id, text: term, lang: getLanguage(termLanguage).htmlLang })) : []}
        line={why === null ? copy.writing : why === "region" ? t.aiRegion.detail : copy.none[why]}
        back={back}
      >
        {why === "busy" || why === "offline" ? (
          <button
            type="button"
            className={styles.again}
            onClick={() => {
              setFailed(null);
              setAsked(true);
            }}
          >
            {t.hello.retry}
          </button>
        ) : null}
      </StoryWriting>
    </Screen>
  );
}
