"use client";

import { BookOpenText, Layers2 } from "lucide-react";
import Link from "next/link";

import type { TodaysWays as Ways } from "@/hooks/home/useTodaysWays";
import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";

import styles from "./TodaysWays.module.css";

/**
 * Today's story and the quick sort, side by side (Chi, 2027-01-01). On
 * Standard's home they are the lower half of the review key's card; on
 * Cosmic's a panel of two readings under the search. One alone has the whole
 * width. Both pages' back keys come back here (lib/navigation/cameFrom.ts).
 */
export default function TodaysWays({ ways }: { ways: Ways }) {
  const { t, locale } = useTranslation();
  const copy = t.home.ways;
  return (
    <div className={styles.ways} data-home-ways="">
      {ways.story ? (
        <Link href="/review/story?from=home" className={styles.way} data-home-story="">
          <BookOpenText size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>
            <strong>{copy.story}</strong>{" "}
            <small>{ways.story.ready ? copy.storyReady : fill(copy.storyFrom, { count: ways.story.words })}</small>
          </span>
        </Link>
      ) : null}
      {ways.sort ? (
        <Link href="/review/sort?from=home" className={styles.way} data-home-sort="">
          <Layers2 size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>
            <strong>{t.quickSort.title}</strong>{" "}
            <small>{fill(copy.sortLeft, { count: ways.sort.toLocaleString(locale) })}</small>
          </span>
        </Link>
      ) : null}
    </div>
  );
}
