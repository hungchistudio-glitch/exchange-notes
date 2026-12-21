"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import family from "@/components/family/Family.module.css";
import ExchangeNotesMark from "@/components/ui/ExchangeNotesMark";
import useCosmicMode from "@/hooks/useCosmicMode";
import useTranslation from "@/hooks/i18n/useTranslation";

import styles from "./Stay.module.css";

const LEAVES_MS = 240;

/**
 * Something Yumi says by herself, at the top of the screen: the card the
 * little ones' notes use, with her on it, and its keys on a row of their own
 * so a long sentence in any of the seven languages keeps its width.
 *
 * It asks for nothing twice: the close key and any answer both end it.
 * `stays` lets it go by itself, unless a finger or the keyboard is on it.
 */
export default function YumiNote({ kind, title, line, foot, keys, stays, onGone }: {
  kind: string;
  title: string;
  line?: string;
  /** Under the line: the seven days as dots. */
  foot?: ReactNode;
  /** The answers; each is given a way to send the note off. */
  keys?: (leave: () => void) => ReactNode;
  stays?: number;
  onGone: () => void;
}) {
  const { t } = useTranslation();
  const cosmic = useCosmicMode();
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  const goneRef = useRef(onGone);
  useEffect(() => { goneRef.current = onGone; });

  useEffect(() => {
    if (!stays || held || leaving) return;
    const timer = window.setTimeout(() => setLeaving(true), stays);
    return () => window.clearTimeout(timer);
  }, [stays, held, leaving]);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => goneRef.current(), LEAVES_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <aside
      className={`${family.note} ${styles.note}`}
      data-yumi-note={kind}
      data-leaving={leaving ? "true" : undefined}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span className={styles.yumi} aria-hidden="true"><ExchangeNotesMark cosmic={cosmic} /></span>
      <span className={family.noteText} role="status">
        <strong>{title}</strong>
        {line ? <span>{line}</span> : null}
        {foot}
      </span>
      <button type="button" className={family.noteClose} aria-label={t.common.close} onClick={() => setLeaving(true)}>
        <X size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      {keys ? <span className={styles.keys}>{keys(() => setLeaving(true))}</span> : null}
    </aside>,
    document.body,
  );
}

/** The one Yumi hopes for, and the quiet one beside it. */
export function NoteKey({ quiet = false, busy = false, onClick, children }: { quiet?: boolean; busy?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={quiet ? styles.quiet : styles.go} aria-busy={busy || undefined} disabled={busy} onClick={onClick}>
      {children}
    </button>
  );
}
