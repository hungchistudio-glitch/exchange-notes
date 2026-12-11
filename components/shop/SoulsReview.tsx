"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { shopItem } from "@/lib/shop/catalog";
import { FRIENDSHIPS } from "@/lib/yumi3d/souls/friends";
import { SOUL_GROUPS, type SoulGroup } from "@/lib/yumi3d/souls/registry";
import type { Gallery } from "@/lib/yumi3d/souls/gallery";
import { pretendSkies, tellSouls } from "@/lib/yumi3d/souls/world";

/* The workshop's window onto the living pieces (app/yumi-souls-review). */
export default function SoulsReview(props: {
  group: string; ids: string[]; also: string[]; cosmic: boolean; strip: number[]; pokeAt?: number; cell: number; zoom: number;
  words?: number; moon?: number; hour?: number; rain: number; snow: number; word?: string; kept: string[]; egg: number; pairs?: number[]; grown: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [columns, setColumns] = useState(0);
  const [ready, setReady] = useState(false);
  const ids = useMemo(
    () => (props.pairs ? FRIENDSHIPS.slice(props.pairs[0], props.pairs[0] + (props.pairs[1] ?? 6)).map(({ id }) => id) : props.ids.length ? props.ids : [...(SOUL_GROUPS[props.group as SoulGroup] ?? [])]),
    [props.ids, props.group, props.pairs],
  );
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fit = Math.max(1, Math.floor(document.documentElement.clientWidth / props.cell));
    pretendSkies(props.moon !== undefined || props.hour !== undefined ? { moon: props.moon, hour: props.hour } : null);
    tellSouls({ rain: props.rain, snow: props.snow, wordsToday: props.words ?? 0, word: props.word ?? null, tongues: {}, egg: props.egg, grown: Object.fromEntries(ids.map(id => [id, props.grown])) });
    // Words kept along a strip: "ja@3" is a Japanese one at its third second.
    const kept = props.kept.map(one => one.split("@")).map(([code, at]) => ({ code, at: Number(at) || 0 }));
    const keep = kept.length ? (t: number) => {
      const tongues: Record<string, number> = {};
      for (const one of kept) if (t >= one.at) tongues[one.code] = (tongues[one.code] ?? 0) + 1;
      tellSouls({ tongues });
    } : undefined;
    let gallery: Gallery | null = null;
    let gone = false;
    void import("@/lib/yumi3d/souls/gallery").then(({ openGallery }) => openGallery(canvas, {
      ids, also: props.also, columns: fit, cell: props.cell, cosmic: props.cosmic, zoom: props.zoom,
      strip: props.strip.length ? props.strip : undefined, pokeAt: props.pokeAt, onMoment: keep, cancelled: () => gone,
      onReady: () => { if (!gone) { setColumns(props.strip.length || fit); setReady(true); } },
    })).then(opened => { if (gone) opened?.dispose(); else gallery = opened; });
    return () => { gone = true; gallery?.dispose(); pretendSkies(null); };
  }, [ids, props]);

  return (
    <main style={{ background: props.cosmic ? "#0b1219" : "#e9eef4", color: props.cosmic ? "#e4ecee" : "#0d1b2e", minHeight: "100vh" }}>
      {!props.strip.length && (
        <nav style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: 12, fontSize: 14 }}>
          {Object.entries(SOUL_GROUPS).map(([group, members]) => (
            <Link key={group} href={`/yumi-souls-review?group=${group}${props.cosmic ? "&cosmic=1" : ""}`} style={{ fontWeight: group === props.group ? 700 : 400 }}>
              {group} ({members.length})
            </Link>
          ))}
          <Link href={`/yumi-souls-review?group=${props.group}${props.cosmic ? "" : "&cosmic=1"}`}>{props.cosmic ? "Standard" : "Cosmic"}</Link>
        </nav>
      )}
      <div style={{ position: "relative" }} data-souls-ready={ready ? "true" : undefined}>
        <canvas ref={canvasRef} style={{ display: "block", touchAction: "manipulation" }} />
        {columns > 0 && ids.map((id, i) => (
          <span key={id} style={{
            position: "absolute", pointerEvents: "none", fontSize: 11, padding: "2px 5px",
            left: props.strip.length ? 0 : (i % columns) * props.cell,
            top: (props.strip.length ? i : Math.floor(i / columns)) * props.cell,
          }}>
            {shopItem(id)?.names["traditional-chinese"]} {id}
          </span>
        ))}
      </div>
    </main>
  );
}
