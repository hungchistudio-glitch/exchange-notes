"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import { reducedMotion } from "@/lib/discover/newsWindDay";
import type { SceneEvents, SculptureScene, SculptureView } from "@/lib/yumi3d/wordSculpture";

/* =========================================================
   Word Yumi's stage, as her room holds it: three.js fetched when the room
   opens (never with the library), the scene made on its canvas, and made
   again whenever it has to be

   A phone short of memory takes a page's 3D back, most often while the app
   is in the background. Until 2026-12-31 the room then said, for good,
   that this device could not draw it. Now the list is the view while the
   picture is away; the browser gives it back on the same canvas and she is
   built again as she stood. Where it does not, or where she could not be
   fetched or drawn in the first place, the room has a key that tries again
   on a new canvas.
   ========================================================= */

type Engine = typeof import("@/lib/yumi3d/wordSculpture");

type Drawing = {
  /** Drawn or on its way; taken back by the system, for now; or it cannot be drawn. */
  state: "on" | "lost" | "none";
  /** Which canvas she is on, and how many times she has been built. */
  canvas: number;
  builds: number;
};

export default function useWordYumiStage({
  canvas,
  cosmic,
  view,
  events,
}: {
  canvas: RefObject<HTMLCanvasElement | null>;
  cosmic: boolean;
  /** Where she is looked at from to begin with. */
  view: SculptureView | null;
  events: Omit<SceneEvents, "onContextLost"> & { onResize?(): void };
}) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [scene, setScene] = useState<SculptureScene | null>(null);
  const [drawing, setDrawing] = useState<Drawing>({ state: "on", canvas: 0, builds: 0 });
  /* Built again, she is looked at from where she was. */
  const lastView = useRef(view);
  const latest = useRef(events);
  useEffect(() => {
    latest.current = events;
  });

  useEffect(() => {
    let alive = true;
    import("@/lib/yumi3d/wordSculpture").then(
      (module) => alive && setEngine(module),
      (error) => {
        if (!alive) return;
        console.error(error);
        setDrawing((now) => ({ ...now, state: "none" }));
      },
    );
    return () => {
      alive = false;
    };
  }, [drawing.canvas]);

  useEffect(() => {
    const element = canvas.current;
    if (!engine || !element || drawing.state !== "on") return;
    const built = engine.createWordSculptureScene(element, {
      cosmic,
      reducedMotion: reducedMotion(),
      onContextLost: () => setDrawing((now) => ({ ...now, state: "lost" })),
      onFrame: (info) => latest.current.onFrame?.(info),
      onLand: (count) => latest.current.onLand?.(count),
      onBurst: () => latest.current.onBurst?.(),
      onFormed: () => latest.current.onFormed?.(),
      onTurn: (count) => latest.current.onTurn?.(count),
    });
    if (!built) {
      // Only making her tells whether she can be drawn here.
      setDrawing((now) => ({ ...now, state: "none" }));
      return;
    }
    if (lastView.current) built.setView(lastView.current, true);
    // In state, so that everything set on her cards is set again on a new one.
    setScene(built);
    const observer = new ResizeObserver(() => {
      latest.current.onResize?.();
      built.resize();
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      lastView.current = built.view();
      built.dispose();
      setScene(null);
    };
  }, [canvas, engine, cosmic, drawing]);

  /* Given back by the system, on the same canvas. */
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const back = () => setDrawing((now) => (now.state === "lost" ? { ...now, state: "on", builds: now.builds + 1 } : now));
    element.addEventListener("webglcontextrestored", back);
    return () => element.removeEventListener("webglcontextrestored", back);
  }, [canvas, drawing.canvas]);

  /** Tries again, on a new canvas. */
  const retry = useCallback(() => setDrawing((now) => ({ state: "on", canvas: now.canvas + 1, builds: now.builds + 1 })), []);

  return { engine, scene, state: drawing.state, canvasKey: drawing.canvas, retry };
}
