"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import Phrased from "@/components/foundation/text/Phrased";
import useTranslation from "@/hooks/i18n/useTranslation";
import useCosmicMode from "@/hooks/useCosmicMode";
import { fill } from "@/lib/i18n/format";
import { getInterfaceLanguageMeta } from "@/lib/languages";
import { shopItem } from "@/lib/shop/catalog";
import { ELEMENT_ACCENT, ELEMENT_DAY, elementOf } from "@/lib/shop/elements";
import { formName } from "@/lib/shop/formNames";
import { useCalled } from "@/lib/shop/petCare";
import type { GrowthStage } from "@/lib/shop/growth";
import { petShadow } from "@/lib/shop/petShadows";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { glyphPath } from "@/lib/yumi3d/evolution/glyphs";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

import { gatePoint, gateSize, type HeadOnScreen } from "./evolutionGate";
import styles from "./EvolutionArrival.module.css";

/* =========================================================
   天門降臨＋登錄卡 · the gate, and the registry card (Chi, 2026-12-19)

   The film's new form flies up into a gate that opens in the sky over the
   pet's place on the home (EvolutionStage's flight, to `gatePoint`). It
   comes down from it in a beam of its element's light, lands with a flash
   and greets (`onLanded`), and the gate closes. Then a card of the
   registry is printed in where the evolution capsule was: the new form's
   shadow, its name, the pet's, its element and stage, and five marks for
   the five forms, the new one lit. It goes by itself after a while (not
   while it is pointed at or focused), or by its ×.

   Mounted by HomeFamily when the film starts its flight home
   (`onHome`); never under reduced motion (the film is not played then).
   Pictures and CSS only; the gate and the beam take no pointer.
   ========================================================= */

const ROMAN = ["I", "II", "III", "IV", "V"] as const;

/** From the flight's start: the form reaches the gate (HOME_SECONDS), lands, the gate closes, the card prints. */
const LANDS_AT = 1_080;
const CARD_AT = 1_350;
const GATE_GONE_AT = 1_700;
/** How long the card stays, and again after a pointer or focus leaves it. */
const CARD_STAYS = 8_000;
const CARD_STAYS_AFTER = 4_000;
const LEAVING = 360;

export default function EvolutionArrival({ id, to, scene, stays = CARD_STAYS, cardTop, onLanded, onGone }: {
  id: string;
  to: GrowthStage;
  /** Her scene on the home: where the pet's head is. */
  scene?: () => YumiSceneHandle | null;
  /** How long the card stays, ms: shorter where it lies over what is being shown (the landing). */
  stays?: number;
  /** Where the card goes, in the window's px from the top, where its own place would cover the pet (the landing). */
  cardTop?: number;
  onLanded: () => void;
  onGone: () => void;
}) {
  const { t, language } = useTranslation();
  const called = useCalled();
  const copy = t.family;
  const night = useCosmicMode();
  const element = elementOf(id) ?? "divine";
  const item = shopItem(id);
  const name = item ? called(item, language) : "";
  const newName = formName(id, to, language);
  const { htmlLang } = getInterfaceLanguageMeta(language);

  // Where its head is as the flight begins; the beam ends there.
  const [head] = useState<HeadOnScreen | null>(() => scene?.()?.mouthOf?.(id) ?? null);
  const [gate] = useState(() => gatePoint(head));
  const size = gateSize(head);
  const [part, setPart] = useState<"gate" | "card" | "leaving">("gate");
  const [gateShown, setGateShown] = useState(true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { queueMicrotask(() => setMounted(true)); }, []);

  // Its picture fetched now, so the card is printed with it.
  useEffect(() => { new Image().src = petShadow(id, to); }, [id, to]);

  const calls = useRef({ onLanded, onGone });
  useEffect(() => { calls.current = { onLanded, onGone }; });

  useEffect(() => {
    const timers = [
      window.setTimeout(() => { calls.current.onLanded(); interfaceSounds.thud(0.6); }, LANDS_AT),
      window.setTimeout(() => { setPart(now => now === "gate" ? "card" : now); interfaceSounds.scan(); }, CARD_AT),
      window.setTimeout(() => setGateShown(false), GATE_GONE_AT),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, []);

  // The card goes by itself, never while it is being read with a pointer or a key.
  const stay = useRef<number | undefined>(undefined);
  const leave = () => {
    window.clearTimeout(stay.current);
    setPart("leaving");
  };
  const wait = (ms: number) => {
    window.clearTimeout(stay.current);
    stay.current = window.setTimeout(leave, ms);
  };
  useEffect(() => {
    if (part === "card") wait(stays);
    if (part === "leaving") {
      const gone = window.setTimeout(() => calls.current.onGone(), LEAVING);
      return () => window.clearTimeout(gone);
    }
    return () => window.clearTimeout(stay.current);
    // `wait` is a fresh closure each render over the same ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part]);

  if (!mounted) return null;

  // The new form's shadow: made ahead for every form (tests/petShadows.test.ts).
  const shadow = petShadow(id, to);
  const tint = night ? ELEMENT_ACCENT[element] : ELEMENT_DAY[element];
  const beamTop = gate.y;
  const beamEnd = head ? head.hy : gate.y + 140;
  const beamWidth = Math.round(Math.min(40, Math.max(14, (head?.r ?? 16) * 1.3)));

  return createPortal(
    <div className={styles.arrival} data-night={night ? "true" : undefined} style={{ "--tint": tint } as CSSProperties}>
      {gateShown && (
        <>
          <span className={styles.sky} aria-hidden="true" style={{ left: gate.x, height: gate.y, width: size * 0.7 } as CSSProperties} />
          <span className={styles.gate} aria-hidden="true" style={{ left: gate.x, top: gate.y, width: size, height: size } as CSSProperties}>
            <span className={styles.gatePlane}>
              <span className={styles.opening} />
              <svg className={styles.gateRing} viewBox="-100 -100 200 200" fill="none">
                <circle r={96} className={styles.ringLine} />
                <circle r={78} className={styles.ringFine} />
                {Array.from({ length: 24 }, (_, i) => (
                  <path key={i} d={i % 2 === 0 ? "M0 -96V-88" : "M0 -96V-92"} transform={`rotate(${i * 15})`} className={styles.ringLine} />
                ))}
                {Array.from({ length: 10 }, (_, i) => (
                  <path key={i} d={glyphPath(to * 97 + i * 13, 14)} transform={`rotate(${i * 36 + 18}) translate(-7 -87)`} className={styles.ringGlyph} />
                ))}
              </svg>
              <svg className={styles.gateRingInner} viewBox="-100 -100 200 200" fill="none">
                <circle r={62} className={styles.ringLine} strokeDasharray="6 10" />
              </svg>
            </span>
          </span>
          <span className={styles.beam} aria-hidden="true" style={{ left: head?.hx ?? gate.x, top: beamTop, height: Math.max(40, beamEnd - beamTop), width: beamWidth } as CSSProperties} />
          {head && <span className={styles.landing} aria-hidden="true" style={{ left: head.hx, top: head.hy, width: beamWidth * 4, height: beamWidth * 4 } as CSSProperties} />}
        </>
      )}
      {part !== "gate" && (
        <section
          className={styles.card}
          style={cardTop === undefined ? undefined : { top: cardTop }}
          data-leaving={part === "leaving" ? "true" : undefined}
          aria-label={copy.registryTitle}
          onPointerEnter={() => window.clearTimeout(stay.current)}
          onPointerLeave={() => { if (part === "card") wait(CARD_STAYS_AFTER); }}
          onFocus={() => window.clearTimeout(stay.current)}
          onBlur={event => { if (part === "card" && !event.currentTarget.contains(event.relatedTarget as Node | null)) wait(CARD_STAYS_AFTER); }}
        >
          <span className={styles.scan} aria-hidden="true" />
          <div role="status" className={styles.print}>
            <header className={styles.head}>
              <span className={styles.led} aria-hidden="true" />
              <span className={styles.title}><Phrased text={copy.registryTitle} /></span>
              <span className={styles.code} aria-hidden="true">{ROMAN[to]}</span>
            </header>
            <div className={styles.body}>
              <span className={styles.figure} aria-hidden="true">
                <span className={styles.shadow} style={{ "--shadow": `url("${shadow}")` } as CSSProperties} />
              </span>
              <div className={styles.words}>
                <span className={styles.step}>{copy.elements[element]} · {copy.stages[to]}</span>
                <strong className={styles.name} lang={htmlLang}><Phrased text={newName} /></strong>
                <span className={styles.who} lang={htmlLang}>{name}</span>
              </div>
            </div>
            <footer className={styles.foot}>
              <ol className={styles.pips} aria-hidden="true">
                {ROMAN.map((numeral, i) => (
                  <li key={numeral} data-state={i < to ? "walked" : i === to ? "new" : "ahead"}>{numeral}</li>
                ))}
              </ol>
              <span className={styles.count}>{fill(copy.registryForms, { count: to + 1 })}</span>
            </footer>
          </div>
          <button type="button" className={styles.close} aria-label={copy.dismiss} onClick={leave}>
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </section>
      )}
    </div>,
    document.body,
  );
}
