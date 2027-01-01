"use client";

import { Check } from "lucide-react";
import Link from "next/link";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";

import styles from "./Hello.module.css";

export type KeepState = { is: "idle" | "keeping" | "failed" } | { is: "kept" | "already"; word: string };

/**
 * The page's one main key: take the word (Chi, 2026-12-31). Pressed, it is in
 * the reader's library; for a visitor without an account it goes to sign-in
 * with the word waiting (lib/hello/keptWord.ts). Only this key ever saves it.
 */
export default function HelloKeep({ state, onKeep, wordsHref }: { state: KeepState; onKeep: () => void; wordsHref: string }) {
  const { t } = useTranslation();
  const copy = t.hello;

  return (
    <div className={styles.keep}>
      {state.is === "kept" || state.is === "already" ? (
        <Link className={styles.secondary} href={wordsHref}>
          <Check size={18} strokeWidth={2.2} aria-hidden="true" />
          {copy.seeWords}
        </Link>
      ) : (
        <button type="button" className={styles.primary} data-hello-keep="" onClick={onKeep} disabled={state.is === "keeping"}>
          {state.is === "keeping" ? copy.keeping : copy.keepWord}
        </button>
      )}
      <p className={styles.keepStatus} role="status">
        {state.is === "kept"
          ? fill(copy.kept, { word: state.word })
          : state.is === "already"
            ? fill(copy.keptAlready, { word: state.word })
            : state.is === "failed" ? copy.keepFailed : ""}
      </p>
    </div>
  );
}
