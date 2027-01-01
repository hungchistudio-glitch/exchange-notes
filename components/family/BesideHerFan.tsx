"use client";

import { Mail, Moon, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import OverlayPortal from "@/components/foundation/overlays/OverlayPortal";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import useReducedMotion from "@/hooks/useReducedMotion";
import { fill } from "@/lib/i18n/format";
import { BESIDE_HER, bringBeside, sendHome } from "@/lib/shop/besideHer";
import { formOf, useFamily } from "@/lib/shop/family";
import { formName } from "@/lib/shop/formNames";
import { useCare, useOwnName } from "@/lib/shop/petCare";
import { outToday } from "@/lib/shop/postcardPost";
import { growthOf } from "@/lib/shop/growth";
import { growing, lookedAtHome, NEW_FOR_MS, useLookedAtHome, type Growing } from "@/lib/shop/pawNews";
import { sendWalking } from "@/lib/shop/walks";

import { FAN, fanLayout } from "./fanLayout";
import PawMark from "./PawMark";
import PiecePicture from "./PiecePicture";
import styles from "./Family.module.css";

/* =========================================================
   The paw key's fan (Chi, 2026-12-20: 角落扇形展開 · 換的時候看牠走過來／
   回家 · 顯示離下次進化還差幾個字)

   Out of the key's corner, two arcs (fanLayout.ts): the outer one, reaching
   toward Yumi, her three seats, lit; the inner one home, where the others
   rest, dimmed under a moon. Yumi stays in sight above it, so a tap is seen
   on her at once: the one brought over walks in from the corner, and the
   one sent home walks back to it (lib/shop/walks.ts, lib/yumi3d/crowd.ts).
   With every seat taken the one beside her longest goes home; the one
   waiting to evolve stays until it has. Under each, how far it is from its
   next form; beside the key, what the fan is about, or the one under the
   finger, and what has just happened.

   Closed by the paw (its own, over the key), by a tap anywhere else, or by
   Escape. Focus stays inside while it is open and goes back to the key.
   ========================================================= */

/** Where the key is, its centre in the viewport, and the room above it and to its right. */
export type FanOrigin = { x: number; y: number; up: number; right: number };

const CLOSE_MS = 190;

type Pet = { id: string; at: "seat" | "home"; x: number; y: number; order: number };

export default function BesideHerFan({ beside, resting, ripe, ready, origin, onClose, onEgg }: {
  beside: readonly string[];
  resting: readonly string[];
  /** Beside her and waiting to evolve: it cannot be sent home. */
  ripe: readonly string[];
  /** Every one worn that is ready to evolve. */
  ready: readonly string[];
  origin: FanOrigin;
  onClose: () => void;
  /** An egg can be opened: the line by the key says so and leads to it (it closes the fan first). */
  onEgg?: () => void;
}) {
  const { t, language, locale } = useTranslation();
  const copy = t.family;
  const family = useFamily();
  const ownName = useOwnName();
  // So that a card's arrival is known here too.
  useCare();
  const { learningLanguage } = useDisplayLanguages();
  const looked = useLookedAtHome();
  const reduced = useReducedMotion();
  const [closing, setClosing] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [about, setAbout] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  // What was new when it opened stays marked while it is open.
  const [lookedBefore] = useState(looked);
  const [openedAt] = useState(() => Date.now());

  const close = useCallback(() => {
    if (closing) return;
    if (reduced) { onClose(); return; }
    setClosing(true);
    window.setTimeout(onClose, CLOSE_MS);
  }, [closing, reduced, onClose]);

  // Opened: what is at home has been seen, and the first one has the focus.
  useEffect(() => {
    lookedAtHome();
    root.current?.querySelector<HTMLButtonElement>("button[data-pet]")?.focus({ preventScroll: true });
  }, []);

  // Escape closes; Tab goes round inside.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close(); return; }
      if (event.key !== "Tab" || !root.current) return;
      const keys = [...root.current.querySelectorAll<HTMLButtonElement>("button")];
      if (!keys.length) return;
      const at = keys.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.shiftKey ? (at <= 0 ? keys.length - 1 : at - 1) : (at < 0 || at === keys.length - 1 ? 0 : at + 1);
      event.preventDefault();
      keys[next].focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);

  // What has just happened is said for a moment, then the line goes back.
  useEffect(() => {
    if (!said) return;
    const timer = window.setTimeout(() => setSaid(null), 2200);
    return () => window.clearTimeout(timer);
  }, [said]);

  const layout = fanLayout(resting.length, BESIDE_HER, { up: origin.up, right: origin.right });
  const pets: Pet[] = [
    ...beside.map((id, i) => ({ id, at: "seat" as const, ...layout.seats[i], order: i })),
    ...resting.map((id, i) => ({ id, at: "home" as const, ...layout.home[i], order: BESIDE_HER + i })),
  ];

  const name = (id: string) => ownName(id) ?? formName(id, formOf(id), language);
  // Out today, and back with a postcard tomorrow (Chi, 2026-12-31: 出門帶明信片).
  const out = outToday({ resting, since: id => family.companions[id]?.since, learning: learningLanguage }, openedAt);
  const growingOf = (id: string): Growing => growing(formOf(id), family.companions[id] ? growthOf(family.companions[id]) : 0);
  const chip = (state: Growing) => (state.kind === "words" ? fill(copy.besideWords, { count: state.count.toLocaleString(locale) })
    : state.kind === "ripe" ? copy.besideRipe : copy.stages[4]);
  const growingLine = (state: Growing) => (state.kind === "words"
    ? fill(state.count === 1 ? copy.growOne : copy.growOther, { count: state.count.toLocaleString(locale) })
    : state.kind === "ripe" ? copy.besideRipe : copy.grown);
  // Said in full to a screen reader; beside the key, as short as the chip under it.
  const aboutOf = (id: string, short = false) => fill(copy.besideAbout, {
    name: name(id),
    stage: copy.stages[formOf(id)],
    growing: short ? chip(growingOf(id)) : growingLine(growingOf(id)),
  });
  const isNew = (id: string) => {
    const came = family.companions[id]?.since;
    return resting.includes(id) && came !== undefined && came > lookedBefore && openedAt - came < NEW_FOR_MS;
  };

  const tap = (id: string) => {
    const here = beside.includes(id);
    if (here && ripe.includes(id)) return;
    if (here) {
      sendHome(id, beside, resting);
      sendWalking(id, "out");
      setSaid(fill(copy.besideWent, { name: name(id) }));
    } else {
      for (const going of bringBeside(id, beside, ripe)) sendWalking(going, "out");
      sendWalking(id, "in");
      setSaid(fill(copy.besideCame, { name: name(id) }));
    }
    setAbout(null);
  };

  const line = said ?? (about ? aboutOf(about, true) : `${copy.besideTitle} · ${fill(copy.count, { count: beside.length.toLocaleString(locale), total: BESIDE_HER.toLocaleString(locale) })}`);
  const frame = {
    "--ox": `${origin.x}px`,
    "--oy": `${origin.y}px`,
    "--reach": `${layout.outer + FAN.seat}px`,
  } as CSSProperties;
  const place = (x: number, y: number, order: number, size: number) => ({ "--x": `${x}px`, "--y": `${-y}px`, "--i": order, "--size": `${size}px` }) as CSSProperties;

  return (
    <OverlayPortal>
      <div ref={root} className={styles.fan} style={frame} data-closing={closing || undefined} role="dialog" aria-modal="true" aria-label={copy.besideTitle}>
        <div className={styles.fanScrim} onPointerDown={close} aria-hidden="true" />
        {/* The empty seats beside her. */}
        {layout.seats.slice(beside.length).map((seat, i) => (
          <span key={`seat-${beside.length + i}`} className={styles.fanSeat} style={place(seat.x, seat.y, beside.length + i, FAN.seat)} aria-hidden="true" />
        ))}
        {pets.map(pet => {
          const waiting = ripe.includes(pet.id) && pet.at === "seat";
          const state = growingOf(pet.id);
          const status = waiting ? copy.besideRipe : pet.at === "seat" ? copy.besideHere : pet.id === out ? t.petCare.cardOut : copy.besideHome;
          return (
            <button
              key={pet.id}
              type="button"
              data-pet=""
              data-at={pet.at}
              data-ripe={ready.includes(pet.id) || undefined}
              className={styles.fanPet}
              style={place(pet.x, pet.y, pet.order, pet.at === "seat" ? FAN.seat : FAN.home)}
              aria-pressed={pet.at === "seat"}
              aria-disabled={waiting || undefined}
              aria-label={`${aboutOf(pet.id)} · ${status}`}
              onClick={() => tap(pet.id)}
              onPointerEnter={event => { if (event.pointerType === "mouse") setAbout(pet.id); }}
              onPointerLeave={() => setAbout(null)}
              onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setAbout(pet.id); }}
              onBlur={() => setAbout(null)}
            >
              <PiecePicture id={pet.id} className={styles.fanPicture} />
              {pet.at === "home" && !isNew(pet.id) && (pet.id === out ? <Mail className={styles.fanMoon} size={11} strokeWidth={2.2} aria-hidden="true" /> : <Moon className={styles.fanMoon} size={11} strokeWidth={2.2} aria-hidden="true" />)}
              {isNew(pet.id) && <span className={styles.fanNew} aria-hidden="true" />}
              {/* Ready to evolve: a spark, the words for it in the line by the key. */}
              <span className={styles.fanChip} data-kind={state.kind} aria-hidden="true">
                {state.kind === "ripe" ? <Sparkles size={11} strokeWidth={2.2} /> : chip(state)}
              </span>
            </button>
          );
        })}
        {/* An egg to open: the line by the key leads to it. Always there, so the
            keys reach it, and under the fan's own words while they are said. */}
        {onEgg && (
          <button
            type="button"
            className={`${styles.fanSays} ${styles.fanEgg}`}
            data-under={said || about ? "" : undefined}
            aria-label={`${copy.eggOnPaw} · ${copy.eggGoOpen}`}
            onClick={() => { close(); onEgg(); }}
          >
            <span className={styles.pawEgg} data-in-line="" aria-hidden="true" />
            <span>{copy.eggOnPaw}<span aria-hidden="true"> · </span><strong>{copy.eggGoOpen}</strong></span>
          </button>
        )}
        {(!onEgg || said || about) && <p className={styles.fanSays} aria-hidden="true">{line}</p>}
        <p className={styles.fanLive} aria-live="polite">{said}</p>
        <button type="button" className={`${styles.petKey} ${styles.fanPaw}`} aria-label={copy.besideClose} aria-expanded="true" onClick={close}>
          <PawMark beside={beside.length} />
        </button>
      </div>
    </OverlayPortal>
  );
}
