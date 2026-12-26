"use client";

import { coveredWhole } from "@/lib/yumi3d/prepareWhenIdle";
import { useEffect, useRef } from "react";

import { HERO_PRINT_MS } from "../heroPrintClock";
import { createCausticLight } from "./causticLight";
import { calfOf, dolphinBodyPoints, dolphinJoin, dolphinMoving, leapEnds, leapMoments, type Leap } from "./dolphin";
import { LENS_OBJECTS, lensObjectPoints } from "./lensObjects";
import { createFishSchool, type Formation, type SchoolFrame } from "./schoolSim";
import { createSplash } from "./splash";
import { createTextMask } from "./textMask";
import { textLines, type Box } from "./textLines";
import { createTilt } from "./tilt";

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

   Since 2026-12-06 (Chi's recording: 手機版目前看不到海豚, and a line of
   fish held beside the language pill), she chose all four:
   - On a phone the dolphins swim in and form on the screen, beside the
     title, before they leap, about 1.4 times the size.
   - A tap on the card's word (its step 2) calls them: part of the school
     leaves the Earth, swims under the card and leaps out of its top edge,
     over the title, and back in (`landing-word-tap`, HeroQuickCard).
   - Reached from inside the app (Back to home, the logo), the page has
     no print, and the dolphin used to stay away; a short one comes now.
   - On the first screen, every 20 s or so, dolphins leap out of the Earth
     over the title and into the card.
   - The fish go round the words' own lines, not their elements' boxes
     (textLines.ts), and a fish whose place is behind a line may go in.
   And, after a film of spinner dolphins (去研究真實海豚動作), they move as
   real ones (dolphin.ts): a mother and her calf; the opening a spinner's
   leap, the others arcs; strokes, countershading and gravity as theirs.
   The card's top edge is the sea's surface, seen edge on: under the card
   is under water. Leaving through it they throw a spray, going back in a
   crown or (on their side) a sheet, with rings, and bubbles rise from the
   word (splash.ts, on its own canvas over the page).

   Since 2026-12-06 (Chi's recording: 魚會卡在 share 那個字, and 要怎麼把
   hero 動畫做的更好), she chose all of these:
   - A dolphin's fish going home after a dive swim under the card to its
     right edge and up the screen's edge to the Earth (`lane`, schoolSim.ts).
     Went straight, they were held against the words above the card and
     piled up for seconds at the plain line's end, "share".
   - Behind a letter of the first screen a fish looks deeper, faint and
     soft, and the light from above fades round the words (textMask.ts);
     on a phone the Earth is smaller and whole, inside the screen.
   - The card's top edge is a living waterline (splash.ts surface): a
     swell, glints, a ripple wherever it is struck; under it the fish are
     darker and waver.
   - The light from above is worked out from the waves (causticLight.ts).
   - Tipping the phone parts the layers (tilt.ts): the near fish with it,
     the far against it, the Earth turning, the light the other way, the
     words floating over it.

   Since 2026-12-13 (Chi: 魚群拼出寫實物品 · 茶杯 → 筆記本 → 盆栽), in the
   Lens's "Focus on one thing" the school is the picture in the viewfinder:
   LensShowcase's frames ask for a thing (`landing-lens-form`), the whole
   school leaps into that frame as one dolphin and bursts into the thing
   (lensObjects.ts; formation 6 + k in schoolSim.ts), and says so
   (`landing-lens-formed`) for the frame's scan to begin. The next frame
   asks, and it leaps there. `landing-lens-off` when the viewfinder goes.

   Still while the tab is hidden. Reduced motion: the school swims to the
   Earth out of sight, and that one picture is drawn, once. No WebGL 2: the
   page as it was, and the word inks without the dolphin.
   ========================================================= */

type Anchor = { type: number; el: HTMLElement | null; earth?: boolean; top: number; left: number; width: number; height: number };

const DEG = Math.PI / 180;
const WAVE_LIMIT = 4;
/** How long the school takes to stream out of the word into the Earth. */
const BURST_MS = 1100;
/** How often, on the first screen, a dolphin leaps out of the Earth. */
const EARTH_DOLPHIN_EVERY_MS = 20000;

/** How much of a mother-and-calf dolphin's share of the school is the calf. */
const CALF_SHARE = 0.33;

/**
 * Dolphins in flight: a mother's leap and her calf's, when they set out,
 * the share of the school they are made of, how its fish join them,
 * whether it is the page's opening (whose dive the journey waits for),
 * whether they leave the sea through the card's top edge, and the water
 * they have thrown so far.
 */
type Flight = {
  leaps: Leap[];
  start: number;
  share: number;
  joinMs: number;
  opening: boolean;
  outOfSea: boolean;
  dived: number;
  moments: ReturnType<typeof leapMoments>[];
  thrown: Set<string>;
  /** Into a frame of the Lens's viewfinder (its slot): no lane home after it. */
  lens?: number;
};

/** A mother's leap and her calf's beside it, and when each leaves the water and goes in. */
function flightOf(mother: Leap, start: number, rest: Pick<Flight, "share" | "joinMs" | "opening" | "outOfSea">): Flight {
  const calf = calfOf(mother);
  // Leaving through the surface, both leave from it.
  const leaps = [mother, rest.outOfSea ? { ...calf, from: { x: calf.from.x, y: mother.from.y } } : calf];
  return { leaps, start, dived: 0, moments: leaps.map(leapMoments), thrown: new Set(), ...rest };
}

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

/** How strongly the stylesheet draws a part of the sea: the light (--landing-caustic) or the school (--landing-fish), 0 to 1; 1 if unsaid. */
function strengthOf(page: Element, token: "--landing-caustic" | "--landing-fish"): number {
  const said = Number.parseFloat(getComputedStyle(page).getPropertyValue(token));
  return Number.isFinite(said) ? Math.min(1, Math.max(0, said)) : 1;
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

  const waterRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // The sea is built after the commit that mounts it, in three parts with
    // a frame between them: the light's renderer, the school's renderer and
    // simulation, then everything measured on the page. As one, they were
    // 410 ms of the landing's opening on a 4×-slowed phone (2026-12-19), the
    // print and the page frozen through them. The journey waits for the
    // dolphin by its attributes, whenever they come.
    let gone = false;
    let timer = 0;
    let stop: (() => void) | void;
    const afterFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => window.setTimeout(resolve, 0)));
    const buildSea = async (): Promise<(() => void) | void> => {
      const own = canvasRef.current;
      const ownLight = lightRef.current;
      const waterCanvas = waterRef.current;
      const page = own?.closest<HTMLElement>("[data-landing-page]");
      const hero = page?.querySelector<HTMLElement>("[data-hero]");
      if (!own || !ownLight || !waterCanvas || !page || !hero || typeof ResizeObserver !== "function") return;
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
      // Both stand back so the words read (Chi, 2026-12-25: 最好讀的), the
      // light most on Yumi Cosmic's night, where its lines are the brightest.
      const causticStrength = strengthOf(page, "--landing-caustic");
      const fishStrength = strengthOf(page, "--landing-fish");
      // The first screen's words as a soft picture, for the fish behind them
      // and the light round them.
      const words = createTextMask(document);
      const tilt = reduced ? null : createTilt(window);
      // Gone between two parts: what was made so far, undone.
      const abandon = (made?: { dispose(): void } | null) => {
        made?.dispose();
        light?.dispose();
        tilt?.dispose();
        if (frameEl) {
          canvas.remove();
          lightCanvas.remove();
          own.style.display = "";
          ownLight.style.display = "";
        }
      };
      await afterFrame();
      if (gone) return abandon();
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

      // At the top of the page the school comes in as a dolphin: with the
      // print, the page's opening, whose dive the journey waits for; without
      // it (reached from inside the app), a short one.
      const word = hero.querySelector<HTMLElement>("[data-journey-word]");
      const printing = page.getAttribute("data-hero-journey") === "print";
      const show = !reduced && !!word && window.scrollY < 40;

      const title = hero.querySelector("h1");
      // The sea's surface: the card's top edge, seen edge on (view px).
      const card = word?.closest("section") ?? word;
      const surface = () => (card ? card.getBoundingClientRect().top + offset.y : undefined);
      const side = frameEl ? (view.width - offset.width) / 2 : 0;
      const beside = !!frameEl && side >= 240;
      let arrival: Leap | null = null;
      if (show && word && title) {
        const t = title.getBoundingClientRect();
        const w = word.getBoundingClientRect();
        const to = { x: w.left + w.width / 2 + offset.x, y: w.top + w.height / 2 + offset.y };
        // A spinner's leap, two turns and a quarter; one, the short one.
        const spins = printing ? 2 : 1;
        // The leap waits for the print to have passed the title.
        const printLeft = (() => {
          const elapsed = printing ? printElapsed(page) : null;
          return elapsed === null ? 0 : HERO_PRINT_MS - elapsed - 250;
        })();
        if (beside) {
          arrival = {
            from: { x: offset.x + offset.width + side * 0.42, y: t.top + t.height * 0.5 + offset.y },
            to,
            rise: 170,
            length: Math.min(360, side * 0.95),
            gather: printing ? Math.max(1000, printLeft) : 700,
            leap: printing ? 1300 : 1200,
            spins,
            surface: surface(),
          };
        } else {
          // On a phone they form on the screen, beside the title, big
          // enough to be seen (Chi, 2026-12-06).
          const width = frameEl ? offset.width : view.width;
          const length = Math.min(width * 0.85, 340);
          arrival = {
            from: { x: offset.x + width - length * 0.3, y: t.top + t.height * 0.55 + offset.y },
            to,
            rise: 130,
            length,
            gather: printing ? Math.max(1600, printLeft) : 800,
            leap: printing ? 1800 : 1300,
            approach: printing ? 150 : 110,
            spins,
            surface: surface(),
          };
        }
      }

      const fishSide = wide ? 80 : 56;
      let school;
      try {
        school = createFishSchool(canvas, fishSide, view, {
          caustics: !!light,
          shape: dolphinBodyPoints(fishSide ** 2),
          enter: arrival
            ? beside
              ? { x: arrival.from.x + 260, y: arrival.from.y + 40, spreadX: 280, spreadY: 260, vx: -520, vy: -30 }
              : { x: arrival.from.x + arrival.length * 0.3 + 170, y: arrival.from.y + 120, spreadX: 200, spreadY: 220, vx: -460, vy: -160 }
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
      await afterFrame();
      if (gone) return abandon(school);
      const fish = school;
      hero.setAttribute("data-hero-globe", "");
      canvas.setAttribute("data-live", "");
      if (light) lightCanvas.setAttribute("data-live", "");
      // The journey (HeroJourney.tsx) reads these, whichever of the two
      // starts first: whether a dolphin is coming and when (this page's
      // performance.now()) it is due in the word.
      // The dolphin's own clock starts now.
      const setOut = performance.now();
      let flight: Flight | null = arrival ? flightOf(arrival, setOut, { share: 1, joinMs: 0, opening: printing, outOfSea: false }) : null;
      // When the last dolphin was done, for the Earth's own.
      let lastFlight = setOut;
      if (flight?.opening) {
        page.setAttribute("data-dolphin-due", String(Math.round(setOut + leapEnds(flight.leaps[0]))));
        page.setAttribute("data-dolphin", "swim");
      } else {
        page.setAttribute("data-dolphin", "none");
      }
      const ratio = () => Math.min(host.devicePixelRatio || 1, 1.5);
      fish.resize(view.width, view.height, ratio());
      light?.resize(view.width, view.height);
      // The water they throw, over the page (its own px, not the sea's).
      const water = createSplash(waterCanvas);
      const sizeWater = () => water?.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio || 1, 2));
      sizeWater();
      let wet = false;

      // In the shell: the page's ground goes clear for the sea, once the sea is drawn.
      const html = document.documentElement;
      const clearGround = () => {
        if (!frameEl) return;
        // The page's ground: the paper by day, the night in Yumi Cosmic.
        const ground = getComputedStyle(page).getPropertyValue("--landing-ground").trim() || "#e9eef4";
        html.setAttribute("data-frame-ground", ground);
        frameEl.ownerDocument.body.style.backgroundColor = ground;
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

      // The first screen's words, which the fish swim round, line by line
      // (page coordinates): the language chip, the eyebrow, the title and
      // the plain line's steps.
      const keepGroups = [
        [hero.querySelector<HTMLElement>("[data-journey='lead-chip']")],
        [hero.querySelector<HTMLElement>("[data-journey='lead-eyebrow']")],
        [title],
        Array.from(hero.querySelectorAll<HTMLElement>("[data-journey-step]")),
      ]
        .map((group) => group.filter((el): el is HTMLElement => !!el))
        .filter((group) => group.length > 0);
      // The words the fish fade behind: the eyebrow, the title and the plain line.
      const lettered = [
        hero.querySelector<HTMLElement>("[data-journey='lead-eyebrow']"),
        title,
        hero.querySelector<HTMLElement>("[data-journey-line]"),
      ].filter((el): el is HTMLElement => !!el);
      let keepBoxes: Box[] = [];
      let keptAt = 0;
      const measureKeep = () => {
        const scrollY = window.scrollY;
        keptAt = performance.now();
        keepBoxes = keepGroups.flatMap((group) => textLines(group)).map(([x, y, w, h]): Box => [x, y + scrollY, w, h]);
        words.update(lettered);
      };

      const measure = () => {
        const scrollY = window.scrollY;
        readOffset();
        view.width = host.innerWidth;
        view.height = host.innerHeight;
        fish.resize(view.width, view.height, ratio());
        light?.resize(view.width, view.height);
        sizeWater();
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
              // At the screen's right edge, whole (Chi, 2026-12-06: 地球整顆),
              // its top clear of the eyebrow; the title's letters over it
              // are kept clear by the fish behind them fading.
              const width = frameEl ? offset.width : view.width;
              const radius = Math.min(120, width * 0.29);
              const cx = width - radius - 10;
              const clear = (eyebrow ? eyebrow.bottom : titleBox.top) + 8;
              const cy = Math.max(titleBox.top + radius * 0.2, clear + radius) + scrollY;
              Object.assign(anchor, { left: cx - radius, top: cy - radius, width: radius * 2, height: radius * 2 });
            }
          } else {
            const box = anchor.el.getBoundingClientRect();
            Object.assign(anchor, { left: box.left, top: box.top + scrollY, width: box.width, height: box.height });
          }
        }
        measureKeep();
      };
      measure();
      const resize = new ResizeObserver(measure);
      resize.observe(page);
      window.addEventListener("resize", measure);
      if (frameEl) host.addEventListener("resize", measure);

      // The thing in the Lens's viewfinder, once one is asked for: which
      // frame and which thing, and when to say it is made.
      let lens: { slot: number; kind: number; el: HTMLElement } | null = null;
      let lensDue: { slot: number; at: number } | null = null;
      let objectsMade = false;
      const lensIndex = anchors.findIndex((anchor) => anchor.type === 4);
      // Which two formations the school was between last frame.
      const where = { i: 0, mix: 0 };

      const formationAt = (anchor: Anchor, scrollY: number): Formation => {
        if (anchor.type === 4 && lens?.el.isConnected) {
          // The frame moves with the page: read where it is now.
          const box = lens.el.getBoundingClientRect();
          return { type: 6 + lens.kind, rect: [box.left + offset.x, box.top + offset.y, box.width, box.height] };
        }
        return { type: anchor.type, rect: [anchor.left + offset.x, anchor.top - scrollY + offset.y, anchor.width, anchor.height] };
      };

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

      // The fish of the last dolphin that dived, going home by the lane, and
      // until when (none of it while a dolphin is out of the water).
      let homeward: { share: number; until: number } | null = null;
      const HOMEWARD_MS = 4500;
      const laneNow = (scrollY: number) => {
        if (!card || !homeward) return undefined;
        const edge = card.getBoundingClientRect();
        const columnRight = frameEl ? offset.width : view.width;
        const sideNow = frameEl ? (view.width - offset.width) / 2 : 0;
        const earth = formationAt(anchors[0], scrollY).rect;
        // Beside the column on a computer, the Earth is out in the sea: up beside the column.
        const besideNow = !!frameEl && sideNow >= 240;
        const x = besideNow ? offset.x + offset.width + 36 : offset.x + edge.right + Math.max(5, (columnRight - edge.right) / 2);
        // The words over the card: below their top, a fish goes under first.
        const line = hero.querySelector<HTMLElement>("[data-journey-line]")?.getBoundingClientRect();
        const floor = (line && line.height > 0 ? Math.min(line.top, edge.top) : edge.top) + offset.y - 12;
        return { x, surface: edge.top + offset.y, top: earth[1] + earth[3] * (besideNow ? 0.5 : 0.62), floor, share: homeward.share };
      };

      const dive = (going: Flight, now: number) => {
        if (going.dived) return;
        going.dived = now;
        // Into a frame of the Lens, it bursts into the thing where it is.
        homeward = going.lens === undefined ? { share: going.share, until: Infinity } : null;
        const mother = going.leaps[0];
        wave(mother.to.x, mother.to.y, 1.5);
        if (!going.opening) return;
        page.setAttribute("data-dolphin", "in");
        window.dispatchEvent(new CustomEvent("landing-dolphin", { detail: { phase: "dive" } }));
      };
      const land = (going: Flight, now: number) => {
        flight = null;
        lastFlight = now;
        if (homeward) homeward.until = now + HOMEWARD_MS;
        // Its fish are at their places a moment after the burst.
        if (going.lens !== undefined && lens?.slot === going.lens) lensDue = { slot: going.lens, at: now + 450 };
        if (going.opening) page.setAttribute("data-dolphin", "done");
      };

      // Dolphins out of part of the school, a mother and her calf, leaping
      // arcs: called by a tap on the card's word, or out of the Earth now and
      // then. Not while others are out.
      const call = (kind: "word" | "earth") => {
        if (flight || reduced || !word || !title || !card) return;
        const now = performance.now();
        // A new dolphin takes its fish from wherever they are.
        homeward = null;
        const w = word.getBoundingClientRect();
        const to = { x: w.left + w.width / 2 + offset.x, y: w.top + w.height / 2 + offset.y };
        const width = frameEl ? offset.width : view.width;
        const edge = card.getBoundingClientRect();
        const sea = edge.top + offset.y;
        if (kind === "word") {
          // The card is opaque and the school is behind the page: under the
          // card is under water. They swim in under it, leave the water
          // through its top edge by its corner, leap over the title's last
          // lines and go back in, into the word.
          const length = Math.min(width * 0.6, 260);
          const from = { x: edge.right - length * 0.3 + offset.x, y: sea };
          const leap: Leap = { from, to, rise: 170, length, gather: 1300, leap: 1500, approach: 110, surface: sea };
          flight = flightOf(leap, now, { share: 0.45, joinMs: 400, opening: false, outOfSea: true });
          return;
        }
        // Out of the Earth, over the title, into the sea by the card's near corner.
        const earth = formationAt(anchors[0], window.scrollY).rect;
        const radius = Math.min(earth[2], earth[3]) / 2;
        const from = { x: earth[0] + radius - radius * 0.2, y: earth[1] + radius + radius * 0.1 };
        const into = { x: edge.left + 78 + offset.x, y: sea + 44 };
        const leap: Leap = { from, to: into, rise: 150, length: Math.min(width * 0.5, 230), gather: 1100, leap: 1700, surface: sea };
        flight = flightOf(leap, now, { share: 0.45, joinMs: 700, opening: false, outOfSea: false });
      };
      // The water each dolphin throws, once each, as its moment comes.
      const throwWater = (going: Flight, elapsed: number, now: number) => {
        const once = (key: string, when: number, act: () => void) => {
          if (elapsed < when || going.thrown.has(key)) return;
          going.thrown.add(key);
          wet = true;
          act();
        };
        // The water is drawn in the page's own px.
        const local = (p: { x: number; y: number }) => ({ x: p.x - offset.x, y: p.y - offset.y });
        going.leaps.forEach((leap, i) => {
          const m = going.moments[i];
          if (going.outOfSea) once(`out${i}`, m.out, () => water?.leave(now, local(leap.from), m.leaving, leap.length, m.gravity));
          else if (i === 0 && !going.opening) once("flash", m.out, () => wave(leap.from.x, leap.from.y, 1.2));
          const through = m.through;
          if (through && leap.surface !== undefined) {
            const at = local({ x: through.x, y: leap.surface });
            once(`in${i}`, through.at, () => water?.enter(now, at, through.velocity, leap.length, m.gravity, (leap.spins ?? 0) > 0));
          }
        });
        const mother = going.leaps[0];
        if (mother.surface !== undefined) {
          const sea = mother.surface - offset.y;
          once("sink", going.moments[0].in, () => water?.sink(now, local(mother.to), sea, mother.length));
        }
      };
      const onWordTap = () => call("word");
      window.addEventListener("landing-word-tap", onWordTap);

      // A frame of the Lens's viewfinder asks for its thing.
      const centreOf = (el: Element) => {
        const box = el.getBoundingClientRect();
        return { x: box.left + box.width / 2 + offset.x, y: box.top + box.height / 2 + offset.y, width: box.width };
      };
      const onLensForm = (event: Event) => {
        const detail = (event as CustomEvent<{ slot: number; kind: number }>).detail;
        const finder = page.querySelector<HTMLElement>("[data-lens-viewfinder]");
        const el = finder?.querySelector<HTMLElement>(`[data-slot="${detail?.slot}"]`);
        if (!detail || !finder || !el || detail.kind < 0 || detail.kind >= LENS_OBJECTS.length) return;
        if (!objectsMade) {
          objectsMade = true;
          fish.setObjects(LENS_OBJECTS.map((_, kind) => lensObjectPoints(kind, fishSide * fishSide)));
        }
        const before = lens;
        lens = { slot: detail.slot, kind: detail.kind, el };
        const now = performance.now();
        // Is the school here, in the Lens, to leap?
        const here = lensIndex >= 0 && ((where.i === lensIndex && where.mix < 0.5) || (where.i + 1 === lensIndex && where.mix > 0.5));
        if (!here || flight || before?.slot === detail.slot) {
          // It streams there instead, or is there already.
          if (before?.slot === detail.slot) {
            const at = centreOf(el);
            wave(at.x, at.y, 0.8);
          }
          lensDue = { slot: detail.slot, at: now + (before?.slot === detail.slot ? 700 : 1800) };
          return;
        }
        const to = centreOf(el);
        // From the frame it was in, or from the viewfinder's lower left, where the sweep came in.
        const box = finder.getBoundingClientRect();
        const from = before?.el.isConnected ? centreOf(before.el) : { x: box.left + offset.x + 24, y: box.top + box.height * 0.8 + offset.y, width: 0 };
        const leap: Leap = { from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, rise: 64, length: Math.max(72, Math.min(130, to.width * 1.05)), gather: 650, leap: 850, approach: 36 };
        flight = { ...flightOf(leap, now, { share: 1, joinMs: 300, opening: false, outOfSea: false }), lens: detail.slot };
        homeward = null;
        lensDue = null;
      };
      const onLensOff = () => {
        lens = null;
        lensDue = null;
      };
      window.addEventListener("landing-lens-form", onLensForm);
      window.addEventListener("landing-lens-off", onLensOff);

      // The layers over and under the school, parted by the tilt: the light
      // underneath the other way, the words a little over it all, the card
      // (the surface, nearest) most. The words only once the first screen
      // has arrived: the print draws them where they lie.
      const near = [
        { el: hero.querySelector<HTMLElement>("[data-journey='lead-eyebrow']"), depth: 2 },
        { el: title as HTMLElement | null, depth: 2.5 },
        { el: hero.querySelector<HTMLElement>("[data-journey-line]"), depth: 2.5 },
        { el: hero.querySelector<HTMLElement>("[data-journey='keep']"), depth: 4 },
      ].filter((layer): layer is { el: HTMLElement; depth: number } => !!layer.el);
      let leaned = { x: 0, y: 0 };
      const lean3d = (lean: { x: number; y: number }) => {
        if (Math.abs(lean.x - leaned.x) < 0.004 && Math.abs(lean.y - leaned.y) < 0.004) return;
        leaned = { x: lean.x, y: lean.y };
        lightCanvas.style.transform = `translate3d(${(-lean.x * 7).toFixed(2)}px, ${(-lean.y * 7).toFixed(2)}px, 0) scale(1.03)`;
        const arrived = page.querySelector("[data-hero-life]") !== null || page.hasAttribute("data-hero-life");
        for (const layer of near) {
          layer.el.style.transform = arrived && window.scrollY < view.height ? `translate3d(${(lean.x * layer.depth).toFixed(2)}px, ${(lean.y * layer.depth).toFixed(2)}px, 0)` : "";
        }
      };

      const draw = (time: number, dt: number, alpha: number) => {
        const scrollY = window.scrollY;
        scrollSpeed = scrollSpeed * 0.8 + ((scrollY - lastScrollY) / Math.max(dt, 1e-3)) * 0.2;
        lastScrollY = scrollY;
        // Which two formations the school is between, by the middle of the screen.
        const middle = scrollY + window.innerHeight * 0.45;
        let i = 0;
        while (i < anchors.length - 1 && anchors[i + 1].top + anchors[i + 1].height / 2 < middle) i += 1;
        const a = formationAt(anchors[i], scrollY);
        const b = formationAt(anchors[Math.min(i + 1, anchors.length - 1)], scrollY);
        const from = anchors[i].top + anchors[i].height / 2;
        const to = anchors[Math.min(i + 1, anchors.length - 1)].top + anchors[Math.min(i + 1, anchors.length - 1)].height / 2;
        const raw = i === Math.min(i + 1, anchors.length - 1) ? 0 : Math.max(0, Math.min(1, (middle - from) / Math.max(1, to - from)));
        const mix = raw * raw * (3 - 2 * raw);
        where.i = i;
        where.mix = mix;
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

        // On the first screen, now and then, a dolphin out of the Earth.
        if (!flight && i === 0 && mix < 0.05 && now - lastFlight > EARTH_DOLPHIN_EVERY_MS) call("earth");
        // The words' lines move as the title's word changes language.
        if (scrollY < view.height && now - keptAt > 1000) measureKeep();

        // The dolphins, then the burst out of the word back to their places.
        let pose: SchoolFrame["dolphin"];
        const going = flight;
        if (going) {
          const elapsed = now - going.start;
          const moving = going.leaps.map((leap) => dolphinMoving(leap, elapsed));
          const phase = moving[0].phase;
          if (phase === "in") dive(going, now);
          throwWater(going, elapsed, now);
          const join = dolphinJoin(going.leaps[0], elapsed, going.joinMs, BURST_MS);
          if (phase === "in" && join <= 0) land(going, now);
          else pose = { share: going.share, join, calf: CALF_SHARE, bodies: moving.map((m) => ({ ...m.pose, ...m.motion })) };
        }
        if (homeward && now > homeward.until) homeward = null;
        if (lensDue && now >= lensDue.at) {
          const slot = lensDue.slot;
          lensDue = null;
          window.dispatchEvent(new CustomEvent("landing-lens-formed", { detail: { slot } }));
        }
        // The sea's surface: the card's top edge, while it is on the screen.
        const edgeNow = card && scrollY < view.height * 1.5 ? card.getBoundingClientRect() : null;
        const seaY = edgeNow ? edgeNow.top + offset.y : null;
        const seaOn = seaY === null ? 0 : Math.max(0, Math.min(1, (seaY + 60) / 120)) * Math.max(0, Math.min(1, (view.height - seaY) / 60));
        water?.surface(seaY === null ? null : seaY - offset.y, seaOn);
        if (wet || seaOn > 0) wet = (water?.frame(now) ?? false) || seaOn > 0;
        // How far the phone is tipped, and the layers parting with it.
        const lean = tilt?.read(now) ?? { x: 0, y: 0 };
        lean3d(lean);
        const wordsRect: [number, number, number, number] = [words.rect[0] + offset.x, words.rect[1] - scrollY + offset.y, words.rect[2], words.rect[3]];
        const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        fish.frame({
          time,
          dt,
          a,
          b,
          mix,
          yaw: 112 * DEG - time * 0.1 + look.x * 0.5 + lean.x * 0.32,
          pitch: 0.42 + look.y * 0.25 + lean.y * 0.18,
          pointer: { x: pointer.x, y: pointer.y, vx: pointer.vx, vy: pointer.vy, on: pointer.on, idle: pointer.idle },
          waves,
          scroll: scrollSpeed,
          alpha,
          strength: fishStrength,
          dolphin: pose,
          keepOut: keepBoxes.slice(0, 12).map(([x, y, w, h]): Box => [x + offset.x, y - scrollY + offset.y, w, h]),
          words: { canvas: words.canvas, rect: wordsRect, version: words.version },
          surface: seaY === null ? undefined : { y: seaY, on: seaOn },
          tilt: lean,
          lane: homeward ? laneNow(scrollY) : undefined,
        });
        light?.mask(words.canvas, wordsRect, words.version);
        light?.frame(time, Math.min(1, scrollY / scrollable), Math.min(1, alpha * 1.2) * causticStrength);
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
        window.removeEventListener("landing-word-tap", onWordTap);
        window.removeEventListener("landing-lens-form", onLensForm);
        window.removeEventListener("landing-lens-off", onLensOff);
        page.removeAttribute("data-lens-school");
        water?.clear();
        tilt?.dispose();
        lightCanvas.style.transform = "";
        for (const layer of near) layer.el.style.transform = "";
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

      // The Lens's frames may ask the school for their things.
      page.setAttribute("data-lens-school", "");
      let last = performance.now();
      let visible = document.visibilityState !== "hidden";
      let first = true;
      const tick = (now: number) => {
        frame = 0;
        const dt = (now - last) / 1000;
        last = now;
        // A pet's evolution over the whole page has the phone to itself.
        if (coveredWhole()) {
          if (visible) frame = requestAnimationFrame(tick);
          return;
        }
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
          // Back to the tab: not a dolphin at once.
          lastFlight = Math.max(lastFlight, last - EARTH_DOLPHIN_EVERY_MS + 4000);
          frame = requestAnimationFrame(tick);
        }
      };
      document.addEventListener("visibilitychange", onVisibility);

      return () => {
        document.removeEventListener("visibilitychange", onVisibility);
        teardown();
      };
    };
    const frameId = requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        if (gone) return;
        void buildSea().then((made) => {
          if (made && gone) made();
          else stop = made;
        });
      }, 0);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(timer);
      stop?.();
    };
  }, []);

  return (
    <>
      <canvas ref={lightRef} className="fish-school" data-caustic-light="" aria-hidden="true" />
      <canvas ref={canvasRef} className="fish-school" aria-hidden="true" />
      <canvas ref={waterRef} className="fish-water" aria-hidden="true" />
    </>
  );
}
