"use client";

import { useRef } from "react";

import Yumi3DFigure from "@/components/yumi3d/Yumi3DFigure";
import type { YumiLookTarget } from "@/hooks/pet/useYumiOrbitMenu";
import { useWornOutfit, useWornOutfitKnown } from "@/lib/shop/wornOutfit";

import styles from "./YumiMark.module.css";

/*
 * Where she looks for each of the halo's stations, and for food, as the flat
 * mark's pupil did (.shell[data-look] in YumiMark.module.css): x across,
 * y down, -1 to 1. The viewer is "look where she likes".
 */
const GAZE: Partial<Record<YumiLookTarget | "down", { x: number; y: number }>> = {
  review: { x: -0.7, y: -0.45 },
  add: { x: 0.7, y: -0.45 },
  camera: { x: 0.8, y: 0.5 },
  speak: { x: -0.8, y: 0.5 },
  collect: { x: -0.5, y: 0.75 },
  food: { x: 0, y: 0.75 },
  down: { x: 0, y: 0.6 },
};

/**
 * The library's Yumi is the reader's own (Chi, 2026-11-28: 把yumi換成自己的
 * yumi): the 3D figure in what she wears, lit for the mode, never shown bare
 * first, standing in for the flat mark inside its shell, so the shell's
 * float, moods, halo, growth and crown stay as they were. Her canvas reaches
 * past the shell (.own) so a hat is not cut. Drawn and on screen, she marks
 * herself `data-yumi-live`: the library's stones drop her only then.
 */
export default function YumiOwnFigure({ look, cosmic }: { look: YumiLookTarget | "down"; cosmic: boolean }) {
  const outfit = useWornOutfit();
  const known = useWornOutfitKnown();
  const holder = useRef<HTMLDivElement | null>(null);
  return (
    <div ref={holder} className={styles.own} data-own-yumi="" aria-hidden="true">
      <Yumi3DFigure
        interactive={false}
        outfit={known ? outfit : undefined}
        dressedFirst
        cosmic={cosmic}
        prepare="idle"
        /* 0.38 of the shell, in a canvas 1.6 times it: a little smaller than
           the flat mark's body, so her 3D weight sits easy on the page. */
        fill={0.38 / 1.6}
        gaze={GAZE[look] ?? null}
        onLive={() => holder.current?.setAttribute("data-yumi-live", "")}
        className={styles.ownFigure}
      />
    </div>
  );
}
