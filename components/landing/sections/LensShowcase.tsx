"use client";

import { useEffect, useRef, useState } from "react";

import { ListenButton, Said, useSpeaker } from "@/components/landing/listen";
import type { TranslationDictionary } from "@/lib/i18n/types";

import styles from "./LandingSections.module.css";
import { scrambleAt, useDecode, useNoiseClock } from "./sectionLife";

type LensCopy = TranslationDictionary["landing"]["lens"];
type LensFeature = "menu" | "target";

/*
 * What the camera does, shown rather than listed.
 *
 * Two features that are both "point it at something", and are otherwise
 * nothing alike: one reads a whole printed document and keeps its shape, the
 * other reads exactly one rectangle out of a crowded frame. They share a
 * panel because a reader deciding whether this app is for them is asking one
 * question — can it read the thing in front of me — and gets both answers.
 *
 * Each preview does the one thing its feature is for: a dish on the menu
 * can be tapped and heard, which is how you order it; and of the three
 * frames in the viewfinder the reader chooses the one it reads, because
 * choosing is the feature.
 *
 * The previews are drawn here rather than borrowed from the real screens.
 * MenuOverlayView and TargetOverlay want a scanned document and a live camera
 * between them, and neither belongs in the bundle of a page that has to paint
 * before anyone has signed in.
 */
export default function LensShowcase({ copy }: { copy: LensCopy }) {
  const [feature, setFeature] = useState<LensFeature>("menu");

  const features: ReadonlyArray<{
    key: LensFeature;
    label: string;
    blurb: string;
    cosmic?: boolean;
  }> = [
    { key: "menu", label: copy.menu.label, blurb: copy.menu.blurb, cosmic: true },
    { key: "target", label: copy.target.label, blurb: copy.target.blurb },
  ];

  const details =
    feature === "menu"
      ? [copy.menu.detailOne, copy.menu.detailTwo, copy.menu.detailThree]
      : [copy.target.detailOne, copy.target.detailTwo, copy.target.detailThree];

  return (
    <div className={styles.lens}>
      <div className={styles.lensStage} aria-label={copy.previewAriaLabel} role="group" data-life-card="" data-lens-stage="">
        {feature === "menu" ? <MenuScan copy={copy} /> : <TargetFocus copy={copy.target} />}
      </div>

      <div className={styles.lensPanel}>
        <div className={styles.lensButtons} role="group" aria-label={copy.pickerAriaLabel}>
          {features.map(item => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFeature(item.key)}
              aria-pressed={feature === item.key}
              className={styles.lensButton}
            >
              <span className={styles.lensButtonLabel}>
                {item.label}
                {item.cosmic ? <span className={styles.lensCosmicTag}>{copy.cosmicBadge}</span> : null}
              </span>
              <small>{item.blurb}</small>
            </button>
          ))}
        </div>

        <ul className={styles.lensDetails}>
          {details.map(detail => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/*
 * A menu, read and kept in place.
 *
 * Shows the printed line above the translation rather than instead of it —
 * that ordering is the feature. The price is repeated exactly as a menu
 * would print it, because "point at this on the real menu" only works if
 * the app did not tidy it into a number.
 */
function MenuScan({ copy }: { copy: LensCopy }) {
  const menu = copy.menu;
  const dishes = [
    { source: menu.demoSource, name: menu.demoName, reading: menu.demoIpa, price: menu.demoPrice },
    { source: menu.demoSecondSource, name: menu.demoSecondName, reading: menu.demoSecondIpa, price: menu.demoSecondPrice },
  ];
  const [chosen, setChosen] = useState(0);
  const speaker = useSpeaker();
  const rootRef = useRef<HTMLDivElement>(null);
  /* The first time it is seen, the camera reads it (Chi, 2026-12-01: 取景鎖定
     ＋掃描解碼): the viewfinder's corners lock onto the menu, a scan line
     runs down it, and each dish lights and its name decodes as the line
     reaches it; the prices stay exactly as printed. "done" until the page
     is live, so the server's menu is the whole menu. */
  const [scan, setScan] = useState<"waiting" | "scanning" | "done">("done");
  const [read, setRead] = useState(dishes.length);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (root.getBoundingClientRect().top < window.innerHeight * 0.6) return;
    const timers: number[] = [];
    const wait = window.setTimeout(() => {
      setScan("waiting");
      setRead(0);
    }, 0);
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      setScan("scanning");
      const box = root.getBoundingClientRect();
      Array.from(root.querySelectorAll<HTMLElement>("[data-menu-row]")).forEach((row, i) => {
        const at = (row.getBoundingClientRect().top + row.offsetHeight * 0.5 - box.top) / box.height;
        timers.push(window.setTimeout(() => setRead((n) => Math.max(n, i + 1)), 420 + at * 1_400));
      });
      timers.push(window.setTimeout(() => setScan("done"), 420 + 1_400 + 500));
    }, { threshold: 0.55 });
    watch.observe(root);
    return () => {
      window.clearTimeout(wait);
      watch.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return (
    <div ref={rootRef} className={styles.menuScan} data-scan={scan}>
      <span className={styles.scanFrame} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className={styles.scanLine} aria-hidden="true" />
      <ul className={styles.menuList}>
        {dishes.map((dish, index) => (
          <li key={dish.source} className={styles.menuRow} data-chosen={chosen === index || undefined} data-menu-row="" data-read={index < read || undefined}>
            <button
              type="button"
              className={styles.menuPick}
              aria-pressed={chosen === index}
              onClick={() => setChosen(index)}
              data-ghost-target={index === 1 ? "" : undefined}
            >
              <span className={styles.menuSource} lang="zh-Hant">{chosen === index ? <Said text={dish.source} speech="zh-TW" /> : dish.source}</span>
              <DishName name={dish.name} read={index < read} />
              <span className={styles.menuIpa} lang="zh-Latn-pinyin">{dish.reading}</span>
            </button>
            <span className={styles.menuPrice}>{dish.price}</span>
            {chosen === index ? (
              <ListenButton
                id={`dish-${index}`}
                text={dish.source}
                speech="zh-TW"
                speaker={speaker}
                play={copy.listen}
                playing={copy.playing}
                label={`${copy.listen}: ${dish.source}`}
                className={styles.iconButton}
                iconOnly
              />
            ) : null}
          </li>
        ))}
      </ul>
      <p className={styles.menuFoot}>
        <span>{menu.demoConfidence}</span>
        <span>{menu.hint}</span>
      </p>
    </div>
  );
}

/**
 * A dish's name: running noise until the scan line reaches its row, then
 * decoding into place from the left as the line passes (Chi, 2026-12-13).
 */
function DishName({ name, read }: { name: string; read: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const p = useDecode(read, 480);
  const progress = read ? p : 0;
  const now = useNoiseClock(progress < 1, ref);
  if (progress >= 1) return <span ref={ref} className={styles.menuName}>{name}</span>;
  return (
    <span ref={ref} className={styles.menuName}>
      <span className="sr-only">{name}</span>
      <span aria-hidden="true">{scrambleAt(name, progress, now)}</span>
    </span>
  );
}

/*
 * A viewfinder with more than one thing in it.
 *
 * The candidates are thin and unfilled and the chosen one is marked at its
 * corners, which is how the real overlay draws them — selection is never
 * carried by colour alone there, and a preview that invented a different
 * rule would be teaching the wrong thing.
 *
 * What is in the frames is the landing's school of fish (Chi, 2026-12-13:
 * 魚群拼出寫實物品 · 茶杯 → 筆記本 → 盆栽): the stage becomes a window onto
 * the sea behind the page, a frame asks the school for its thing
 * (`landing-lens-form`), the school leaps into it as a dolphin and bursts
 * into a teacup, a notebook or a plant (school/lensObjects.ts), and once it
 * says it is made (`landing-lens-formed`) a line scans the frame while the
 * name, running noise till then, is held letter by letter from the left,
 * and the corners lock on as it is whole. Left alone, it moves on to the
 * next frame; a tap sends it to that one. Where the school is not swimming
 * (reduced motion, no WebGL 2) each frame holds its thing as a still, and
 * reduced motion moves nothing.
 */
type TargetPhase = "forming" | "scanning" | "locked";
const SCAN_MS = 1100;
const HOLD_MS = 3400;
/** If the school has not said it is made by then, the scan starts anyway. */
const FORM_AT_MOST_MS = 4200;

function TargetFocus({ copy }: { copy: LensCopy["target"] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const askRef = useRef<((slot: number) => void) | null>(null);
  const [active, setActive] = useState(0);
  const [phase, setPhase] = useState<TargetPhase>("locked");
  const [mode, setMode] = useState<"school" | "still" | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const page = root.closest("[data-landing-page]");
    const stage = root.closest<HTMLElement>("[data-lens-stage]");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const school = !reduced && !!page?.hasAttribute("data-lens-school");
    const timers = new Set<number>();
    const later = (ms: number, act: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        act();
      }, ms);
      timers.add(id);
    };
    const clear = () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
    let slot = 0;
    let visible = true;
    let owed = false;
    const formed = () => {
      setPhase("scanning");
      later(SCAN_MS, () => {
        setPhase("locked");
        later(HOLD_MS, next);
      });
    };
    const ask = (to: number) => {
      clear();
      slot = to;
      setActive(to);
      setPhase("forming");
      if (school) {
        window.dispatchEvent(new CustomEvent("landing-lens-form", { detail: { slot: to, kind: to } }));
        later(FORM_AT_MOST_MS, formed);
      } else {
        later(300, formed);
      }
    };
    // Left alone, on to the next; not while it is off the screen.
    const next = () => {
      if (!visible) {
        owed = true;
        return;
      }
      ask((slot + 1) % 3);
    };
    const onFormed = (event: Event) => {
      if ((event as CustomEvent<{ slot: number }>).detail?.slot !== slot) return;
      clear();
      formed();
    };
    askRef.current = reduced
      ? (to) => {
          slot = to;
          setActive(to);
        }
      : ask;
    window.addEventListener("landing-lens-formed", onFormed);
    const watch = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          if (visible && owed) {
            owed = false;
            ask((slot + 1) % 3);
          }
        }, { threshold: 0.35 })
      : null;
    watch?.observe(root);
    // A window onto the sea while the school makes the picture.
    if (school) stage?.setAttribute("data-window", "");
    later(0, () => {
      setMode(school ? "school" : "still");
      if (!reduced) ask(0);
    });
    return () => {
      clear();
      watch?.disconnect();
      window.removeEventListener("landing-lens-formed", onFormed);
      stage?.removeAttribute("data-window");
      if (school) window.dispatchEvent(new CustomEvent("landing-lens-off"));
      askRef.current = null;
    };
  }, []);

  // Without the school, each frame holds its thing as a still.
  useEffect(() => {
    if (mode !== "still") return;
    const root = rootRef.current;
    if (!root) return;
    let gone = false;
    void import("@/components/landing/school/lensObjects").then(({ drawLensStill }) => {
      if (gone) return;
      root.querySelectorAll<HTMLCanvasElement>("canvas[data-still]").forEach((canvas) => {
        const box = canvas.getBoundingClientRect();
        drawLensStill(canvas, Number(canvas.dataset.still), box.width, box.height, Math.min(2, window.devicePixelRatio || 1));
      });
    });
    return () => {
      gone = true;
    };
  }, [mode]);

  const name = copy.demoOptions[active];
  return (
    <div ref={rootRef} className={styles.viewfinder} data-lens-viewfinder="" data-phase={phase} data-mode={mode ?? undefined}>
      {copy.demoOptions.map((option, index) => (
        <button
          key={index}
          type="button"
          className={styles.targetBox}
          data-slot={index}
          data-active={active === index || undefined}
          aria-pressed={active === index}
          aria-label={`${copy.demoCandidate}: ${option}`}
          onClick={() => askRef.current?.(index)}
        >
          {mode === "still" ? <canvas className={styles.targetStill} data-still={index} aria-hidden="true" /> : null}
          {active === index && phase === "scanning" ? <span className={styles.targetScan} aria-hidden="true" /> : null}
          {active === index && phase === "locked" ? (
            <>
              <i aria-hidden="true" />
              <i aria-hidden="true" />
              <i aria-hidden="true" />
              <i aria-hidden="true" />
              <span className={styles.targetTag} aria-hidden="true">{copy.demoSelected}</span>
            </>
          ) : null}
        </button>
      ))}
      <p className={styles.targetResult} aria-live="polite">
        <TargetName key={active} name={name} read={phase !== "forming"} />
      </p>
      <p className={styles.targetHint}>{copy.hint}</p>
    </div>
  );
}

/**
 * The framed thing's name: running noise while the school makes it (Chi,
 * 2026-12-13: 不斷跑亂碼), then held letter by letter from the left as the
 * line scans the frame, whole as the corners lock on.
 */
function TargetName({ name, read }: { name: string; read: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const p = useDecode(read, SCAN_MS);
  const progress = read ? p : 0;
  const now = useNoiseClock(progress < 1, ref);
  if (progress >= 1) return <span ref={ref}>{name}</span>;
  return (
    <span ref={ref}>
      <span className="sr-only">{name}</span>
      <span aria-hidden="true">{scrambleAt(name, progress, now)}</span>
    </span>
  );
}
