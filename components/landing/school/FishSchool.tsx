"use client";

import { useEffect, useRef } from "react";

import { createFishSchool, type Formation, type SchoolFrame } from "./schoolSim";

/* =========================================================
   The landing's school of fish of light, from the first screen to the
   last (Chi, 2026-12-01). Swimming is schoolSim.ts; this says where.

   One canvas fixed behind the whole landing. Each part of the page has a
   formation, and the school moves from one to the next as the page
   scrolls, each fish leaving at its own moment, so it streams:

   | part        | formation                                        |
   |-------------|--------------------------------------------------|
   | first screen| the Earth, behind the title, continents thickest |
   | Keep        | round the note, all one way                      |
   | Exchange    | a stream across the card, You → Mia along the top|
   | Yumi        | a mill round her                                  |
   | Lens        | sweeping across the viewfinder                    |
   | closing     | a ball round the mark                             |

   The finger (or pointer) is a sea lion: the school parts round it and
   closes behind; a press sends a flash wave out across it; a finger at
   rest a moment draws the fish near it to circle it. Scrolling is a
   current: the faster, the further they are carried.

   Still while the tab is hidden. Reduced motion: the school swims to the
   Earth out of sight, and that one picture is drawn, once. No WebGL 2: the
   page as it was.
   ========================================================= */

type Anchor = { type: number; el: HTMLElement | null; earth?: boolean; top: number; left: number; width: number; height: number };

const DEG = Math.PI / 180;
const WAVE_LIMIT = 4;

export default function FishSchool() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const page = canvas?.closest<HTMLElement>("[data-landing-page]");
    const hero = page?.querySelector<HTMLElement>("[data-hero]");
    if (!canvas || !page || !hero || typeof ResizeObserver !== "function") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const phone = window.innerWidth < 700;
    const view = { width: window.innerWidth, height: window.innerHeight };
    let school;
    try {
      school = createFishSchool(canvas, phone ? 56 : 80, view);
    } catch {
      school = null;
    }
    if (!school) return;
    const fish = school;
    hero.setAttribute("data-hero-globe", "");
    canvas.setAttribute("data-live", "");

    const ratio = () => Math.min(window.devicePixelRatio || 1, 1.5);
    fish.resize(view.width, view.height, ratio());

    // Where each formation is, in the page's own coordinates (read on
    // layout changes only, never per frame).
    const sections = Array.from(page.querySelectorAll<HTMLElement>("[data-life-section]"));
    const find = (selector: string) => sections.map((s) => s.querySelector<HTMLElement>(selector)).find(Boolean) ?? null;
    const anchors: Anchor[] = [
      { type: 0, el: hero, earth: true, top: 0, left: 0, width: 0, height: 0 },
      { type: 1, el: find("[class*='note']") ?? null, top: 0, left: 0, width: 0, height: 0 },
      { type: 2, el: find("[class*='exchange']"), top: 0, left: 0, width: 0, height: 0 },
      // Round Yumi's whole card, so the mill is seen outside it.
      { type: 3, el: find("[data-life-card][class*='yumi']"), top: 0, left: 0, width: 0, height: 0 },
      { type: 4, el: find("[class*='lensStage']"), top: 0, left: 0, width: 0, height: 0 },
      { type: 5, el: page.querySelector<HTMLElement>("[data-closing-mark]"), top: 0, left: 0, width: 0, height: 0 },
    ].filter((anchor) => anchor.el);

    const measure = () => {
      const scrollY = window.scrollY;
      view.width = window.innerWidth;
      view.height = window.innerHeight;
      fish.resize(view.width, view.height, ratio());
      for (const anchor of anchors) {
        if (!anchor.el) continue;
        if (anchor.earth) {
          // The Earth: behind the title, as the fibre globe was.
          const title = hero.querySelector("h1")?.getBoundingClientRect();
          const copy = hero.querySelector("h1")?.parentElement?.getBoundingClientRect();
          const box = hero.getBoundingClientRect();
          if (!title || !copy) continue;
          const wide = box.width >= 900;
          const radius = wide ? Math.min(250, Math.max(160, box.width * 0.19)) : Math.min(180, box.width * 0.36);
          const cx = wide ? copy.right - radius * 0.85 : box.right - radius * 0.6;
          const cy = (wide ? title.top + title.height * 0.4 : title.top + radius * 0.2) + scrollY;
          Object.assign(anchor, { left: cx - radius, top: cy - radius, width: radius * 2, height: radius * 2 });
        } else {
          const box = anchor.el.getBoundingClientRect();
          Object.assign(anchor, { left: box.left, top: box.top + scrollY, width: box.width, height: box.height });
        }
      }
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(page);
    window.addEventListener("resize", measure);

    const formationAt = (anchor: Anchor, scrollY: number): Formation => ({
      type: anchor.type,
      rect: [anchor.left, anchor.top - scrollY, anchor.width, anchor.height],
    });

    // The finger.
    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, on: false, idle: false, at: 0, last: 0 };
    const waves: SchoolFrame["waves"] = [];
    const begun = performance.now();
    const clock = () => (performance.now() - begun) / 1000;
    const wave = (x: number, y: number, strength: number) => {
      waves.unshift({ x, y, t: clock(), strength });
      waves.length = Math.min(waves.length, WAVE_LIMIT);
    };
    let lastWave = 0;
    const onMove = (event: PointerEvent) => {
      const now = performance.now();
      const dt = Math.max(8, now - pointer.at) / 1000;
      const vx = (event.clientX - pointer.x) / dt;
      const vy = (event.clientY - pointer.y) / dt;
      const fresh = !pointer.on;
      pointer.vx = fresh ? 0 : pointer.vx * 0.6 + vx * 0.4;
      pointer.vy = fresh ? 0 : pointer.vy * 0.6 + vy * 0.4;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.on = true;
      pointer.at = now;
      pointer.last = now;
      // A dash through the school sends a flash across it.
      if (Math.hypot(pointer.vx, pointer.vy) > 1400 && now - lastWave > 500) {
        lastWave = now;
        wave(pointer.x, pointer.y, 0.7);
      }
    };
    const onDown = (event: PointerEvent) => {
      onMove(event);
      wave(event.clientX, event.clientY, 1);
    };
    const onLeave = () => {
      pointer.on = false;
    };
    const onStart = () => wave(window.innerWidth / 2, window.innerHeight / 2, 1.6);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("landing-start", onStart);

    let lastScrollY = window.scrollY;
    let scrollSpeed = 0;
    const look = { x: 0, y: 0 };

    const draw = (time: number, dt: number, alpha: number) => {
      const scrollY = window.scrollY;
      scrollSpeed = scrollSpeed * 0.8 + ((scrollY - lastScrollY) / Math.max(dt, 1e-3)) * 0.2;
      lastScrollY = scrollY;
      // Which two formations the school is between, by the middle of the screen.
      const middle = scrollY + view.height * 0.45;
      let i = 0;
      while (i < anchors.length - 1 && anchors[i + 1].top + anchors[i + 1].height / 2 < middle) i += 1;
      const a = anchors[i];
      const b = anchors[Math.min(i + 1, anchors.length - 1)];
      const from = a.top + a.height / 2;
      const to = b.top + b.height / 2;
      const raw = b === a ? 0 : Math.max(0, Math.min(1, (middle - from) / Math.max(1, to - from)));
      const mix = raw * raw * (3 - 2 * raw);
      // The finger at rest for a moment: curiosity.
      const now = performance.now();
      pointer.idle = pointer.on && now - pointer.last > 900;
      if (now - pointer.at > 120) {
        pointer.vx *= 0.8;
        pointer.vy *= 0.8;
      }
      const aimX = pointer.on ? Math.max(-1, Math.min(1, (pointer.x - view.width / 2) / view.width)) : 0;
      const aimY = pointer.on ? Math.max(-1, Math.min(1, (pointer.y - view.height / 2) / view.height)) : 0;
      look.x += (aimX - look.x) * 0.04;
      look.y += (aimY - look.y) * 0.04;
      fish.frame({
        time,
        dt,
        a: formationAt(a, scrollY),
        b: formationAt(b, scrollY),
        mix,
        yaw: 112 * DEG - time * 0.1 + look.x * 0.5,
        pitch: 0.42 + look.y * 0.25,
        pointer: { x: pointer.x, y: pointer.y, vx: pointer.vx, vy: pointer.vy, on: pointer.on, idle: pointer.idle },
        waves,
        scroll: scrollSpeed,
        alpha,
      });
    };

    if (reduced) {
      // Swum to the Earth out of sight, then drawn once.
      for (let k = 0; k < 360; k += 1) draw(k / 60, 1 / 60, k === 359 ? 1 : 0);
      return () => {
        resize.disconnect();
        window.removeEventListener("resize", measure);
        hero.removeAttribute("data-hero-globe");
        fish.dispose();
      };
    }

    let frame = 0;
    let last = performance.now();
    let visible = document.visibilityState !== "hidden";
    const tick = (now: number) => {
      frame = 0;
      const dt = (now - last) / 1000;
      last = now;
      const time = clock();
      draw(time, dt, Math.min(1, time / 0.8));
      if (visible) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const onVisibility = () => {
      visible = document.visibilityState !== "hidden";
      if (visible && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("landing-start", onStart);
      document.removeEventListener("visibilitychange", onVisibility);
      hero.removeAttribute("data-hero-globe");
      fish.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className="fish-school" aria-hidden="true" />;
}
