"use client";

import { useEffect, useRef } from "react";

import { LANGUAGE_PLACES, moonAt, readerPlaceNow, stripLight, sunAt, type Place } from "../heroEarth";
import { HERO_PRINT_MS } from "../heroPrintClock";
import { createCausticLight, type EarthState } from "./causticLight";
import { calfOf, dolphinBodyPoints, dolphinJoin, dolphinMoving, leapEnds, leapMoments, type Leap } from "./dolphin";
import { createFishSchool, type Formation, type SchoolFrame } from "./schoolSim";
import { forgetSightings, sight } from "./sightings";
import { createSplash } from "./splash";
import { createTextMask } from "./textMask";
import { textLines, type Box } from "./textLines";
import { createTilt } from "./tilt";
import { FLIGHT_MS, createWordFlight, type Arc, type WordFlightRequest } from "./wordFlight";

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

   Since 2026-12-06 (Chi chose all four ways to show the title, each with
   a new turn and a colour of its own):
   - Now and then a strip of the school is read back (sightings.ts), so
     the title's ink lights where a fish swims behind it (titleLight.ts,
     藍眼淚的字).
   - The light under the sea (causticLight.ts) has the islands' contour
     lines round the words, the letters' shadow away from the real sun,
     and the night side of the strip of the Earth the screen stands for
     dimmer (字是島, 此刻的太陽; heroEarth.ts).
   - When the title's word turns into another language (heroLife.ts asks,
     `landing-word-flight`), the Earth turns to where it is spoken, a light
     shows there, and a little school of fish of light swims from it into
     the word, which is cut into its materials as they arrive
     (wordFlight.ts, 一句話從世界那端飛來). When the reader's word comes
     back, the visitor swims home and the Earth lets go.

   Still while the tab is hidden. Reduced motion: the school swims to the
   Earth out of sight, and that one picture is drawn, once. No WebGL 2: the
   page as it was, and the word inks without the dolphin.
   ========================================================= */

type Anchor = { type: number; el: HTMLElement | null; earth?: boolean; top: number; left: number; width: number; height: number };

/** How long the Earth takes to turn to a word's place, ms, and to let go after. */
const TURN_MS = 1100;
const LET_GO_MS = 1600;

/** Where `place` is on the Earth of `rect` turned by `yaw` and tipped by `pitch` (schoolSim.ts earth()). */
export function placeOnEarth(place: Place, yaw: number, pitch: number, rect: [number, number, number, number]) {
  const lat = place.lat * DEG;
  const lon = place.lon * DEG;
  const vx = Math.cos(lat) * Math.sin(lon - yaw);
  const vy = Math.sin(lat);
  const vz = Math.cos(lat) * Math.cos(lon - yaw);
  const y2 = vy * Math.cos(pitch) - vz * Math.sin(pitch);
  const z2 = vy * Math.sin(pitch) + vz * Math.cos(pitch);
  const r = Math.min(rect[2], rect[3]) / 2;
  return { x: rect[0] + rect[2] / 2 + vx * r, y: rect[1] + rect[3] / 2 - y2 * r, front: z2 > 0 };
}

/** The turn from `from` to `to`, radians, the short way round. */
export function shortTurn(from: number, to: number): number {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
}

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

  const flightRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const own = canvasRef.current;
    const ownLight = lightRef.current;
    const waterCanvas = waterRef.current;
    const ownFlight = flightRef.current;
    const page = own?.closest<HTMLElement>("[data-landing-page]");
    const hero = page?.querySelector<HTMLElement>("[data-hero]");
    if (!own || !ownLight || !waterCanvas || !ownFlight || !page || !hero || typeof ResizeObserver !== "function") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    // Where the sea is drawn: the page's own canvas, or, in the shell, one
    // behind the whole window.
    const frameEl = shellFrame();
    const host = frameEl ? window.parent : window;
    let canvas = own;
    let lightCanvas = ownLight;
    let flightCanvas = ownFlight;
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
      // The word's flight from the Earth beside the column into it: over the whole window.
      flightCanvas = frameEl.ownerDocument.createElement("canvas");
      flightCanvas.setAttribute("aria-hidden", "true");
      flightCanvas.setAttribute("data-word-flight", "");
      flightCanvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:10;pointer-events:none;";
      frameEl.ownerDocument.body.append(flightCanvas);
      ownFlight.style.display = "none";
    }
    const light = createCausticLight(lightCanvas);
    // The first screen's words as a soft picture, for the fish behind them
    // and the light round them.
    const words = createTextMask(document);
    const tilt = reduced ? null : createTilt(window);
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

    let school;
    try {
      school = createFishSchool(canvas, wide ? 80 : 56, view, {
        caustics: !!light,
        shape: dolphinBodyPoints((wide ? 80 : 56) ** 2),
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
        flightCanvas.remove();
        own.style.display = "";
        ownLight.style.display = "";
        ownFlight.style.display = "";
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
    const carrier = createWordFlight(flightCanvas);
    const sizeWater = () => {
      water?.resize(window.innerWidth, window.innerHeight, Math.min(window.devicePixelRatio || 1, 2));
      carrier?.resize(view.width, view.height, Math.min(host.devicePixelRatio || 1, 2));
    };
    sizeWater();
    let wet = false;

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
      homeward = { share: going.share, until: Infinity };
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

    // The title's word, flown in from where it is spoken (wordFlight.ts):
    // the Earth turns to the place, then the fish set out.
    const place = readerPlaceNow();
    let yawNow = 0;
    let pitchNow = 0.42;
    let turn: { start: number; target: number; letGo: number | null } | null = null;
    let setting: { spots: Array<(typeof LANGUAGE_PLACES)[string]>; at: number; onLand?: () => void } | null = null;
    let visitors: Array<(typeof LANGUAGE_PLACES)[string]> = [];
    const turnWeight = (now: number) => {
      if (!turn) return 0;
      const ease = (u: number) => u * u * (3 - 2 * u);
      const into = ease(Math.min(1, (now - turn.start) / TURN_MS));
      if (turn.letGo === null || now < turn.letGo) return into;
      const out = Math.min(1, (now - turn.letGo) / LET_GO_MS);
      if (out >= 1) turn = null;
      return into * (1 - ease(out));
    };
    const wordAt = () => {
      if (!word) return null;
      const w = word.getBoundingClientRect();
      return { x: w.left + w.width / 2 + offset.x, y: w.top + w.height / 2 + offset.y };
    };
    const spotOf = (spot: (typeof LANGUAGE_PLACES)[string]) => placeOnEarth(spot.place, yawNow, pitchNow, formationAt(anchors[0], window.scrollY).rect);
    const onWordFlight = (event: Event) => {
      const ask = (event as CustomEvent<WordFlightRequest>).detail;
      if (!ask || reduced || !carrier || !word || window.scrollY > view.height * 0.6) return;
      const spots = ask.langs.map((lang) => LANGUAGE_PLACES[lang]).filter(Boolean);
      if (!spots.length) return;
      ask.claimed = true;
      const now = performance.now();
      if (ask.home) {
        // The visitor swims home, and the Earth lets go after.
        const from = wordAt();
        const going = visitors.length ? visitors : spots;
        if (from) {
          const arcs: Arc[] = going.map((spot) => {
            const to = spotOf(spot);
            return { from, to: to.front ? to : { x: to.x, y: to.y }, lift: 40 };
          });
          carrier.launch(now, arcs, going[0].colour, undefined, true);
        }
        visitors = [];
        if (turn) turn.letGo = now + FLIGHT_MS;
        ask.onLand?.();
        return;
      }
      // Facing the places (two, for a word two languages share: between them).
      const x = spots.reduce((sum, spot) => sum + Math.cos(spot.place.lon * DEG), 0);
      const y = spots.reduce((sum, spot) => sum + Math.sin(spot.place.lon * DEG), 0);
      turn = { start: now, target: Math.atan2(y, x), letGo: null };
      setting = { spots, at: now + TURN_MS, onLand: ask.onLand };
      visitors = spots;
    };
    window.addEventListener("landing-word-flight", onWordFlight);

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

    // The real sky over the floor (heroEarth.ts), read every two seconds.
    const skyNow = (): EarthState => {
      const date = new Date();
      const sun = sunAt(date, place);
      const moon = moonAt(date, place);
      const smooth = (a: number, b: number, x: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));
      // The shadow away from the sun, or a moon that is up at night, longer the lower it is.
      const body = sun.altitude > 0 ? { sky: sun, strength: smooth(0, 10, sun.altitude) } : moon.altitude > 3 ? { sky: moon, strength: 0.45 * smooth(3, 12, moon.altitude) } : null;
      let shadow: EarthState["shadow"] = null;
      if (body) {
        const length = Math.max(6, Math.min(24, 10 / Math.tan(body.sky.altitude * DEG)));
        const a = body.sky.azimuth * DEG;
        shadow = { x: -Math.sin(a) * length, y: Math.cos(a) * length, strength: body.strength };
      }
      return { strip: stripLight(date, place), x0: offset.x, width: view.width, shadow, contour: 0 };
    };
    let sky = skyNow();
    let skyAt = performance.now();
    let lifeAt = 0;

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
      // The Earth turned to a word's place, while one is flying.
      const own = 112 * DEG - time * 0.1 + look.x * 0.5 + lean.x * 0.32;
      // Its weight first: letting go ends the turn.
      const weight = turnWeight(now);
      yawNow = turn ? own + weight * shortTurn(own, turn.target) : own;
      pitchNow = 0.42 + look.y * 0.25 + lean.y * 0.18;
      if (setting && carrier) {
        const until = setting.at + FLIGHT_MS * 0.4;
        for (const spot of setting.spots) {
          const at = spotOf(spot);
          if (at.front) carrier.pin(now, spot.city, at, spot.colour, until);
        }
        if (now >= setting.at) {
          const to = wordAt();
          const going = setting;
          setting = null;
          if (to) {
            const arcs: Arc[] = going.spots.map((spot) => ({ from: spotOf(spot), to, lift: 60 }));
            carrier.launch(now, arcs, going.spots[0].colour, () => {
              wave(to.x, to.y, 0.8);
              window.dispatchEvent(new CustomEvent("landing-word-landed", { detail: { x: to.x - offset.x, y: to.y - offset.y } }));
              going.onLand?.();
            });
          } else {
            going.onLand?.();
          }
        }
      }
      carrier?.frame(now);
      fish.frame({
        time,
        dt,
        a,
        b,
        mix,
        yaw: yawNow,
        pitch: pitchNow,
        pointer: { x: pointer.x, y: pointer.y, vx: pointer.vx, vy: pointer.vy, on: pointer.on, idle: pointer.idle },
        waves,
        scroll: scrollSpeed,
        alpha,
        dolphin: pose,
        keepOut: keepBoxes.slice(0, 12).map(([x, y, w, h]): Box => [x + offset.x, y - scrollY + offset.y, w, h]),
        words: { canvas: words.canvas, rect: wordsRect, version: words.version },
        surface: seaY === null ? undefined : { y: seaY, on: seaOn },
        tilt: lean,
        lane: homeward ? laneNow(scrollY) : undefined,
      });
      // Some of the school, for the title's ink, while the first screen shows.
      if (scrollY < view.height) fish.sample((raw, n) => sight(raw, n, performance.now(), offset));
      if (light) {
        if (now - skyAt > 2000) {
          skyAt = now;
          sky = skyNow();
        }
        const life = page.hasAttribute("data-hero-life") || page.querySelector("[data-hero-life]") !== null;
        if (life && !lifeAt) lifeAt = now;
        sky.contour = lifeAt ? Math.min(1, (now - lifeAt) / 1500) : 0;
        sky.x0 = offset.x;
        sky.width = frameEl ? offset.width : view.width;
        light.earth(sky);
      }
      light?.mask(words.canvas, wordsRect, words.version);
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
      window.removeEventListener("landing-word-tap", onWordTap);
      window.removeEventListener("landing-word-flight", onWordFlight);
      water?.clear();
      carrier?.clear();
      forgetSightings();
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
        ownFlight.style.display = "";
        flightCanvas.remove();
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
  }, []);

  return (
    <>
      <canvas ref={lightRef} className="fish-school" data-caustic-light="" aria-hidden="true" />
      <canvas ref={canvasRef} className="fish-school" aria-hidden="true" />
      <canvas ref={waterRef} className="fish-water" aria-hidden="true" />
      <canvas ref={flightRef} className="fish-water" data-word-flight="" aria-hidden="true" />
    </>
  );
}
