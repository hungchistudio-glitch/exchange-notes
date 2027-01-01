"use client";

import { ArrowRight, BookOpenText } from "lucide-react";
import Link from "next/link";

import { useOptionalLearningLanguageContext } from "@/contexts/LearningLanguageContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import { aiOffHereOnDevice } from "@/lib/ai/regionClient";
import { insertValues } from "@/lib/utils";
import type { ReviewWords } from "@/lib/review/getTodaysReview";
import { storyWords } from "@/lib/story/pick";
import { keptStory } from "@/lib/story/todaysStory";
import { FEWEST_WORDS } from "@/lib/story/types";

import styles from "./Story.module.css";

/**
 * The way to today's story, on the review page once its words are there: only
 * where there is one, or enough words to write one from. Draws on the
 * device's own copy, so it must not be rendered on the server.
 */
export default function StoryDoor({ words, href }: { words: ReviewWords; href: string }) {
  const { t } = useTranslation();
  const copy = t.story;
  const learning = useOptionalLearningLanguageContext()?.learningLanguage;
  const kept = keptStory();
  const chosen = kept ? [] : storyWords(words, learning);
  if (!kept && (chosen.length < FEWEST_WORDS || aiOffHereOnDevice())) return null;
  return (
    <Link href={href} data-flip="" data-review-story="" className={`hud-panel ${styles.door}`}>
      <span className={styles.doorMark} aria-hidden="true"><BookOpenText size={19} strokeWidth={1.8} /></span>
      <span className={styles.doorWords}>
        <span className={styles.doorName}>{copy.title}</span>{" "}
        <span className={styles.doorLine}>
          {kept ? (kept.readAt ? copy.doorRead : copy.doorReady) : insertValues(copy.door, { count: chosen.length })}
        </span>
      </span>
      <ArrowRight size={17} strokeWidth={1.9} className="shrink-0" aria-hidden="true" />
    </Link>
  );
}
