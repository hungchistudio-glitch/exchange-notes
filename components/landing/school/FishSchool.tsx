"use client";

import { useEffect, useRef } from "react";

import { HERO_PRINT_MS } from "../heroPrintClock";
import { createCausticLight } from "./causticLight";
import { dolphinAt, dolphinPoints, leapEnds, type Leap } from "./dolphin";
import { createFishSchool, type Formation, type SchoolFrame } from "./schoolSim";

/* =========================================================
   The landing's school of fish of light, from the first screen to the
   last (Chi, 2026-12-01). Swimming is schoolSim.ts; this says where.

   One canvas fixed behind the whole landing. Each part of the page has a
   formation, and the school moves from one to the next as the page
   scrolls, each fish leaving at its own moment, so it streams:

   | part        | formation                                        |
   |-------------|--------------------------------------------------|
   | first screen| the Earth, beside the title, continents thickest |
   | Keep        | round the note, all one way                      |
   | Exchange    | a stream across the card, You → Mia along the top|
   | Yumi        | a mill round her                                  |
   | Lens        | sweeping across the viewfinder                    |
   | closing     | a ball round the mark                             |

   The finger (or pointer) is a sea lion: the school parts round it and
   closes behind; a press sends a flash wave out across it; a finger at
   rest a moment draws the fish near it to circle it. Scrolling is a
   current: the faster, the further they are carried.

   Since 2026-12-05 (Chi chose all four: 魚群化成海豚, 深海焦散光, 步驟聲納,
   and the sea on a computer):
   - On a first visit the school arrives as a dolphin: it gathers off the
     screen's edge into one (dolphin.ts), leaps over the title once the
     print has passed it and dives into the card's word, then bursts out
     of it as a splash and swims on to make the Earth. The page's journey
     waits for the dive (`landing-dolphin`, HeroJourney.tsx) to cut the
     word into ink.
   - Light from above, a drifting net of caustics with shafts, lies under
     the fish on its own canvas and lights those swimming through it
     (causticLight.ts).
   - Each step of the plain line, as it lights, sends a sonar ping across
     the school (`landing-sonar`).
   - Crossing the screen, the fish go round the first screen's words, and
     the Earth leaves the eyebrow clear.
   - On a computer the page is a phone's column down the middle of the
     screen (lib/frame/phoneFrame.ts), and the school's canvas, inside it,
     was cut off at its edge. There the sea is drawn in the shell instead,
     behind the column across the whole window, and the Earth swims
     beside the column. The page's ground goes clear so the sea shows
     through it (html[data-frame-sea]); the shell's ground is the page's
     paper (data-frame-ground, FrameBridge).

   Still while the tab is hidden. Reduced motion: the school swims to the
   Earth out of sight, and that one picture is drawn, once. No WebGL 2: the
   page as it was, and the word inks without the dolphin.
   ========================================================= */

type Anchor = { type: number; el: HTMLElement | null; earth?: boolean; top: number; left: number; width: number; height: number };

const DEG = Math.PI / 180;
const WAVE_LIMIT = 4;
/** How long the school takes to stream out of the word into the Earth. */
const BURST_MS = 1100;

/** The shell's iframe this page is shown in on a computer, if it is (app/phone-frame). */
function shellFrame(): HTMLIFrameElement | null {
  if (window.parent === window) return null;
  try {
    const frame = window.parent.document.getElementById("page");
    if (frame && frame.tagName === "IFRAME" && (frame as HTMLIFrameElement).contentWindow === window) return frame as HTMLIFrameElement;
  } catch {
    // Another site's frame: not ours.
  }
  return null;
}

/** How far the stylesheet's print has run (LandingPage.module.css), ms, or null if it is not printing. */
function printElapsed(page: HTMLElement): number | null {
  const head = page.querySelector<HTMLElement>("[data-hero-head]");
  const run = head?.getAnimations?.()[0];
  const time = run?.currentTime;
  return typeof time === "number" ? time : null;
}

export default function FishSchool() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const lightRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const own = canvasRef.current;
    const ownLight = lightRef.current;
    const page = own?.closest<HTMLElement>("[data-landing-page]");
    const hero = page?.querySelector<HTMLElement>("[data-hero]");
    if (!own || !ownLight || !page || !hero || typeof ResizeObserver !== "function") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    // Where the sea is drawn: the page's own canvas, or, in the shell, one
    // behind the whole window.
    const frameEl = shellFrame();
    const host = frameEl ? window.parent : window;
    let canvas = own;
    let lightCanvas = ownLight;
    if (frameEl) {
      const make = () => {
        const made = frameEl.ownerDocument.createElement("canvas");
        made.setAttribute("aria-hidden", "true");
        made.setAttribute("data-frame-sea", "");
        made.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:-1;pointer-events:none;opacity:0;transition:opacity 700ms ease;";
        return made;
      };
      canvas = make();
      lightCanvas = make();
      // The light first, so the fish are drawn over it.
      frameEl.ownerDocument.body.prepend(lightCanvas, canvas);
      own.style.display = "none";
      ownLight.style.display = "none";
    }
    const light = createCausticLight(lightCanvas);
    const offset = { x: 0, y: 0, width: window.innerWidth };
    const readOffset = () => {
      if (!frameEl) return;
      const box = frameEl.getBoundingClientRect();
      offset.x = box.left + frameEl.clientLeft;
      offset.y = box.top + frameEl.clientTop;
      offset.width = box.width;
    };
    readOffset();
    const view = { width: host.innerWidth, height: host.innerHeight };
    const wide = view.width >= 700;

    // A first visit at the top of the page brings the school in as a dolphin.
    const word = hero.querySelector<HTMLElement>("[data-journey-word]");
    const printing = page.getAttribute("data-hero-journey") === "print";
    const show = !reduced && printing && !!word && window.scrollY < 40;

    const title = hero.querySelector("h1");
    const side = frameEl ? (view.width - offset.width) / 2 : 0;
    const beside = !!frameEl && side >= 240;
    let leap: Leap | null = null;
    if (show && word && title) {
      const t = title.getBoundingClientRect();
      const w = word.getBoundingClientRect();
      const to = { x: w.left + w.width / 2 + offset.x, y: w.top + w.height / 2 + offset.y };
      const from = beside
        ? { x: offset.x + offset.width + side * 0.42, y: t.top + t.height * 0.5 + offset.y }
        : { x: view.width + 24, y: t.top + t.height * 0.55 };
      leap = {
        from,
        to,
        rise: beside ? 170 : 150,
        length: beside ? Math.min(360, side * 0.95) : view.width * 0.62,
        // The leap waits for the print to have passed the title.
        gather: Math.max(1000, (() => {
          const elapsed = printElapsed(page);
          return elapsed === null ? 0 : HERO_PRINT_MS - elapsed - 250;
        })()),
        leap: beside ? 1300 : 1100,
      };
    }

    let school;
    try {
      school = createFishSchool(canvas, wide ? 80 : 56, view, {
        caustics: !!light,
        shape: leap ? dolphinPoints((wide ? 80 : 56) ** 2) : undefined,
        enter: leap
          ? {
              x: leap.from.x + (beside ? 260 : 300),
              y: leap.from.y + 40,
              spreadX: beside ? 280 : 260,
              spreadY: beside ? 260 : 220,
              vx: beside ? -520 : -440,
              vy: -30,
            }
          : undefined,
      });
    } catch {
      school = null;
    }
    if (!school) {
      light?.dispose();
      if (frameEl) {
        canvas.remove();
        lightCanvas.remove();
        own.style.display = "";
        ownLight.style.display = "";
      }
      // No dolphin will come: the journey inks the word without waiting.
      page.setAttribute("data-dolphin", "none");
      return () => page.removeAttribute("data-dolphin");
    }
    const fish = school;
    hero.setAttribute("data-hero-globe", "");
    canvas.setAttribute("data-live", "");
    if (light) lightCanvas.setAttribute("data-live", "");
    // The journey (HeroJourney.tsx) reads these, whichever of the two
    // starts first: whether a dolphin is coming and when (this page's
    // performance.now()) it is due in the word.
    // The dolphin's own clock starts now.
    const showFrom = performance.now();
    if (leap) {
      page.setAttribute("data-dolphin-due", String(Math.round(performance.now() + leapEnds(leap))));
      page.setAttribute("data-dolphin", "swim");
    } else {
      page.setAttribute("data-dolphin", "none");
    }
    const ratio = () => Math.min(host.devicePixelRatio || 1, 1.5);
    fish.resize(view.width, view.height, ratio());
    light?.resize(view.width, view.height);

    // In the shell: the page's ground goes clear for the sea, once the sea is drawn.
    const html = document.documentElement;
    const clearGround = () => {
      if (!frameEl) return;
      const paper = getComputedStyle(page).getPropertyValue("--landing-paper").trim() || "#e9eef4";
      html.setAttribute("data-frame-ground", paper);
      frameEl.ownerDocument.body.style.backgroundColor = paper;
      html.setAttribute("data-frame-sea", "");
      canvas.style.opacity = "1";
      lightCanvas.style.opacity = "1";
    };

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

    // The first screen's words, which the fish swim round (page coordinates).
    const keepEls = [
      hero.querySelector<HTMLElement>("[data-journey='lead-chip']"),
      hero.querySelector<HTMLElement>("[data-journey='lead-eyebrow']"),
      title,
      hero.querySelector<HTMLElement>("[data-journey-step]")?.parentElement ?? null,
    ].filter((el): el is HTMLElement => !!el);
    let keepBoxes: Array<[number, number, number, number]> = [];

    const measure = () => {
      const scrollY = window.scrollY;
      readOffset();
      view.width = host.innerWidth;
      view.height = host.innerHeight;
      fish.resize(view.width, view.height, ratio());
      light?.resize(view.width, view.height);
      const sideNow = frameEl ? (view.width - offset.width) / 2 : 0;
      for (const anchor of anchors) {
        if (!anchor.el) continue;
        if (anchor.earth) {
          const titleBox = hero.querySelector("h1")?.getBoundingClientRect();
          const eyebrow = hero.querySelector("[data-journey='lead-eyebrow']")?.getBoundingClientRect();
          if (!titleBox) continue;
          if (frameEl && sideNow >= 240) {
            // Beside the column, whole, level with the title.
            const radius = Math.min(250, sideNow * 0.4, view.height * 0.3);
            const cx = offset.width + sideNow * 0.5;
            const cy = titleBox.top + titleBox.height * 0.45 + scrollY;
            Object.assign(anchor, { left: cx - radius, top: cy - radius, width: radius * 2, height: radius * 2 });
          } else {
            // At the screen's right edge, its top clear of the eyebrow.
            const width = frameEl ? offset.width : view.width;
            const radius = Math.min(150, width * 0.34);
            const cx = width - radius * 0.38;
            const clear = (eyebrow ? eyebrow.bottom : titleBox.top) + 8;
            const cy = Math.max(titleBox.top + radius * 0.2, clear + radius) + scrollY;
            Object.assign(anchor, { left: cx - radius, top: cy - radius, width: radius * 2, height: radius * 2 });
          }
        } else {
          const box = anchor.el.getBoundingClientRect();
          Object.assign(anchor, { left: box.left, top: box.top + scrollY, width: box.width, height: box.height });
        }
      }
      keepBoxes = keepEls.map((el) => {
        const box = el.getBoundingClientRect();
        return [box.left, box.top + scrollY, box.width, box.height];
      });
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(page);
    window.addEventListener("resize", measure);
    if (frameEl) host.addEventListener("resize", measure);

    const formationAt = (anchor: Anchor, scrollY: number): Formation => ({
      type: anchor.type,
      rect: [anchor.left + offset.x, anchor.top - scrollY + offset.y, anchor.width, anchor.height],
    });

    // The finger, in the sea's coordinates.
    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, on: false, idle: false, at: 0, last: 0 };
    const waves: SchoolFrame["waves"] = [];
    const begun = performance.now();
    const clock = () => (performance.now() - begun) / 1000;
    const wave = (x: number, y: number, strength: number) => {
      waves.unshift({ x, y, t: clock(), strength });
      waves.length = Math.min(waves.length, WAVE_LIMIT);
    };
    let lastWave = 0;
    const moveTo = (x: number, y: number) => {
      const now = performance.now();
      const dt = Math.max(8, now - pointer.at) / 1000;
      const vx = (x - pointer.x) / dt;
      const vy = (y - pointer.y) / dt;
      const fresh = !pointer.on;
      pointer.vx = fresh ? 0 : pointer.vx * 0.6 + vx * 0.4;
      pointer.vy = fresh ? 0 : pointer.vy * 0.6 + vy * 0.4;
      pointer.x = x;
      pointer.y = y;
      pointer.on = true;
      pointer.at = now;
      pointer.last = now;
      // A dash through the school sends a flash across it.
      if (Math.hypot(pointer.vx, pointer.vy) > 1400 && now - lastWave > 500) {
        lastWave = now;
        wave(pointer.x, pointer.y, 0.7);
      }
    };
    const onMove = (event: PointerEvent) => moveTo(event.clientX + offset.x, event.clientY + offset.y);
    const onDown = (event: PointerEvent) => {
      onMove(event);
      wave(event.clientX + offset.x, event.clientY + offset.y, 1);
    };
    // Over the sea beside the column, on a computer.
    const onShellMove = (event: PointerEvent) => moveTo(event.clientX, event.clientY);
    const onShellDown = (event: PointerEvent) => {
      onShellMove(event);
      wave(event.clientX, event.clientY, 1);
    };
    const onLeave = () => {
      pointer.on = false;
    };
    const onStart = () => wave(offset.x + (frameEl ? offset.width : view.width) / 2, offset.y + view.height / 2, 1.6);
    const onSonar = (event: Event) => {
      const detail = (event as CustomEvent<{ x: number; y: number }>).detail;
      if (detail) wave(detail.x + offset.x, detail.y + offset.y, 0.9);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("landing-start", onStart);
    window.addEventListener("landing-sonar", onSonar);
    if (frameEl) {
      host.addEventListener("pointermove", onShellMove, { passive: true });
      host.addEventListener("pointerdown", onShellDown, { passive: true });
    }

    let lastScrollY = window.scrollY;
    let scrollSpeed = 0;
    const look = { x: 0, y: 0 };

    let dived = 0;
    const dive = () => {
      if (!leap || dived) return;
      dived = performance.now();
      page.setAttribute("data-dolphin", "in");
      wave(leap.to.x, leap.to.y, 1.5);
      window.dispatchEvent(new CustomEvent("landing-dolphin", { detail: { phase: "dive" } }));
    };

    const draw = (time: number, dt: number, alpha: number) => {
      const scrollY = window.scrollY;
      scrollSpeed = scrollSpeed * 0.8 + ((scrollY - lastScrollY) / Math.max(dt, 1e-3)) * 0.2;
      lastScrollY = scrollY;
      // Which two formations the school is between, by the middle of the screen.
      const middle = scrollY + window.innerHeight * 0.45;
      let i = 0;
      while (i < anchors.length - 1 && anchors[i + 1].top + anchors[i + 1].height / 2 < middle) i += 1;
      let a = formationAt(anchors[i], scrollY);
      let b = formationAt(anchors[Math.min(i + 1, anchors.length - 1)], scrollY);
      const from = anchors[i].top + anchors[i].height / 2;
      const to = anchors[Math.min(i + 1, anchors.length - 1)].top + anchors[Math.min(i + 1, anchors.length - 1)].height / 2;
      const raw = i === Math.min(i + 1, anchors.length - 1) ? 0 : Math.max(0, Math.min(1, (middle - from) / Math.max(1, to - from)));
      let mix = raw * raw * (3 - 2 * raw);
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

      // The dolphin, then the burst out of the word into the Earth.
      let pose: SchoolFrame["dolphin"];
      if (leap) {
        const at = dolphinAt(leap, now - showFrom);
        pose = at.pose;
        const dolphinFormation: Formation = { type: 6, rect: [0, 0, 0, 0] };
        if (at.phase !== "in") {
          a = dolphinFormation;
          b = dolphinFormation;
          mix = 0;
        } else {
          dive();
          const u = Math.min(1, (now - dived) / BURST_MS);
          if (u < 1) {
            a = dolphinFormation;
            b = formationAt(anchors[0], scrollY);
            mix = u * u * (3 - 2 * u);
          } else {
            leap = null;
            page.setAttribute("data-dolphin", "done");
          }
        }
      }
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      fish.frame({
        time,
        dt,
        a,
        b,
        mix,
        yaw: 112 * DEG - time * 0.1 + look.x * 0.5,
        pitch: 0.42 + look.y * 0.25,
        pointer: { x: pointer.x, y: pointer.y, vx: pointer.vx, vy: pointer.vy, on: pointer.on, idle: pointer.idle },
        waves,
        scroll: scrollSpeed,
        alpha,
        dolphin: pose,
        keepOut: keepBoxes.map(([x, y, w, h]) => [x + offset.x, y - scrollY + offset.y, w, h]),
      });
      light?.frame(time, Math.min(1, scrollY / scrollable), Math.min(1, alpha * 1.2));
    };

    let frame = 0;
    const teardown = () => {
      if (frame) cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("landing-start", onStart);
      window.removeEventListener("landing-sonar", onSonar);
      hero.removeAttribute("data-hero-globe");
      page.removeAttribute("data-dolphin");
      page.removeAttribute("data-dolphin-due");
      if (frameEl) {
        host.removeEventListener("resize", measure);
        host.removeEventListener("pointermove", onShellMove);
        host.removeEventListener("pointerdown", onShellDown);
        html.removeAttribute("data-frame-sea");
        html.removeAttribute("data-frame-ground");
        own.style.display = "";
        ownLight.style.display = "";
        // The sea fades as the page that brought it goes.
        const sea = canvas;
        const seaLight = lightCanvas;
        sea.style.opacity = "0";
        seaLight.style.opacity = "0";
        window.setTimeout(() => {
          fish.dispose();
          light?.dispose();
          sea.remove();
          seaLight.remove();
        }, 700);
      } else {
        fish.dispose();
        light?.dispose();
        lightCanvas.removeAttribute("data-live");
      }
    };

    if (reduced) {
      // Swum to the Earth out of sight, then drawn once.
      for (let k = 0; k < 360; k += 1) draw(k / 60, 1 / 60, k === 359 ? 1 : 0);
      clearGround();
      return teardown;
    }

    let last = performance.now();
    let visible = document.visibilityState !== "hidden";
    let first = true;
    const tick = (now: number) => {
      frame = 0;
      const dt = (now - last) / 1000;
      last = now;
      const time = clock();
      draw(time, dt, Math.min(1, time / 0.8));
      if (first) {
        first = false;
        clearGround();
      }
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
      document.removeEventListener("visibilitychange", onVisibility);
      teardown();
    };
  }, []);

  return (
    <>
      <canvas ref={lightRef} className="fish-school" data-caustic-light="" aria-hidden="true" />
      <canvas ref={canvasRef} className="fish-school" aria-hidden="true" />
    </>
  );
}
