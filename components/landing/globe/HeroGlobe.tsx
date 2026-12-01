"use client";

import { useEffect, useRef } from "react";

import { createFibreGlobe, type FibreGlobe, type GlobeLayout } from "./fibreGlobe";

/* =========================================================
   The landing's first screen: the Earth woven of light (Chi, 2026-12-01,
   光纖地球). Drawing is fibreGlobe.ts; this places it and drives it.

   - Behind the title, large: on a computer about the title's end, on a
     phone over its upper right, half off the edge. Text keeps a paper
     halo over it (LandingPage.module.css, [data-hero-globe]).
   - Weaves as the page arrives (about 2.5s with the places and arcs),
     then turns once a minute, Asia first, and leans toward the finger.
   - Scrolled down, its fibres let go and hang into the three-tap card,
     which powers up ([data-globe-power]); scrolled back, it weaves again.
   - On Start (the "landing-start" event) it rushes toward the reader, as
     the sign-in's iris scan takes over.
   - Still while off screen or the tab is hidden. Reduced motion: one still
     globe, no weave. No WebGL: nothing, and the page is as it was.
   Loaded on its own (next/dynamic), so three.js never holds up the page.
   ========================================================= */

const DEG = Math.PI / 180;
const START_YAW = 112 * DEG;
const TURN_PER_SECOND = 6 * DEG;
const ZOOM_MS = 460;

export default function HeroGlobe() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const hero = canvas?.closest<HTMLElement>("[data-hero]");
    if (!canvas || !hero || typeof IntersectionObserver !== "function" || typeof ResizeObserver !== "function") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const phone = window.innerWidth < 700;
    let globe: FibreGlobe | null = null;
    try {
      globe = createFibreGlobe(canvas, phone ? 1800 : 4200);
    } catch {
      globe = null;
    }
    if (!globe) return;
    const scene = globe;
    hero.setAttribute("data-hero-globe", "");
    const card = hero.querySelector<HTMLElement>("[data-journey='keep']");
    const word = hero.querySelector<HTMLElement>("[data-title-word]");

    let layout: GlobeLayout | null = null;
    let laidOut = "";
    const place = () => {
      const box = hero.getBoundingClientRect();
      const title = hero.querySelector("h1")?.getBoundingClientRect();
      const copy = hero.querySelector("h1")?.parentElement?.getBoundingClientRect();
      const cardBox = card?.getBoundingClientRect();
      if (!title || !copy || !box.width) return;
      const wide = box.width >= 900;
      const radius = wide ? Math.min(250, Math.max(160, box.width * 0.19)) : Math.min(190, box.width * 0.36);
      // The canvas spans the whole window across and reaches up past the
      // hero's top, so neither the dial nor a fibre in flight is cut.
      const side = box.left;
      const width = document.documentElement.clientWidth;
      const cx = side + (wide ? copy.right - box.left - radius * 0.85 : box.width - radius * 0.6);
      const cyInHero = wide ? title.top - box.top + title.height * 0.4 : title.top - box.top + radius * 0.2;
      const above = Math.max(0, radius * 1.4 - cyInHero);
      const cardTop = cardBox ? cardBox.top - box.top : cyInHero + radius * 2;
      const height = Math.ceil(above + Math.max(cardTop + 60, cyInHero + radius * 1.6));
      // Re-laid only when something has really moved: resizing the canvas
      // clears and reallocates it, a visible hitch.
      const key = [width, height, Math.round(cx), Math.round(cyInHero + above), Math.round(radius), Math.round(cardTop)].join();
      if (key === laidOut) return;
      laidOut = key;
      canvas.style.top = `${-above}px`;
      canvas.style.left = `${-side}px`;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      layout = {
        width,
        height,
        cx,
        cy: cyInHero + above,
        radius,
        cardX: cardBox ? cardBox.left : cx - radius,
        cardY: cardTop + above,
        cardWidth: cardBox ? cardBox.width : radius * 2,
        alpha: wide ? 0.8 : 0.62,
      };
      // 1.5 at most: fine fibres gain little beyond it, and the fill is the cost.
      scene.layout(layout, Math.min(window.devicePixelRatio || 1, 1.5));
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(hero);
    if (card) resize.observe(card);

    const draw = (time: number, arrive: number, look: { x: number; y: number }, bundle: number, zoom: number) => {
      const woven = Math.min(1, arrive / 1.6);
      const spin = (1 - (1 - woven) ** 3) * 70 * DEG;
      scene.frame({
        arrive,
        time,
        yaw: START_YAW - 70 * DEG + spin - time * TURN_PER_SECOND + look.x * 0.35,
        pitch: 0.42 + look.y * 0.2,
        bundle,
        zoom,
      });
    };

    if (reduced) {
      draw(0, 10, { x: 0, y: 0 }, 0, 0);
      return () => {
        resize.disconnect();
        hero.removeAttribute("data-hero-globe");
        scene.dispose();
      };
    }

    const begun = performance.now();
    let frame = 0;
    let awake = true;
    let visible = document.visibilityState !== "hidden";
    let paused = 0;
    let pausedAt = 0;
    const look = { x: 0, y: 0 };
    const aim = { x: 0, y: 0 };
    let bundle = 0;
    let zoomFrom = 0;
    let wordLit = false;

    const scrolled = () => Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.5)));

    const tick = (now: number) => {
      frame = 0;
      const seconds = (now - begun - paused) / 1000;
      look.x += (aim.x - look.x) * 0.06;
      look.y += (aim.y - look.y) * 0.06;
      bundle += (scrolled() - bundle) * 0.12;
      const zoom = zoomFrom ? Math.min(1, (now - zoomFrom) / ZOOM_MS) ** 2 : 0;
      draw(seconds, seconds, look, bundle, zoom);
      if (card) card.toggleAttribute("data-globe-power", bundle > 0.8);
      if (!wordLit && seconds > 1.5 && word) {
        wordLit = true;
        word.animate?.(
          [{ textShadow: "0 0 0 transparent" }, { textShadow: "0 0 18px rgba(102, 204, 255, 0.85)" }, { textShadow: "0 0 0 transparent" }],
          { duration: 1100, easing: "ease-out" },
        );
      }
      if (awake && visible) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      const should = awake && visible;
      if (should && !frame) {
        if (pausedAt) paused += performance.now() - pausedAt;
        pausedAt = 0;
        frame = requestAnimationFrame(tick);
      } else if (!should && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
        pausedAt = performance.now();
      }
    };
    frame = requestAnimationFrame(tick);

    const watch = new IntersectionObserver(([entry]) => {
      awake = entry.isIntersecting;
      wake();
    });
    watch.observe(canvas);
    const onVisibility = () => {
      visible = document.visibilityState !== "hidden";
      wake();
    };
    document.addEventListener("visibilitychange", onVisibility);
    const onPointer = (event: PointerEvent) => {
      if (!layout) return;
      const box = canvas.getBoundingClientRect();
      aim.x = Math.max(-1, Math.min(1, (event.clientX - box.left - layout.cx) / 600));
      aim.y = Math.max(-1, Math.min(1, (event.clientY - box.top - layout.cy) / 500));
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    const onStart = () => {
      zoomFrom = performance.now();
    };
    window.addEventListener("landing-start", onStart);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      watch.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("landing-start", onStart);
      card?.removeAttribute("data-globe-power");
      hero.removeAttribute("data-hero-globe");
      scene.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-globe" aria-hidden="true" />;
}
