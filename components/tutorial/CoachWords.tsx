"use client";

import { Check } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import CrackedEgg, { flightKeyframes, knockOn } from "@/components/family/CrackedEgg";
import family from "@/components/family/Family.module.css";
import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { announceHomeMoment } from "@/lib/home/homeMoments";
import { fill, plural } from "@/lib/i18n/format";
import { saidWhoCameHome, useCameHome } from "@/lib/landing/metPet";
import { announceWordSaved } from "@/lib/pet/wordSaved";
import { eggNeeds, HATCHLING_ITEMS, isHatchling, sentence } from "@/lib/shop/companionCollection";
import { inLibrary } from "@/lib/shop/companionWords";
import { pointAtEgg } from "@/lib/shop/eggMoment";
import { askFamily, familyIsPreview, getFamily, readyEgg, useFamily } from "@/lib/shop/family";
import { useCalled } from "@/lib/shop/petCare";
import type { GrowthStage } from "@/lib/shop/growth";
import type { BroughtWord } from "@/lib/shop/petWordLevels";
import { fetchBrought, keptInPreview } from "@/lib/shop/petWords";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import type { VocabularyItem } from "@/lib/types/app";
import { keepBrought } from "@/lib/vocabulary/keepBrought";
import { STARTERS, starterCards } from "@/lib/vocabulary/starterWords";

import coach from "./TutorialCoach.module.css";
import styles from "./CoachWords.module.css";

/* =========================================================
   The first words, kept with a tap each, and the egg they hatch

   Chi, 2026-12-28: 每個新帳號都送第一顆蛋 · 導覽第一步直接給字卡，點一下就存，
   存滿 3 個字當場孵化. Many who signed up never kept a word, and few ever had
   an egg: the tour began by asking for a word to be thought of, typed and
   looked up, and the egg was something to buy.

   Now the reader's first egg is there from the start (the database gives it:
   supabase/migrations, first_egg_for_everyone), and this is the first thing
   the tour shows: six everyday words with their meanings, in the reader's
   own two languages. A tap sends the word into the egg as a light and into
   the library as any other save; the shell cracks a third further, and on
   the third the egg stands beside Yumi, to be opened there (EggAtHome.tsx).
   Someone past "coffee" can ask for harder ones (換難一點的).

   Two places show it: the tour (TutorialCoach.tsx, step `words`), and once,
   on Home, a tip for a reader whose tour is long over and whose first egg
   still waits (PageTip.tsx, `egg`).

   ── The count ──────────────────────────────────────────────────────────

   The account counts the egg's words, and is the one that opens it. Here a
   word counts as soon as it is saved, ahead of the account's next answer;
   when this side thinks the egg is full the account is asked at once, and
   what it says is what stands.

   ── With no first egg ──────────────────────────────────────────────────

   A tour seen again from Settings, or with no signal: the same cards, and
   three words are the step.
   ========================================================= */

/** The words a first egg takes. */
const FIRST_EGG = eggNeeds(0);
/** The light's way from a card into the egg. */
const FLIGHT_MS = 520;
/** The egg is asked about again this soon when the account is a word behind, this many times. */
const ASK_AGAIN_MS = 900;
const ASKS = 3;

type Mark = "saving" | "kept" | "failed";

/** Kept already: not for a card. */
const has = (library: readonly VocabularyItem[] | undefined, word: BroughtWord) => inLibrary(library ?? [], word.term, word.termLanguage);

/** The word leaves its card as a light and goes into the egg. Over once it is in. */
async function sendInto(word: string, from: DOMRect, egg: HTMLElement | null) {
  if (!egg || typeof egg.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const light = document.createElement("span");
  light.className = family.momentLight;
  light.dataset.word = "";
  light.setAttribute("aria-hidden", "true");
  light.textContent = word;
  document.body.append(light);
  const to = egg.getBoundingClientRect();
  try {
    await light.animate(flightKeyframes(
      { x: from.left + from.width / 2, y: from.top + from.height / 2 },
      { x: to.left + to.width / 2, y: to.top + to.height * 0.55 },
      { width: light.offsetWidth, height: light.offsetHeight },
    ), { duration: FLIGHT_MS, easing: "linear", fill: "both" }).finished;
  } catch { /* Cancelled: it is as good as in. */ } finally { light.remove(); }
}

export default function CoachWords({ label, keys }: {
  /** The step's number. A tip has none, and its harder words sit with its keys. */
  label?: string;
  /** The tour's or the tip's own ways out. */
  keys?: ReactNode;
}) {
  const { t, language, locale } = useTranslation();
  const called = useCalled();
  const copy = t.tutorial.coach.steps.words;
  const { learningLanguage: learning, supportLanguage: support } = useDisplayLanguages();
  const library = useOptionalVocabulary()?.items;
  const { egg, companions } = useFamily();
  const cameHome = useCameHome();
  const eggRef = useRef<HTMLSpanElement>(null);

  /* Shown by the tour: Home's tip about the same egg has nothing to add (it
     would come up the moment the tour is skipped). */
  const touring = label !== undefined;
  useEffect(() => { if (touring) void import("./PageTip").then(({ markTipSeen }) => markTipSeen("egg")); }, [touring]);

  // ------------------------------------------------------------ the egg

  const first = egg?.needed === FIRST_EGG ? egg : null;
  /* Setting up the account gives the egg, and Yumi's clothes may have been
     asked for before that: asked again here, unless it is known already. */
  const [asked, setAsked] = useState(() => !!first || familyIsPreview());
  useEffect(() => {
    if (asked) return;
    let gone = false;
    void askFamily().catch(() => undefined).then(() => { if (!gone) setAsked(true); });
    return () => { gone = true; };
  }, [asked]);
  /** Opened since: its reveal is over the page, or has just gone. */
  const [had, setHad] = useState(false);
  if (first && !had) setHad(true);
  const opened = had && !first;
  const plain = !first && !had && (asked || Object.keys(companions).some(isHatchling));

  // ------------------------------------------------------------ the count

  const [kept, setKept] = useState(0);
  const [before, setBefore] = useState<number | null>(null);
  if (first && before === null) setBefore(Math.max(0, first.words - kept));
  const needed = first?.needed ?? FIRST_EGG;
  const words = Math.min(needed, Math.max(first?.words ?? 0, (before ?? 0) + kept));
  const full = words >= needed;
  const ready = !!readyEgg(first);

  /* This side has counted enough: the account says whether it has. */
  useEffect(() => {
    if (!full || !first || ready) return;
    let gone = false, timer = 0, asks = 0;
    const ask = async () => {
      await askFamily().catch(() => undefined);
      const now = getFamily().egg;
      if (gone || readyEgg(now)) return;
      asks += 1;
      if (asks < ASKS) { timer = window.setTimeout(ask, ASK_AGAIN_MS); return; }
      // A word it does not count (kept once before, and deleted since): another is asked for.
      setKept(0);
      setBefore(now?.words ?? 0);
    };
    void ask();
    return () => { gone = true; window.clearTimeout(timer); };
  }, [full, first, ready]);

  /* It stands beside Yumi now, and knocks. */
  useEffect(() => { if (ready) pointAtEgg(); }, [ready]);
  /* No egg to wait for: three words are the step. */
  useEffect(() => { if (plain && full) announceHomeMoment("words-kept"); }, [plain, full]);

  // ------------------------------------------------------------ the cards

  const [dealt, setDealt] = useState<readonly BroughtWord[]>(() => starterCards(learning, support).filter(word => !has(library, word)).slice(0, STARTERS));
  const [marks, setMarks] = useState<Readonly<Record<string, Mark>>>({});
  const [level, setLevel] = useState<GrowthStage | null>(null);
  const [looking, setLooking] = useState(false);
  const latest = useRef({ library, dealt, marks, level });
  useEffect(() => { latest.current = { library, dealt, marks, level }; });

  /** The dictionary's own: for all six, or for the places of those the library has. */
  const deal = useCallback(async (stage: GrowthStage, all = false) => {
    setLooking(true);
    const more = await fetchBrought({ learning, support, stage, count: 12 });
    setLooking(false);
    const now = latest.current;
    const known = new Set([...now.dealt.map(word => word.term), ...Object.keys(now.marks)]);
    const fresh = more.filter(word => !known.has(word.term) && !has(now.library, word));
    // No signal: the ones on the table stay.
    if (fresh.length === 0) return false;
    const stay = all ? [] : now.dealt.map(word => (now.marks[word.term] || !has(now.library, word) ? word : fresh.shift() ?? word));
    setDealt([...stay, ...fresh].slice(0, STARTERS));
    return true;
  }, [learning, support]);

  /* Fewer than six are new to this library: at first, or once it has come
     (Home's tip can be up before it, and a word already kept fills no egg).
     One tapped here stays as it is. */
  const missing = useMemo(
    () => STARTERS - dealt.filter(word => marks[word.term] || !has(library, word)).length,
    [dealt, library, marks],
  );
  useEffect(() => {
    if (missing > 0) queueMicrotask(() => { void deal(latest.current.level ?? 0); });
  }, [missing, deal]);

  const harder = async () => {
    const stage = (level === null ? 0 : Math.min(4, level + 1)) as GrowthStage;
    if (await deal(stage, true)) setLevel(stage);
  };

  const mark = (word: BroughtWord, as: Mark) => setMarks(now => ({ ...now, [word.term]: as }));
  const keep = async (word: BroughtWord, from: DOMRect) => {
    if (marks[word.term] === "saving" || marks[word.term] === "kept") return;
    mark(word, "saving");
    try {
      const [isNew] = await Promise.all([
        familyIsPreview() ? true : keepBrought(word, latest.current.library),
        sendInto(word.term, from, eggRef.current),
      ]);
      mark(word, "kept");
      if (!isNew) return;
      if (familyIsPreview()) keptInPreview();
      setKept(count => count + 1);
      announceWordSaved({ term: word.term, duplicate: false });
      knockOn(eggRef.current);
      interfaceSounds.knock(0.4);
    } catch {
      mark(word, "failed");
    }
  };

  // ------------------------------------------------------------ what it says

  const left = needed - words;
  const met = HATCHLING_ITEMS.find(item => item.id === cameHome);
  const begun = kept > 0;
  useEffect(() => { if (met && first) saidWhoCameHome(); }, [met, first]);
  const count = { count: Math.max(1, left).toLocaleString(locale) };
  const line = Object.values(marks).includes("failed")
    ? copy.failed
    : ready || opened
      ? copy.ready
      : full
        ? t.tutorial.coach.done
        : plain
          ? fill(copy.plain, count)
          : begun || left === 1
            ? plural(left, locale, copy.leftOne, copy.leftOther, count)
            : met && first
              ? sentence(plural(left, locale, copy.metOne, copy.metOther, { ...count, name: called(met, language) }))
              : fill(copy.body, count);

  const harderKey = full || opened ? null : (
    <button type="button" className={`${styles.harder} hit-44`} aria-busy={looking || undefined} disabled={looking} onClick={() => void harder()}>
      {copy.harder}
    </button>
  );
  return (
    <>
      {label ? <div className={styles.head}><p className={coach.label}>{label}</p>{harderKey}</div> : null}
      <div className={styles.say}>
        {plain ? null : (
          <span className={styles.egg} aria-hidden="true">
            <CrackedEgg ref={eggRef} egg={{ ...(first ?? { id: "", needed }), words: opened ? needed : words }} landed={begun || ready} full={full || opened} />
          </span>
        )}
        <p className={coach.body}>{line}</p>
      </div>
      {full || opened ? null : (
        <div className={styles.words} data-looking={looking || undefined}>
          {dealt.map(word => {
            const state = marks[word.term];
            const done = state === "kept";
            return (
              <button
                key={word.term}
                type="button"
                className={styles.word}
                data-coach-word=""
                data-state={state}
                aria-disabled={done || state === "saving" || undefined}
                aria-label={`${fill(done ? copy.kept : copy.keep, { word: word.term })} ${word.translation}`}
                onClick={event => void keep(word, event.currentTarget.getBoundingClientRect())}
              >
                <span className={styles.term} lang={word.termLanguage}>{word.term}</span>
                <span className={styles.meaning} lang={word.translationLanguage}>{word.translation}</span>
                {done ? <Check className={styles.tick} size={16} strokeWidth={2.4} aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      )}
      {keys || (!label && harderKey) ? <div className={`${coach.keys} ${styles.keys}`}>{keys}{label ? null : harderKey}</div> : null}
    </>
  );
}
