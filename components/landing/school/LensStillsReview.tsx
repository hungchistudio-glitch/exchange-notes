"use client";

import { useEffect, useRef } from "react";

import { drawLensStill, LENS_OBJECTS } from "./lensObjects";

/** The Lens's three things side by side, on the landing's ground and on black (app/landing-lens-review). */
export default function LensStillsReview({ size }: { size: number }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.querySelectorAll<HTMLCanvasElement>("canvas[data-kind]").forEach((canvas) => {
      drawLensStill(canvas, Number(canvas.dataset.kind), size, size * 1.1, window.devicePixelRatio || 1);
    });
  }, [size]);
  return (
    <div ref={root} style={{ display: "grid", gap: 16, padding: 16, background: "#e9eef4", minHeight: "100vh" }}>
      {["#e9eef4", "#0d1b2e"].map((ground) => (
        <div key={ground} style={{ display: "flex", gap: 16, flexWrap: "wrap", background: ground, padding: 12, borderRadius: 16 }}>
          {LENS_OBJECTS.map((name, kind) => (
            <figure key={name} style={{ margin: 0 }}>
              <canvas data-kind={kind} style={{ width: size, height: size * 1.1, border: "1px solid rgba(13,27,46,.2)", borderRadius: 10 }} />
              <figcaption style={{ font: "12px system-ui", color: ground === "#0d1b2e" ? "#e4ecee" : "#0d1b2e" }}>{name}</figcaption>
            </figure>
          ))}
        </div>
      ))}
    </div>
  );
}
