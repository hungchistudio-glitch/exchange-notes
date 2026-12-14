"use client";

import { useEffect, useState } from "react";

import useTranslation from "@/hooks/i18n/useTranslation";
import { shopItem } from "@/lib/shop/catalog";
import { littleName } from "@/lib/shop/companionCollection";
import { ELEMENT_ACCENT, ELEMENTS, elementalIds, elementOf } from "@/lib/shop/elements";
import { formName } from "@/lib/shop/formNames";
import type { EvolutionStage as Stage } from "@/lib/yumi3d/evolution/timeline";

import EvolutionStage from "./EvolutionStage";

/* /yumi-evolution-review: every little one's evolution, a key a form. */

type Playing = { id: string; from: number; to: Stage; round: number };

export default function EvolutionReview({ id, to, from, cosmic, loop, at }: { id: string | null; to: Stage; from: number; cosmic: boolean; loop: boolean; at?: number }) {
  const { t, language } = useTranslation();
  const [playing, setPlaying] = useState<Playing | null>(id ? { id, from, to, round: 0 } : null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!cosmic) return;
    const root = document.documentElement;
    const before = root.dataset.interfaceMode;
    root.dataset.interfaceMode = "yumi-cosmic";
    return () => { if (before) root.dataset.interfaceMode = before; else delete root.dataset.interfaceMode; };
  }, [cosmic]);

  return (
    <main style={{ minHeight: "100dvh", padding: "1.25rem", background: cosmic ? "#05070a" : "#eef1f5", color: cosmic ? "#e4ecee" : "#0d1b2e", fontFamily: "inherit" }}>
      <h1 style={{ fontSize: "1.125rem", margin: "0 0 1rem" }}>Evolution review</h1>
      {note && <p role="status" style={{ fontSize: "0.875rem" }}>{note}</p>}
      {ELEMENTS.map(element => (
        <section key={element} style={{ marginBottom: "1.25rem" }}>
          <h2 style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8125rem", letterSpacing: "0.14em", textTransform: "uppercase", margin: "0 0 0.5rem" }}>
            <i style={{ width: 10, height: 10, borderRadius: "50%", background: ELEMENT_ACCENT[element] }} />
            {t.family.elements[element]}
          </h2>
          {elementalIds().filter(one => elementOf(one) === element).map(one => {
            const item = shopItem(one);
            return (
              <div key={one} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.375rem", marginBottom: "0.375rem" }}>
                <span style={{ minWidth: "9rem", fontSize: "0.875rem" }}>{item ? littleName(item, language) : one}</span>
                {([1, 2, 3, 4] as const).map(stage => (
                  <button
                    key={stage}
                    type="button"
                    data-evolve={`${one}@${stage}`}
                    onClick={() => setPlaying({ id: one, from: stage - 1, to: stage, round: Date.now() })}
                    style={{ minHeight: 36, padding: "0 0.625rem", borderRadius: 999, border: "1px solid currentColor", background: "transparent", color: "inherit", fontSize: "0.75rem" }}
                  >
                    {t.family.stages[stage]} · {formName(one, stage, language)}
                  </button>
                ))}
              </div>
            );
          })}
        </section>
      ))}
      {playing && (
        <EvolutionStage
          key={`${playing.id}@${playing.to}#${playing.round}`}
          id={playing.id}
          from={playing.from}
          to={playing.to}
          at={at}
          onDone={played => {
            setNote(played ? `${playing.id} ${playing.from}→${playing.to} played` : `${playing.id} could not play`);
            setPlaying(loop && played ? { ...playing, round: playing.round + 1 } : null);
          }}
        />
      )}
    </main>
  );
}
