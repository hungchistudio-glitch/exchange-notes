"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import Phrased from "@/components/foundation/text/Phrased";
import ExchangeNotesMark from "@/components/ui/ExchangeNotesMark";
import useTranslation from "@/hooks/i18n/useTranslation";

import styles from "./Story.module.css";

/** Before there is a story: Yumi writing it, out of these words, or why there is none today. */
export default function StoryWriting({ writing, words = [], line, children, back }: {
  writing: boolean;
  words?: readonly { id: string; text: string; lang: string }[];
  line: string;
  children?: ReactNode;
  back: { href: string; label: string };
}) {
  const { t } = useTranslation();
  return (
    <div className={styles.page} data-story-waiting={writing ? "writing" : "still"}>
      <header className={styles.head}>
        <Link href={back.href} aria-label={back.label} className={styles.back}><ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" /></Link>
        <h1 className={styles.name}>{t.story.title}</h1>
      </header>
      <div className={styles.waiting}>
        <ExchangeNotesMark className={styles.writer} />
        <p className={styles.waitingLine} role="status" aria-live="polite"><Phrased text={line} /></p>
        {words.length ? (
          <ul className={styles.chosen}>
            {words.map(({ id, text, lang }, index) => <li key={id} lang={lang} style={{ "--turn": index } as CSSProperties}>{text}</li>)}
          </ul>
        ) : null}
        {children}
      </div>
    </div>
  );
}
