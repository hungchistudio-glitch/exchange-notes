"use client";

import { useEffect, useRef } from "react";

import type { YumiView } from "@/lib/yumi3d/scene";

/*
 * One living skin on Yumi, as large as the window, for judging it closely
 * (and for filming it on a virtual clock). ?id= picks the skin, ?view= the
 * angle, ?size= her radius as a share of the window's shorter side, ?cosmic=1
 * the Cosmic light. Drag turns her.
 */
export default function LivingSkinsReview({ id, view, size, cosmic }: { id: string; view: YumiView; size: number; cosmic: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let raf = 0;
    let dispose: (() => void) | undefined;
    void import("@/lib/yumi3d/scene").then(({ createYumiScene }) => {
      if (cancelled) return;
      const handle = createYumiScene(canvas, { inspect: true, embedded: true });
      if (!handle) return;
      handle.setCosmicLevel?.(cosmic ? 1 : 0, true);
      handle.setOutfit?.({ material: id });
      handle.setView?.(view, true);
      const resize = () => handle.resize?.();
      window.addEventListener("resize", resize);
      const down = (e: PointerEvent) => handle.pointerDown(e.clientX, e.clientY);
      const move = (e: PointerEvent) => handle.pointerMove(e.clientX, e.clientY);
      const up = () => handle.pointerUp();
      canvas.addEventListener("pointerdown", down);
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      const loop = (now: number) => {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        handle.setScreenAnchor(w / 2, h / 2, Math.min(w, h) * size);
        handle.frame(now);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      (window as Window & { __livingReady?: boolean }).__livingReady = true;
      dispose = () => {
        window.removeEventListener("resize", resize);
        canvas.removeEventListener("pointerdown", down);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        handle.dispose();
      };
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      dispose?.();
    };
  }, [id, view, size, cosmic]);

  return (
    <main style={{ position: "fixed", inset: 0, background: cosmic ? "#05080d" : "#e9e7e1" }}>
      <canvas ref={canvasRef} style={{ width: "100%", height: "100%", display: "block", touchAction: "none" }} />
    </main>
  );
}
