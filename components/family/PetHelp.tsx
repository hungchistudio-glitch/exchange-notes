"use client";

import { ChevronLeft } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";

import LanguageOriginBadge from "@/components/language/LanguageOriginBadge";
import { SpeakKey, SpokenText } from "@/components/speech/Spoken";
import { useOptionalVocabulary } from "@/contexts/VocabularyContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import useDisplayLanguages from "@/hooks/useDisplayLanguages";
import { fill } from "@/lib/i18n/format";
import { getLanguage } from "@/lib/languages";
import { asBrought } from "@/lib/shop/careWords";
import { inLibrary, previewWords } from "@/lib/shop/companionWords";
import { seedOf, SITUATION, wordOfHelp, type Mess, type SituationKind } from "@/lib/shop/petSituations";
import { petSpoken, sayAsPet, type OnSyllable } from "@/lib/shop/petSpeech";
import { interfaceSounds, wakeForPetVoice } from "@/lib/sound/interfaceSounds";
import { keepBrought } from "@/lib/vocabulary/keepBrought";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

import styles from "./PetCare.module.css";

/* =========================================================
   今天的小狀況, lent a hand (Chi, 2026-12-31): the day's small thing, done with
   a finger in a few seconds (lib/shop/petSituations.ts says which). A towel,
   a comb or a sponge goes to and fro on it until it is done, and what was on
   it goes as it is rubbed; a blanket, a glass or a ball is carried to it. It
   leans into the hand meanwhile (souls/soul.ts, stroke), is pleased, and
   says the name of what was used in the language being learned, which can be
   kept like any word it brings.

   The thing and what is on the pet are pictures made for this
   (scripts/pet-care/tools.py), laid over it from where its head is on the
   screen each frame (scene.ts, mouthOf), so they go with it as it moves and
   are the same where there is no 3D. A key does it all for a hand that
   cannot drag. Written to the page as it happens: a render only when it
   begins and when it is done.
   ========================================================= */

/** How far a hand goes before it is done, px. */
const RUBBED = 950;
/** Brought to it is anywhere on it, its head or its body, in its head's radius: over its back is where a blanket goes. */
const onIt = (u: number, v: number) => Math.abs(u) < 1.15 && v > -1 && v < 2.2;
/** What is brought stays so long with it, ms. */
const WITH_IT = 1500;

type Bit = { u: number; v: number; size: number; turn: number };
const MESS: Readonly<Record<Mess, { picture: string; many: number; from: number; to: number }>> = {
  drops: { picture: "drop", many: 26, from: 0.15, to: 0.36 }, mud: { picture: "mud", many: 7, from: 0.34, to: 0.6 }, knots: { picture: "knot", many: 5, from: 0.4, to: 0.62 },
};
/** Where each bit of it is, on its head and down its front; the same for the same pet and day's thing. */
function scattered(mess: Mess, pet: string): Bit[] {
  const { many, from, to } = MESS[mess];
  let seed = seedOf(`${mess}:${pet}`);
  const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  return Array.from({ length: many }, (_, i) => {
    const v = -0.62 + (2.1 * (i + 0.5)) / many, wide = v < 0.7 ? 0.82 * Math.sqrt(Math.max(0.1, 1 - (v * 0.9) ** 2)) : 0.55;
    return { u: (next() * 2 - 1) * wide, v, size: from + (to - from) * next() ** 1.4, turn: next() * 360 };
  });
}

export default function PetHelp({ pet, kind, scene, layer, onHelped, onSyllable, onGlad, onKept, onBack }: {
  pet: string;
  kind: SituationKind;
  scene: () => YumiSceneHandle | null;
  /** Over the whole of the close-up, under its card. */
  layer: HTMLElement | null;
  /** It is done: counted, once. */
  onHelped: () => void;
  onSyllable: OnSyllable;
  onGlad: () => void;
  onKept: () => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const copy = t.petCare, lines = copy.situations[kind];
  const thing = SITUATION[kind];
  const vocabulary = useOptionalVocabulary();
  const { learningLanguage, supportLanguage } = useDisplayLanguages();
  const library = previewWords() ?? vocabulary?.items ?? [];
  const [done, setDone] = useState(false);
  // Chosen as it opens, and the same word whatever is kept meanwhile.
  const [word] = useState(() => wordOfHelp(kind, one => inLibrary(library, one[learningLanguage], learningLanguage)));
  const [saved, setSaved] = useState<"no" | "saving" | "yes" | "failed">("no");
  const bits = useMemo(() => (thing.mess ? scattered(thing.mess, pet) : []), [thing, pet]);

  const toolRef = useRef<HTMLImageElement>(null);
  const messRef = useRef<HTMLDivElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const carry = useRef<(x: number, y: number) => void>(() => {});
  const at = useRef({ x: 0, y: 0, held: -1, rubbed: 0, sinceSound: 0, with: 0, auto: 0, last: 0, finished: false });
  const latest = useRef({ scene, onHelped, onGlad });
  useEffect(() => { latest.current = { scene, onHelped, onGlad }; });
  useEffect(() => { backRef.current?.focus({ preventScroll: true }); }, []);

  const speech = getLanguage(learningLanguage).speechTag;
  const say = useRef(() => {});
  useEffect(() => { say.current = () => { sayAsPet(pet, word[learningLanguage], speech, { call: false, onSyllable }); }; });

  /* One loop for all of it: the thing in the hand, what is still on the pet,
     and how far along it is. */
  useEffect(() => {
    if (!layer) return;
    const now = at.current, rub = thing.how === "rub";
    const timers: number[] = [];
    let frame = 0, shownFar = -1;
    const finish = () => {
      if (now.finished) return;
      now.finished = true;
      const handle = latest.current.scene();
      handle?.strokePiece?.(pet, 0);
      interfaceSounds.reward();
      latest.current.onHelped();
      handle?.performPiece?.(pet, kind === "wet" || kind === "muddy" ? "dry" : kind === "sleepy" ? "doze" : kind === "bored" ? "flip" : "hop");
      latest.current.onGlad();
      setDone(true);
      timers.push(window.setTimeout(() => say.current(), kind === "sleepy" ? 2600 : 1500));
    };
    const step = (time: number) => {
      frame = requestAnimationFrame(step);
      const handle = latest.current.scene(), head = handle?.mouthOf?.(pet), tool = toolRef.current;
      if (!head || !tool) return;
      const { hx, hy, r } = head, dt = Math.min(0.05, (time - (now.last || time)) / 1000);
      now.last = time;
      const mess = messRef.current;
      if (mess) { mess.style.transform = `translate3d(${hx}px, ${hy}px, 0)`; mess.style.fontSize = `${r}px`; }
      const size = Math.max(108, Math.min(190, r * 1.7));
      // Waiting to be taken, at its side, over the card; or doing it by itself.
      if (now.held < 0 && !now.auto && !now.with) {
        const side = Math.min(window.innerWidth - size * 0.52, hx + r * 2.05);
        now.x += (side - now.x) * (now.x ? Math.min(1, dt * 7) : 1);
        now.y += (hy + r * 1.05 + Math.sin(time / 520) * 5 - now.y) * (now.y ? Math.min(1, dt * 7) : 1);
      }
      if (now.auto && !now.finished && !now.with) {
        const gone = (time - now.auto) / 1000;
        const toX = rub ? hx + Math.sin(gone * 6.5) * r * 0.75 : hx, toY = rub ? hy + r * (0.1 + 0.55 * Math.sin(gone * 1.9)) : hy + r * 0.5;
        reach(toX, toY, Math.min(1, dt * 9));
      }
      function reach(x: number, y: number, by: number) {
        const wasX = now.x, wasY = now.y;
        now.x += (x - now.x) * by;
        now.y += (y - now.y) * by;
        went(Math.hypot(now.x - wasX, now.y - wasY), hx, hy, r);
      }
      if (now.with) {
        // With it: at its mouth, over its back, at its feet.
        const k = Math.min(1, (time - now.with) / WITH_IT), low = kind === "hiccups" ? 0.34 : kind === "sleepy" ? 1.15 : 0.95;
        now.x += (hx + (kind === "hiccups" || kind === "dark" ? r * 0.72 : 0) - now.x) * Math.min(1, dt * 9);
        now.y += (hy + low * r - now.y) * Math.min(1, dt * 9);
        if (k >= 1) finish();
        tool.style.opacity = now.finished ? "0" : "1";
      } else tool.style.opacity = now.finished ? "0" : "1";
      const lean = now.with && kind === "hiccups" ? -38 : now.held >= 0 || now.auto ? Math.sin(time / 90) * (rub ? 4 : 0) : 0;
      tool.style.width = tool.style.height = `${size}px`;
      tool.style.transform = `translate3d(${now.x - size / 2}px, ${now.y - size / 2}px, 0) rotate(${lean}deg)`;
      const far = now.finished ? 1 : rub ? Math.min(1, now.rubbed / RUBBED) : now.with ? Math.min(1, (time - now.with) / WITH_IT) : 0;
      if (Math.abs(far - shownFar) > 0.004) {
        shownFar = far;
        meterRef.current?.style.setProperty("--reach", String(far));
        if (mess) [...mess.children].forEach((one, i) => {
          const goes = (i + 1) / (mess.children.length + 1);
          (one as HTMLElement).style.opacity = String(Math.max(0, Math.min(1, (goes - far) * 7 + 0.35)));
        });
      }
      if (rub && now.rubbed >= RUBBED) finish();
    };
    /** The thing moved so far, and is over it or not. */
    const went = (far: number, hx: number, hy: number, r: number) => {
      const u = (now.x - hx) / r, v = (now.y - hy) / r;
      if (now.finished || now.with) return;
      if (rub) {
        if (Math.abs(u) > 1.5 || v < -1.3 || v > 2.2) { latest.current.scene()?.strokePiece?.(pet, 0); return; }
        now.rubbed += far;
        now.sinceSound += far;
        latest.current.scene()?.strokePiece?.(pet, 0.7, u, v);
        if (now.sinceSound > 110) { now.sinceSound = 0; interfaceSounds.leaf(0.35); }
      } else if (onIt(u, v)) {
        now.with = performance.now();
        latest.current.scene()?.strokePiece?.(pet, 0.8, 0, 0.3);
        interfaceSounds.stone(0.3);
      }
    };
    carry.current = (x, y) => {
      const head = latest.current.scene()?.mouthOf?.(pet);
      if (!head || now.with || now.finished) return;
      const far = Math.hypot(x - now.x, y - now.y);
      now.x = x;
      now.y = y;
      went(Math.min(60, far), head.hx, head.hy, head.r);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      for (const timer of timers) window.clearTimeout(timer);
      latest.current.scene()?.strokePiece?.(pet, 0);
    };
  }, [layer, pet, kind, thing]);
  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (at.current.held >= 0 || done || event.button !== 0) return;
    wakeForPetVoice();
    at.current.held = event.pointerId;
    at.current.auto = 0;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  // A little above the finger, or the finger hides it.
  const move = (event: ReactPointerEvent<HTMLDivElement>) => { if (at.current.held === event.pointerId) carry.current(event.clientX, event.clientY - (event.pointerType === "touch" ? 26 : 0)); };
  const up = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (at.current.held !== event.pointerId) return;
    at.current.held = -1;
    if (!at.current.with) scene()?.strokePiece?.(pet, 0);
  };

  const brought = asBrought(word, learningLanguage, supportLanguage);
  const has = saved === "yes" || inLibrary(library, brought.term, brought.termLanguage);
  async function keep() {
    if (saved === "saving") return;
    setSaved("saving");
    try {
      if (!previewWords()) await keepBrought(brought, vocabulary?.items);
      setSaved("yes");
      interfaceSounds.reward();
      onKept();
      onGlad();
    } catch { setSaved("failed"); }
  }

  return (
    <>
      {layer && createPortal(
        <div className={styles.help} data-done={done ? "true" : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {thing.mess && (
            <div ref={messRef} className={styles.mess} aria-hidden="true">
              {bits.map((bit, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={`/pet-care/${MESS[thing.mess!].picture}.webp`} alt="" draggable={false} style={{ left: `${bit.u}em`, top: `${bit.v}em`, width: `${bit.size}em`, rotate: thing.mess === "drops" ? undefined : `${bit.turn}deg` } as CSSProperties} />
              ))}
            </div>
          )}
          {kind === "dark" && <span className={styles.lit} aria-hidden="true" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={toolRef} className={styles.tool} src={`/pet-care/${thing.tool}.webp`} alt="" draggable={false} data-tool={thing.tool} />
        </div>,
        layer,
      )}
      <section className={styles.sheet} aria-label={copy.today}>
        <header className={styles.head}>
          <button ref={backRef} type="button" className={styles.back} aria-label={copy.back} onClick={onBack}><ChevronLeft size={20} strokeWidth={2} aria-hidden="true" /></button>
          <h3>{done ? lines.done : lines.ask}</h3>
        </header>
        {!done ? (
          <>
            <p className={styles.line}>{lines.how}</p>
            <div ref={meterRef} className={styles.bond} aria-hidden="true" style={{ "--reach": 0 } as CSSProperties}><i /></div>
            <div className={styles.keys}>
              <button type="button" className={styles.quiet} data-help-for-me="" onClick={() => { wakeForPetVoice(); at.current.auto = performance.now(); at.current.held = -1; }}>{copy.helpForMe}</button>
            </div>
          </>
        ) : (
          <div className={styles.taught} role="status">
            <span className={styles.small}>{copy.said}</span>
            <p className={styles.term}>
              <SpokenText text={brought.term} lang={speech} />
              <LanguageOriginBadge language={brought.termLanguage} size="sm" showLabel />
              <SpeakKey {...petSpoken(pet, brought.term, speech, { call: false, onSyllable })} className={styles.hear} />
            </p>
            <p className={styles.line} lang={brought.translationLanguage}>{brought.translation}</p>
            {saved === "failed" && <p className={styles.small}>{t.family.saveFailed}</p>}
            <div className={styles.keys}>
              {has
                ? <span className={styles.line}>{fill(t.family.diaryKept, {})}</span>
                : <button type="button" className={styles.main} disabled={saved === "saving"} onClick={() => void keep()}>{t.family.keep}</button>}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
