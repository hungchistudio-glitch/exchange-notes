"use client";

import { useEffect, useRef } from "react";

/* =========================================================
   The landing ends where it began (Chi, 2026-12-01: 地球光纖收束成 logo)

   The first screen's Earth was woven of fibres of light in seven
   languages; at the closing they come back. When the closing comes into
   view, a few hundred fibres sweep in from all round the screen, swirl,
   and gather into the ring of Yumi's mark above the last line, which then
   lights and opens its eye. Once per visit, about two seconds.

   Canvas 2D (no three.js down here): each fibre is a curve from far out to
   a point on the mark's ring, and only a moving stretch of it is drawn, its
   head lit. The mark is hidden while the fibres are on their way.
   Reduced motion: none of it, the mark as it is.
   ========================================================= */

const FIBRES = 260;
const PLAY_MS = 1_900;

type Fibre = { sx: number; sy: number; cx: number; cy: number; ex: number; ey: number; delay: number; width: number; gold: boolean };

export default function ClosingFibres() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const mark = canvas?.parentElement;
    const logo = mark?.querySelector<SVGElement>("svg");
    if (!canvas || !mark || !logo || typeof IntersectionObserver !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const ink = canvas.getContext("2d");
    if (!ink || typeof logo.animate !== "function") return;

    mark.setAttribute("data-closing", "waiting");
    let frame = 0;
    let played = false;

    const play = () => {
      played = true;
      const width = Math.min(window.innerWidth, 1200);
      const height = 700;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ink.setTransform(ratio, 0, 0, ratio, 0, 0);
      const cx = width / 2;
      const cy = height / 2;
      const ring = 18;
      const fibres: Fibre[] = Array.from({ length: FIBRES }, () => {
        const from = Math.random() * Math.PI * 2;
        const far = 0.55 + Math.random() * 0.25;
        const sx = cx + Math.cos(from) * width * far;
        const sy = cy + Math.sin(from) * height * far;
        // Onto the C: round the ring, leaving its mouth (to the right) open.
        const on = (37.5 + Math.random() * 285) * (Math.PI / 180);
        const ex = cx + Math.cos(on) * ring;
        const ey = cy - Math.sin(on) * ring;
        // Swirling in: the control point turned a quarter round from the start.
        const swirl = from + Math.PI / 2 * (0.7 + Math.random() * 0.5);
        const reach = Math.min(width, height) * (0.25 + Math.random() * 0.2);
        return {
          sx,
          sy,
          cx: cx + Math.cos(swirl) * reach,
          cy: cy + Math.sin(swirl) * reach,
          ex,
          ey,
          delay: Math.random() * 0.35,
          width: 0.6 + Math.random() * 1.1,
          gold: Math.random() < 0.14,
        };
      });
      const point = (f: Fibre, t: number) => {
        const u = 1 - t;
        return [u * u * f.sx + 2 * u * t * f.cx + t * t * f.ex, u * u * f.sy + 2 * u * t * f.cy + t * t * f.ey];
      };
      const begun = performance.now();
      let lit = false;
      const tick = (now: number) => {
        const p = Math.min(1, (now - begun) / PLAY_MS);
        ink.clearRect(0, 0, width, height);
        for (const f of fibres) {
          const local = Math.min(1, Math.max(0, (p - f.delay) / (1 - 0.35)));
          const head = 1 - (1 - local) ** 3;
          if (head <= 0) continue;
          const tail = Math.max(0, head - 0.38);
          const fade = p > 0.82 ? 1 - (p - 0.82) / 0.18 : 1;
          ink.beginPath();
          const steps = 14;
          for (let i = 0; i <= steps; i += 1) {
            const [x, y] = point(f, tail + ((head - tail) * i) / steps);
            if (i) ink.lineTo(x, y);
            else ink.moveTo(x, y);
          }
          const [hx, hy] = point(f, head);
          const [tx, ty] = point(f, tail);
          const shade = ink.createLinearGradient(tx, ty, hx, hy);
          shade.addColorStop(0, "rgba(47, 125, 107, 0)");
          shade.addColorStop(0.6, `rgba(47, 125, 107, ${0.55 * fade})`);
          shade.addColorStop(1, f.gold ? `rgba(238, 186, 90, ${fade})` : `rgba(102, 204, 255, ${fade})`);
          ink.strokeStyle = shade;
          ink.lineWidth = f.width;
          ink.stroke();
          if (head < 1) {
            ink.beginPath();
            ink.fillStyle = f.gold ? `rgba(255, 226, 160, ${0.9 * fade})` : `rgba(220, 246, 255, ${0.9 * fade})`;
            ink.arc(hx, hy, f.width + 0.8, 0, Math.PI * 2);
            ink.fill();
          }
        }
        if (!lit && p > 0.72) {
          lit = true;
          mark.setAttribute("data-closing", "lit");
          logo.animate(
            [
              { transform: "scale(0.55)", opacity: 0, filter: "drop-shadow(0 0 0 rgba(102, 204, 255, 0))" },
              { transform: "scale(1.16)", opacity: 1, filter: "drop-shadow(0 0 14px rgba(102, 204, 255, 0.9))", offset: 0.55 },
              { transform: "scale(1)", opacity: 1, filter: "drop-shadow(0 0 4px rgba(102, 204, 255, 0.35))" },
            ],
            { duration: 700, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
          );
          // And her eye opens: a blink that ends open.
          logo.animate([{ scale: "1 1" }, { scale: "1 0.12", offset: 0.4 }, { scale: "1 1" }], { duration: 300, delay: 720, easing: "ease-in-out" });
        }
        if (p < 1) frame = requestAnimationFrame(tick);
        else {
          frame = 0;
          ink.clearRect(0, 0, width, height);
          mark.removeAttribute("data-closing");
        }
      };
      frame = requestAnimationFrame(tick);
    };

    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !played) {
        watch.disconnect();
        play();
      }
    }, { threshold: 0.6 });
    watch.observe(mark);

    return () => {
      watch.disconnect();
      if (frame) cancelAnimationFrame(frame);
      mark.removeAttribute("data-closing");
    };
  }, []);

  return <canvas ref={canvasRef} className="closing-fibres" aria-hidden="true" />;
}
