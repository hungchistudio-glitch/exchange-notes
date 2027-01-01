"use client";

import { ChevronLeft } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { fill } from "@/lib/i18n/format";
import { MOST_LETTERS, namePet, tidyName } from "@/lib/shop/petCare";

import styles from "./PetCare.module.css";

/* 幫牠取名字 (Chi, 2026-12-31): one field, one key. It is called so from then
   on wherever the app speaks of it (lib/shop/petCare.ts, useCalled), and it
   can be changed at any time, or taken back. */
export default function PetName({ pet, name, onNamed, onBack, later }: {
  pet: string;
  name: string | null;
  onNamed: (name: string | null) => void;
  onBack: () => void;
  /** Just hatched: asked, and may be left for later. */
  later?: boolean;
}) {
  const { t, locale } = useTranslation();
  const copy = t.petCare;
  const [typed, setTyped] = useState(name ?? "");
  const fieldRef = useRef<HTMLInputElement>(null);
  const id = useId();
  useEffect(() => { fieldRef.current?.focus({ preventScroll: true }); }, []);
  const tidy = tidyName(typed);
  const save = (to: string) => { namePet(pet, to); onNamed(to || null); };
  return (
    <form className={styles.sheet} aria-label={copy.nameKey} onSubmit={event => { event.preventDefault(); if (tidy) save(tidy); }}>
      <header className={styles.head}>
        {later ? <span /> : <button type="button" className={styles.back} aria-label={copy.back} onClick={onBack}><ChevronLeft size={20} strokeWidth={2} aria-hidden="true" /></button>}
        <h3>{copy.nameAsk}</h3>
      </header>
      <label className={styles.field} htmlFor={id}>
        <span className="sr-only">{copy.nameLabel}</span>
        <input
          ref={fieldRef} id={id} type="text" value={typed} autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done"
          aria-describedby={`${id}-hint`}
          // Counted as it will be kept: a letter of any script is one. While it is being composed (注音, かな) nothing is cut.
          onChange={event => setTyped((event.nativeEvent as InputEvent).isComposing ? event.target.value : [...event.target.value].slice(0, MOST_LETTERS).join(""))}
          onCompositionEnd={event => setTyped([...event.currentTarget.value].slice(0, MOST_LETTERS).join(""))}
        />
      </label>
      <p id={`${id}-hint`} className={styles.small}>{fill(copy.nameHint, { count: MOST_LETTERS.toLocaleString(locale) })}</p>
      <div className={styles.keys}>
        <button type="submit" className={styles.main} disabled={!tidy || tidy === name}>{copy.nameSave}</button>
        {name ? <button type="button" className={styles.quiet} onClick={() => save("")}>{copy.nameReset}</button>
          : later ? <button type="button" className={styles.quiet} onClick={onBack}>{copy.later}</button> : null}
      </div>
    </form>
  );
}
