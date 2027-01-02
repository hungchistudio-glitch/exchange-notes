"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from "react";
import { Pause, Play } from "lucide-react";
import OverlayPortal from "@/components/foundation/overlays/OverlayPortal";
import { useOptionalInterfaceMode } from "@/contexts/InterfaceModeContext";
import useTranslation from "@/hooks/i18n/useTranslation";
import usePhonetics from "@/hooks/usePhonetics";
import { THROW_LAPSE_MS, takeCapsuleThrow } from "@/lib/home/capsuleThrow";
import { onCookieGatherRequest } from "@/lib/home/cookieGather";
import { floatingCopy } from "@/lib/home/floatingCopy";
import { returnHomeFromSearch } from "@/lib/home/homeMoments";
import { clamp, collide, easeOff, keepOff, scatter, settle, type Drifter, type Rect } from "@/lib/home/floatingPhysics";
import { getServerShownTip, getShownTip, subscribeToCoach } from "@/lib/home/tutorialCoach";
import { deviceTilt, shakeReader, watchDeviceMotion } from "@/lib/home/deviceMotion";
import { littleOnesNow, YUMI_FLOOR_RIPPLE } from "@/lib/home/floorRipple";
import { onRestingBeat } from "@/lib/yumi3d/prepareWhenIdle";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { sunlightAt } from "@/lib/home/sunlight";
import { yumiPlace } from "@/lib/home/yumiRing";
import { keepCapsules, takeKeptCapsules, type KeptCapsules } from "@/lib/yumi3d/sceneCache";
import type { CapsuleField, CapsuleView } from "@/lib/home/capsules3d";
import { FLOATING } from "@/lib/pet/capsules";
import { cookieGlyph } from "@/lib/pet/moodEngine";
import type { Cookie } from "@/lib/pet/types";
import type { AskCapsule } from "@/components/pet/useCapsuleQuestion";
import styles from "./FloatingCookies.module.css";

/* `homing`: knocked about by a tilt or a shake, and drifting back to its
   own place around her once the phone is still again. */
type Particle = Drifter & { index: number; homing?: boolean; /** How much of it is seen: fading where there is no room for it. */ shown?: number };
type Drag = { id: number; cookie: Cookie; startX: number; startY: number; x: number; y: number; time: number; moved: boolean };
const PLACES = [[.19,.315],[.82,.32],[.16,.53],[.82,.55],[.68,.23],[.14,.83],[.87,.85],[.45,.29],[.9,.66],[.08,.665],[.8,.435],[.33,.92]];
const SIZES = [55,45,53,47,35,34,38,30,33,31,40,28];
/** One star press: gather for this long, then scatter. */
const GATHER_MS = 1800;
/** Back from a search, the cookies glide home first (data-settling below). */
const SETTLE_MS = 520;
/** How far the demonstrating cookie leans toward her, in px. */
const NUDGE = 12;
/* A tilt's pull, px/s² at a full tip; water's drag on it; a shake's push,
   px/s per m/s of jolt (Chi, 2026-11-21: 像在水裡漂). */
const TILT_PULL = 640;
const WATER = 1.3;
const SHAKE_PUSH = 950;
/* Asked about (Chi, 2026-12-30: 嘴邊先問一次), one waits in the opening of
   her C, this far to the right of her eye, and goes there at this pace. */
const MOUTH = 58;
const TO_MOUTH = 9;
/** One she reaches for by herself gives way, px/s, and drifts back. */
const NUDGED = 110;
/** How much is seen of one that rests: forgotten a few minutes ago, not to be asked yet. */
const RESTING = 0.45;
/** How fast one flies out from between two things (keepOff): most of the way in a quarter of a second. */
const FLIGHT_PACE = 7;
/** After the last tilt or shake, how long before they start home. */
const CALM_MS = 1300;
/* The field's pace (Chi, 2026-11-22: 自動省電). Touched, tilted or shaken in
   the last ACTIVE_MS: every frame. Otherwise the capsules drift a few px a
   second and a frame in two is plenty; after IDLE_MS of nothing, one in
   four. A frame not drawn is not stepped either: the next one steps
   further, so the drift keeps its speed. Both are on Yumi's beat
   (`onRestingBeat`, 2026-12-20): drawn on other frames than hers, the
   two kept the screen changing on every frame. */
const ACTIVE_MS = 2500;
/* The throw from Yumi after the opening (lib/home/capsuleThrow.ts): each
   capsule's flight, and the gap between one leaving and the next. */
const THROW_FLIGHT_MS = 640;
const THROW_GAP_MS = 70;
const IDLE_MS = 20_000;
/* Once the canvas draws the capsules, a button is only where a finger takes
   one, and nothing of it shows. Twelve of them, each moved a pixel on its
   own frame, were a style recalculation on nearly every frame; moved
   together a few times a second they are four a second (2026-12-11). A
   capsule drifts about two pixels in that time. One that is flying, held or
   focused is followed every frame, as it was. */
const PLACE_MS = 250;
const DRIFTING = 45;
// Feeding another word must not recolour or resize the remaining cookies.
const variantFor = (id: string) => Array.from(id).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) % SIZES.length;

export default function FloatingCookieField({ cookies, stageRef, ask, onFeed }: {
  cookies: Cookie[]; stageRef: RefObject<HTMLElement | null>;
  /** She asks the word before she eats it (components/pet/useCapsuleQuestion.tsx). */
  ask: AskCapsule;
  onFeed: (cookie: Cookie) => void;
}) {
  const { language } = useTranslation();
  const copy = floatingCopy[language];
  const interfaceMode = useOptionalInterfaceMode();
  /* Under the mode veil (HomeModeTransitionScene) the field and its cookies
     appear outright; their own fades would still be running when it lifts. */
  const crossing = interfaceMode?.homeModeTransition?.target === "standard";
  const markHomeModeReady = interfaceMode?.markHomeModeReady;
  const markReadyRef = useRef(markHomeModeReady);
  useEffect(() => { markReadyRef.current = markHomeModeReady; }, [markHomeModeReady]);
  const [paused, setPaused] = useState(false);
  /* The one at her mouth, whose word she is asking. */
  const [asking, setAsking] = useState<string | null>(null);
  const [mode, setMode] = useState("rest");
  const field = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const bodies = useRef(new Map<string, Particle>());
  const consumed = useRef(new Map<string, number>());
  const drag = useRef<Drag | null>(null);
  const gather = useRef<{ x: number; y: number } | null>(null);
  const gatherTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /* The star was pressed while a search answer was up: go home first, then
     gather once the cookies are back around her. */
  const gatherAfterReturn = useRef(false);
  const suppressClick = useRef<string | null>(null);
  /* The capsules' canvas (lib/home/capsules3d.ts): the buttons stay the
     things a finger presses and a screen reader reads; the canvas under
     them draws each one as a glass capsule. Until it draws, and for good
     without WebGL, the buttons keep their beads. */
  /* State, not a ref: OverlayPortal draws the field in place for the first
     render and then moves it into its portal, which is a new place for it. */
  const [capsuleHost, setCapsuleHost] = useState<HTMLDivElement | null>(null);
  const capsules = useRef<CapsuleField | null>(null);
  const latest = useRef({ cookies, onFeed, paused, asking, mode });
  useEffect(() => { latest.current = { cookies, onFeed, paused, asking, mode }; }, [cookies, onFeed, paused, asking, mode]);
  /* Where her mouth is, read with what the capsules keep clear of. */
  const mouth = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (mode === "rest" && asking === null) return;
    clearTimeout(gatherTimer.current);
    gather.current = null;
    drag.current = null;
    field.current?.removeAttribute("data-gathering");
    field.current?.removeAttribute("data-dragging");
    // She goes on looking at the one she asks about; anything else is let out of her sight.
    if (asking === null) stageRef.current?.dispatchEvent(new CustomEvent("yumi-cookie-gaze", { detail: null }));
  }, [mode, asking, stageRef]);
  const visible = cookies.slice(0, FLOATING);
  /* A zhuyin cookie wears its word's first zhuyin symbol, from the same
     batched reading every word card asks for (CookieTray does the same). */
  const phoneticsFor = usePhonetics(
    visible
      .filter(cookie => cookie.type === "zhuyin")
      .map(cookie => ({ text: cookie.sourceText, language: cookie.language })),
  );
  /*
   * The feed tip shows which cookie to use (Chi, 2026-10-03: "餅乾示範"; a
   * one-time tip since the sixth edition of the tour, PageTip.tsx): the
   * first one she would eat glows and leans toward her, so "drag a capsule
   * onto me" points at something. Only at rest — while the search is up the
   * cookies are out of reach.
   */
  const shownTip = useSyncExternalStore(subscribeToCoach, getShownTip, getServerShownTip);
  const hintId = shownTip === "feed" && mode === "rest" ? visible.find(cookie => !cookie.restsUntil)?.id ?? null : null;
  const glyphOf = (cookie: Cookie) => cookieGlyph(cookie, cookie.type === "zhuyin"
    ? phoneticsFor({ text: cookie.sourceText, language: cookie.language })?.zhuyin
    : null);
  const glyphRef = useRef(glyphOf);
  useEffect(() => { glyphRef.current = glyphOf; });
  /* Where her eye was when each capsule was fed, for its letter's flight. */
  const feedTargets = useRef(new Map<string, { x: number; y: number }>());
  /* A fed capsule as it was at that moment: the page lets its word go at
     once, and the capsule still has its opening to play (capsules3d). */
  const farewells = useRef(new Map<string, CapsuleView>());
  /** Whether this one can be had: still a capsule, and not on its way into her. */
  const here = (cookie: Cookie) => !consumed.current.has(cookie.id)
    && latest.current.cookies.some(row => row.id === cookie.id);

  /* Given to her, or tapped: it goes to her mouth, and is hers once its word
     has been remembered (Chi, 2026-12-30: 餵食就是複習). */
  function give(cookie: Cookie) {
    if (latest.current.asking !== null || !here(cookie)) return;
    const figure = stageRef.current?.querySelector("[data-yumi-figure]")?.getBoundingClientRect();
    mouth.current = figure ? { x: figure.left + figure.width / 2 + MOUTH, y: figure.top + figure.height / 2 } : null;
    latest.current.asking = cookie.id;
    setAsking(cookie.id);
    if (mouth.current) stageRef.current?.dispatchEvent(new CustomEvent("yumi-cookie-gaze", { detail: mouth.current }));
    ask(cookie, eaten => {
      if (eaten) feed(cookie);
      const body = bodies.current.get(cookie.id);
      if (body) body.homing = true;
      latest.current.asking = null;
      setAsking(null);
      stageRef.current?.dispatchEvent(new CustomEvent("yumi-cookie-gaze", { detail: null }));
    }, mouth.current);
  }

  function feed(cookie: Cookie) {
    if (!here(cookie)) return;
    consumed.current.set(cookie.id, performance.now());
    const eye = stageRef.current?.querySelector("[data-yumi-figure]")?.getBoundingClientRect();
    const feedTo = eye ? { x: eye.left + eye.width / 2, y: eye.top + eye.height / 2 } : null;
    if (feedTo) feedTargets.current.set(cookie.id, feedTo);
    const body = bodies.current.get(cookie.id);
    if (body) {
      const variant = variantFor(cookie.id);
      farewells.current.set(cookie.id, {
        id: cookie.id, x: body.x, y: body.y, size: SIZES[variant], tone: variant % 4, glyph: glyphRef.current(cookie),
        alpha: 0.95, vx: body.vx, vy: body.vy, eatenAt: consumed.current.get(cookie.id), feedTo,
      });
    }
    interfaceSounds.capsule();
    buttons.current.get(cookie.id)?.animate?.([
      { scale: "1", opacity: 1 }, { scale: ".15", opacity: 0 },
    ], { duration: 260, fill: "forwards" });
    latest.current.onFeed(cookie);
    stageRef.current?.dispatchEvent(new CustomEvent("yumi-cookie-bite"));
  }
  const giveRef = useRef(give);
  useEffect(() => { giveRef.current = give; });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const read = () => setMode(stage.dataset.yumiMode ?? "rest");
    read();
    const observer = new MutationObserver(read);
    observer.observe(stage, { attributes: true, attributeFilter: ["data-yumi-mode"] });
    return () => observer.disconnect();
  }, [stageRef]);

  /*
   * One press gathers, then releases; another press restarts the same pulse
   * instead of leaving a permanent attraction. Toward where she rests, not
   * toward the press: the star is a corner key, the cookies go to Yumi.
   */
  function startGather() {
    clearTimeout(gatherTimer.current);
    setPaused(false);
    const point = { x: innerWidth / 2, y: innerHeight * .42 };
    gather.current = point;
    field.current?.style.setProperty("--gather-x", `${point.x}px`);
    field.current?.style.setProperty("--gather-y", `${point.y}px`);
    field.current?.setAttribute("data-gathering", "true");
    gatherTimer.current = setTimeout(() => {
      if (gather.current !== point) return;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        bodies.current.forEach(body => scatter(body, point.x, point.y, body.index));
      }
      gather.current = null;
      field.current?.removeAttribute("data-gathering");
    }, GATHER_MS);
  }
  const startGatherRef = useRef(startGather);
  useEffect(() => { startGatherRef.current = startGather; });

  /* Coming back from the search, the cookies float home from where they
     were parked instead of reappearing there: the transform transition the
     parked state uses is kept on for the return, then let go so the physics
     owns every frame again. A star press made during the search is kept
     for this moment, so the cookies gather once they are home. */
  const previousMode = useRef(mode);
  useEffect(() => {
    const was = previousMode.current;
    previousMode.current = mode;
    const node = field.current;
    if (mode === "open") gatherAfterReturn.current = false;
    if (!node || mode !== "rest" || was !== "answering") return;
    node.setAttribute("data-settling", "true");
    const timer = window.setTimeout(() => {
      node.removeAttribute("data-settling");
      if (gatherAfterReturn.current) {
        gatherAfterReturn.current = false;
        startGatherRef.current();
      }
    }, SETTLE_MS);
    return () => {
      window.clearTimeout(timer);
      node.removeAttribute("data-settling");
    };
  }, [mode]);

  /* The star (HomeGatherStar) asks; what it means depends on the screen. */
  useEffect(() => onCookieGatherRequest(() => {
    const { mode: current, asking: held } = latest.current;
    if (held !== null) return;
    if (current === "rest") {
      gatherAfterReturn.current = false;
      startGatherRef.current();
    } else if (current === "answering") {
      gatherAfterReturn.current = true;
      returnHomeFromSearch();
    }
  }), []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.dataset.cookiesPaused = paused ? "true" : "false";
    return () => { delete stage.dataset.cookiesPaused; };
  }, [paused, stageRef]);

  useEffect(() => {
    const host = capsuleHost;
    if (!host) return;
    let cancelled = false;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    /* The canvas is the field's and not React's: both wait together while the
       reader is on another page (lib/yumi3d/sceneCache.ts). */
    let mine = takeKeptCapsules(reducedMotion);
    const canvas = mine?.canvas ?? document.createElement("canvas");
    canvas.className = styles.capsules;
    canvas.setAttribute("data-capsule-canvas", "");
    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);
    const use = (made: KeptCapsules) => {
      mine = made;
      capsules.current = made.field;
      if (process.env.NODE_ENV === "development") (window as unknown as { __capsules?: unknown }).__capsules = made.field;
    };
    if (mine) {
      mine.field.resize();
      use(mine);
    } else {
      void import("@/lib/home/capsules3d")
        .then(({ createCapsuleField }) => {
          if (cancelled) return;
          const made = createCapsuleField(canvas, { reducedMotion });
          if (made) use({ canvas, field: made, reducedMotion });
        })
        .catch(() => {});
    }
    const stopMotion = watchDeviceMotion();
    const onResize = () => capsules.current?.resize();
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      stopMotion();
      window.removeEventListener("resize", onResize);
      capsules.current = null;
      /* The beads come back on the field this canvas was drawn in. */
      host.parentElement?.removeAttribute("data-capsules");
      if (mine) keepCapsules(mine);
      else canvas.remove();
    };
  }, [capsuleHost]);

  useEffect(() => {
    let raf = 0, previous = performance.now(), measureAt = 0;
    /* Reported to a mode crossing once the cookies stand where she will be
       revealed among them — the last thing on this home to arrive. */
    let placedAtRest = false;
    let obstacles: Rect[] = [];
    let parked: { cookies: Cookie[]; width: number; height: number } | null = null;
    const painted = new Map<string, string>();
    /* The capsules ease to and from their parking for this long after the
       field's mode changes; at rest they are exactly where the physics is. */
    let lastMode = latest.current.mode;
    let easeUntil = 0;
    let placedAt = 0;
    let views: CapsuleView[] = [];
    let calmAt = 0;
    let hint: { id: string; x: number; y: number } | null = null;
    /* While nothing may move: what they were last placed for. */
    let settledFor: { things: string; size: string; inHand?: string } | null = null;
    /* The one she asked about last. Where nothing moves by itself, it has to
       be drawn going to her and back all the same. */
    let lastAsked: string | null = null;
    /* The paper's light, by the reader's clock, read once a minute. */
    let lightMinute = -1;
    let lightField: CapsuleField | null = null;
    const jolts = shakeReader();
    /* The last touch, tilt or shake, for the half-rate idle. */
    let activeAt = performance.now();
    const wake = () => { activeAt = performance.now(); };
    window.addEventListener("pointerdown", wake, true);
    window.addEventListener("pointermove", wake, true);
    /*
     * What the capsules keep clear of, read a few times a second just
     * after a frame is drawn (2026-12-04). Read inside the frame, after
     * Yumi's loop had moved her ring and her place, every read was a style
     * recalculation forced in the middle of a frame; once the frame is
     * drawn the page is up to date and reading it costs nothing. A
     * capsule drifting a few pixels a second keeps clear of where things
     * were a frame ago just as well.
     */
    const afterFrame = new MessageChannel();
    /* The window's size, from its resize events: read in the frame, it
       was a style recalculation every frame (2026-12-04). */
    let viewWidth = window.innerWidth, viewHeight = window.innerHeight;
    const onViewResize = () => { viewWidth = window.innerWidth; viewHeight = window.innerHeight; };
    window.addEventListener("resize", onViewResize);
    afterFrame.port1.onmessage = () => {
      if (latest.current.mode !== "rest") return;
      obstacles = Array.from(document.querySelectorAll<HTMLElement>("[data-yumi-protected]"))
        .filter(el => getComputedStyle(el).opacity !== "0")
        .map(el => el.getBoundingClientRect());
      const figure = stageRef.current?.querySelector("[data-yumi-figure]")?.getBoundingClientRect();
      if (figure) obstacles.push(figure);
      if (figure && mouth.current) mouth.current = { x: figure.left + figure.width / 2 + MOUTH, y: figure.top + figure.height / 2 };
      // The tour's demonstrating cookie leans toward her, wherever it is.
      const hinted = field.current?.querySelector<HTMLElement>("[data-hint='feed']");
      if (hinted && figure) {
        const own = hinted.getBoundingClientRect();
        const dx = figure.left + figure.width / 2 - (own.left + own.width / 2);
        const dy = figure.top + figure.height / 2 - (own.top + own.height / 2);
        const length = Math.hypot(dx, dy) || 1;
        hinted.style.setProperty("--nudge-x", `${((dx / length) * NUDGE).toFixed(1)}px`);
        hinted.style.setProperty("--nudge-y", `${((dy / length) * NUDGE).toFixed(1)}px`);
        hint = { id: hinted.dataset.floatingCookie ?? "", x: (dx / length) * NUDGE, y: (dy / length) * NUDGE };
      } else {
        hint = null;
      }
      const floor = document.querySelector("[data-yumi-floor]")?.getBoundingClientRect();
      floorY = floor && floor.height > 0 ? floor.top + floor.height / 2 : null;
      floorBand = figure ? figure.width * 1.4 : 0;
    };
    /* Her floor line, read with the obstacles, for the ripple a capsule
       makes crossing it (lib/home/floorRipple.ts). */
    let floorY: number | null = null;
    let floorBand = 0;
    let rippleAt = 0;
    const lastY = new Map<string, number>();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    /* Thrown from her: asked for at `at`; once begun, each capsule's flight
       from `from` to where it was floating. */
    let thrown: {
      at: number;
      from?: { x: number; y: number };
      flights?: Map<string, { tx: number; ty: number; delay: number; landed: boolean; lastX: number; lastY: number }>;
      startAt?: number;
    } | null = null;
    const tick = (now: number) => {
      const asked = takeCapsuleThrow();
      if (asked && !reduced.matches) thrown = { at: asked.at };
      const sinceActive = now - activeAt;
      const busy = sinceActive < ACTIVE_MS || drag.current !== null || gather.current !== null
        || farewells.current.size > 0 || now < easeUntil || thrown !== null;
      if (!busy && !onRestingBeat(now, sinceActive > IDLE_MS ? 2 : 1)) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(.05, (now - previous) / 1000);
      previous = now;
      const state = latest.current;
      const width = viewWidth, height = viewHeight;
      const idle = state.mode === "rest";
      if (state.mode !== lastMode) {
        lastMode = state.mode;
        easeUntil = now + 700;
      }
      /* Under a window nothing drifts, except under the one that asks about a
         capsule: it goes to her mouth, and is eaten or floats back, in view. */
      const blocked = document.hidden || state.mode === "open" || !!document.querySelector("[aria-modal='true']:not([data-capsule-question])");
      if (!blocked) {
        // Search parks the cookies once. Typing must not keep measuring the
        // page and rewriting twelve motion layers on every animation frame.
        if (!idle && parked?.cookies === state.cookies && parked.width === width && parked.height === height) {
          if (now < easeUntil && views.length) capsules.current?.frame(views, dt, now, { tumble: false, snap: false });
          raf = requestAnimationFrame(tick);
          return;
        }
        parked = idle ? null : { cookies: state.cookies, width, height };
        if (idle && now > measureAt) {
          // Measured once this frame is drawn: see `measure` below.
          measureAt = now + 160;
          afterFrame.port2.postMessage(null);
        }
        const rows = state.cookies.slice(0, FLOATING);
        const ids = new Set(rows.map(row => row.id));
        const fixed = state.paused || reduced.matches;
        if (state.asking !== lastAsked) {
          lastAsked = state.asking;
          activeAt = now;
          if (state.paused && !reduced.matches) easeUntil = now + 700;
        }
        const moving = idle && !fixed && !gather.current;
        const tilt = deviceTilt.live && Math.hypot(deviceTilt.x, deviceTilt.y) > 0.035 ? deviceTilt : null;
        const pull = moving && tilt ? { x: tilt.x, y: tilt.y } : null;
        const shaken = jolts.take();
        const strength = Math.hypot(shaken.x, shaken.y);
        const jolt = moving && strength > 0.035 ? shaken : null;
        if (pull || jolt) {
          calmAt = now + CALM_MS;
          activeAt = now;
        }
        if (jolt) capsules.current?.spin(Math.min(9, strength * 22));
        for (const id of bodies.current.keys()) if (!ids.has(id)) { bodies.current.delete(id); painted.delete(id); }
        for (const [id, at] of consumed.current) {
          if (!ids.has(id) || now - at > 2000) {
            consumed.current.delete(id);
            buttons.current.get(id)?.getAnimations?.().forEach(animation => animation.cancel());
          }
        }
        rows.forEach((cookie, index) => {
          let body = bodies.current.get(cookie.id);
          if (!body) {
            /* As long as the capsule it is drawn as, so two never overlap. */
            body = { x: PLACES[index][0] * width, y: PLACES[index][1] * height, vx: Math.cos(index * 2.4) * 8, vy: Math.sin(index * 2.4) * 8, radius: Math.max(22, SIZES[variantFor(cookie.id)] * 0.6), index };
            bodies.current.set(cookie.id, body);
          }
          const asked = state.asking === cookie.id;
          const held = asked || drag.current?.cookie.id === cookie.id;
          body.must = asked || hint?.id === cookie.id || buttons.current.get(cookie.id) === document.activeElement;
          if (asked && mouth.current) {
            const dx = mouth.current.x - body.x, dy = mouth.current.y - body.y;
            const share = reduced.matches ? 1 : 1 - Math.exp(-dt * TO_MOUTH);
            body.x += dx * share; body.y += dy * share;
            body.vx = clamp(dx * TO_MOUTH, -450, 450); body.vy = clamp(dy * TO_MOUTH, -450, 450);
          }
          if (!held && idle && !fixed && !body.out) {
            if (gather.current) {
              const angle = index * Math.PI * 2 / rows.length;
              const radius = 70 + (index % 2) * 40;
              body.vx += (gather.current.x + Math.cos(angle) * radius - body.x) * dt * 8;
              body.vy += (gather.current.y + Math.sin(angle) * radius - body.y) * dt * 8;
              body.vx *= Math.exp(-dt * 4); body.vy *= Math.exp(-dt * 4);
            } else {
              body.vx += Math.sin(now / 3900 + index) * dt * 4;
              body.vy += Math.cos(now / 4700 + index * 2) * dt * 4;
              body.vx *= Math.exp(-dt * .19); body.vy *= Math.exp(-dt * .19);
              /* The phone tipped: down the slope, as through water. */
              if (pull) {
                body.vx += pull.x * TILT_PULL * dt; body.vy += pull.y * TILT_PULL * dt;
                body.vx *= Math.exp(-dt * WATER); body.vy *= Math.exp(-dt * WATER);
                body.homing = true;
              }
              /* Shaken: each one knocked as hard as the phone was, a little
                 differently, so they tumble into each other. */
              if (jolt) {
                const give = 0.8 + ((index * 37) % 9) / 20;
                body.vx = clamp(body.vx - jolt.x * SHAKE_PUSH * give, -1400, 1400);
                body.vy = clamp(body.vy - jolt.y * SHAKE_PUSH * give, -1400, 1400);
                body.homing = true;
              }
              /* Still again: back to its own place around her. */
              if (body.homing && now > calmAt) {
                const homeX = PLACES[index][0] * width, homeY = PLACES[index][1] * height;
                body.vx += (homeX - body.x) * 2.2 * dt; body.vy += (homeY - body.y) * 2.2 * dt;
                body.vx *= Math.exp(-dt * 1.6); body.vy *= Math.exp(-dt * 1.6);
                if (Math.hypot(homeX - body.x, homeY - body.y) < 36) body.homing = false;
              }
              /* Off her little ones' faces (Chi, 2026-12-28); one whose own
                 place is behind them stays beside them instead. */
              for (const one of littleOnesNow()) if (easeOff(body, one, dt, width) && now > calmAt) body.homing = false;
            }
            body.x += body.vx * dt; body.y += body.vy * dt;
          }
          if (!held && idle && !fixed) {
            const home = { x: PLACES[index][0] * width, y: PLACES[index][1] * height };
            const reach = gather.current || now < calmAt ? 0 : 1 - Math.exp(-dt * FLIGHT_PACE);
            const flying = keepOff(body, obstacles, width, height, home, reach, Array.from(bodies.current.values()));
            if (flying) activeAt = now;
          }
        });
        const particles = Array.from(bodies.current.entries());
        if (idle && fixed) {
          /* Nothing may be seen to move: looked at again only when something
             they keep clear of is somewhere else, or one has been let go. */
          const little = littleOnesNow(), size = `${width} ${height}`, inHand = drag.current?.cookie.id ?? state.asking ?? undefined;
          const things = `${size} ${inHand} ${little.length} ${particles.map(([id]) => id)} ${obstacles.map(({ left, top, right, bottom }) => [left, top, right, bottom].map(side => Math.round(side / 4)))}`;
          if (things !== settledFor?.things) {
            for (const [id, body] of particles) {
              if (settledFor && settledFor.size !== size) body.spot = { x: PLACES[body.index][0] * width, y: PLACES[body.index][1] * height };
              else if (settledFor?.inHand === id && body.homing) body.spot = { x: PLACES[body.index][0] * width, y: PLACES[body.index][1] * height };
              else if (!settledFor || settledFor.inHand === id) body.spot = { x: body.x, y: body.y };
              if (id !== inHand) body.homing = false;
            }
            settle(particles.map(([, body]) => body), [...obstacles, ...little.map(({ x, y, halfWidth, halfHeight }) => ({ left: x - halfWidth, right: x + halfWidth, top: y - halfHeight, bottom: y + halfHeight }))], width, height, bodies.current.get(inHand ?? ""));
            settledFor = { things, size, inHand };
          }
        } else settledFor = null;
        if (idle && !fixed) {
          const inHand = drag.current?.cookie.id ?? state.asking;
          for (let i = 0; i < particles.length; i++) for (let j = i + 1; j < particles.length; j++) {
            collide(particles[i][1], particles[j][1], inHand === particles[i][0], inHand === particles[j][0]);
          }
        }
        /* The throw: hidden until it begins, then each one on its arc. */
        const throwAlpha = new Map<string, number>();
        if (thrown && (!idle || now > thrown.at + THROW_LAPSE_MS + THROW_FLIGHT_MS * 3)) thrown = null;
        if (thrown && !thrown.flights) {
          if (now >= thrown.at && particles.length) {
            const figure = stageRef.current?.querySelector("[data-yumi-figure]")?.getBoundingClientRect();
            if (now > thrown.at + THROW_LAPSE_MS) thrown = null;
            else {
              const from = figure && figure.width > 0
                ? { x: figure.left + figure.width / 2, y: figure.top + figure.height * 0.42 }
                : { x: width / 2, y: height * 0.42 };
              /* The words due for review last: they are what she has for you today. */
              const due = new Set(rows.filter(row => row.reviewDue).map(row => row.id));
              const order = [...particles].sort(([a], [b]) => Number(due.has(a)) - Number(due.has(b)));
              thrown.from = from;
              thrown.startAt = now;
              thrown.flights = new Map(order.map(([id, body], rank) => [id, {
                tx: body.x, ty: body.y, delay: rank * THROW_GAP_MS, landed: false, lastX: from.x, lastY: from.y,
              }]));
            }
          } else {
            for (const [id] of particles) throwAlpha.set(id, 0);
          }
        }
        if (thrown?.flights && thrown.from && thrown.startAt !== undefined) {
          const from = thrown.from;
          let flying = false;
          for (const [id, body] of particles) {
            const flight = thrown.flights.get(id);
            if (!flight || flight.landed) continue;
            flying = true;
            const t = (now - thrown.startAt - flight.delay) / THROW_FLIGHT_MS;
            if (t < 0) {
              body.x = from.x; body.y = from.y; body.vx = 0; body.vy = 0;
              throwAlpha.set(id, 0);
              continue;
            }
            if (t >= 1) {
              /* Landed: where it was floating, with a little of its speed
                 left, so it rocks and settles instead of stopping dead. */
              flight.landed = true;
              const dx = flight.tx - from.x, dy = flight.ty - from.y, length = Math.hypot(dx, dy) || 1;
              body.x = flight.tx; body.y = flight.ty;
              body.vx = (dx / length) * 46; body.vy = (dy / length) * 46;
              continue;
            }
            const e = 1 - Math.pow(1 - t, 3);
            /* A rise over the arc's middle, higher the further it goes. */
            const lift = Math.min(150, 40 + Math.hypot(flight.tx - from.x, flight.ty - from.y) * 0.35);
            const cx = (from.x + flight.tx) / 2, cy = Math.min(from.y, flight.ty) - lift;
            const x = (1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * cx + e * e * flight.tx;
            const y = (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * cy + e * e * flight.ty;
            body.vx = (x - flight.lastX) / Math.max(dt, 1 / 120);
            body.vy = (y - flight.lastY) / Math.max(dt, 1 / 120);
            body.x = x; body.y = y;
            flight.lastX = x; flight.lastY = y;
            throwAlpha.set(id, Math.min(1, t * 5));
          }
          if (!flying) thrown = null;
        }
        const next: CapsuleView[] = [];
        const cookieById = new Map(rows.map(row => [row.id, row]));
        const drawnOnCanvas = field.current?.dataset.capsules === "live";
        const follow = !drawnOnCanvas || drag.current !== null || gather.current !== null || thrown !== null || now < easeUntil
          || now - placedAt >= PLACE_MS || !!field.current?.contains(document.activeElement);
        if (follow) placedAt = now;
        for (const [id, body] of particles) {
          const button = buttons.current.get(id);
          if (!button) continue;
          const there = body.out ? 0 : 1;
          body.shown = fixed ? there : there + ((body.shown ?? there) - there) * Math.exp(-dt * 7);
          if (button.hasAttribute("data-out") !== !there) button.toggleAttribute("data-out", !there);
          const x = idle ? body.x : (body.index % 2 ? width - 18 : 18);
          const y = idle ? body.y : 75 + Math.floor(body.index / 2) * 90;
          const cookie = cookieById.get(id);
          if (cookie) {
            const variant = variantFor(id);
            next.push({
              id, x, y, size: SIZES[variant], tone: variant % 4, glyph: glyphRef.current(cookie),
              /* The beads' own opacities: a little back for the far ones,
                 faint while a search answer is up, and only the first four. */
              alpha: (idle ? (hint?.id === id || state.asking === id ? 1 : cookie.restsUntil ? RESTING : variant > 6 ? 0.9 : 0.95) : body.index < 4 ? 0.15 : 0) * (throwAlpha.get(id) ?? 1) * body.shown,
              vx: idle ? body.vx : 0, vy: idle ? body.vy : 0,
              eatenAt: consumed.current.get(id),
              feedTo: feedTargets.current.get(id) ?? null,
              /* Asked before, and its day has come: "快忘的字" (Chi, 2026-11-22).
                 A word never asked is new, not fading, and does not glow. */
              due: cookie.reviewDue,
              hint: idle && hint?.id === id ? hint : null,
              held: (drag.current?.cookie.id ?? state.asking) === id,
            });
          }
          const tilt = reduced.matches || state.paused ? 0 : clamp(body.vx * .08, -12, 12);
          /* Once the capsules' canvas draws them, a button is only where a
             finger takes one: nothing of it is painted. To the whole pixel
             and degree then, so a capsule drifting a few pixels a second
             restyles its button a few times a second, not on every frame
             (2026-12-04). Drawn by the button itself, it moves smoothly. */
          const transform = drawnOnCanvas
            ? `translate3d(${Math.round(x - body.radius)}px,${Math.round(y - body.radius)}px,0) rotate(${Math.round(tilt)}deg)`
            : `translate3d(${x - body.radius}px,${y - body.radius}px,0) rotate(${tilt}deg)`;
          if (painted.get(id) !== transform && (follow || !painted.has(id) || Math.hypot(body.vx, body.vy) > DRIFTING)) {
            button.style.transform = transform;
            painted.set(id, transform);
          }
          if (button.dataset.ready !== "true") button.dataset.ready = "true";
        }
        /* Fed capsules the page has already let go of, finishing their opening. */
        for (const [id, farewell] of farewells.current) {
          if (now - (farewell.eatenAt ?? 0) > 700) farewells.current.delete(id);
          else if (!next.some(view => view.id === id)) next.push(farewell);
        }
        views = next;
        /* A capsule crossing her floor line, near her, at speed: a ripple
           in the floor she is reflected in (Chi, 2026-11-22: 地板漣漪). */
        if (idle && floorY !== null) {
          const figure = stageRef.current?.querySelector("[data-yumi-figure]");
          for (const [id, body] of particles) {
            const before = lastY.get(id);
            lastY.set(id, body.y);
            if (before === undefined || now - rippleAt < 260 || Math.abs(body.vy) < 120) continue;
            if ((before - floorY) * (body.y - floorY) > 0) continue;
            if (!figure || floorBand <= 0) continue;
            rippleAt = now;
            window.dispatchEvent(new CustomEvent(YUMI_FLOOR_RIPPLE, { detail: { x: body.x, strength: Math.min(1, Math.abs(body.vy) / 500) } }));
            break;
          }
        }
        const field3d = capsules.current;
        const minute = Math.floor(Date.now() / 60000);
        if (field3d && (minute !== lightMinute || field3d !== lightField)) {
          lightMinute = minute;
          lightField = field3d;
          field3d.setLight(sunlightAt(new Date()));
        }
        if (field3d) {
          const settling = field.current?.hasAttribute("data-settling") ?? false;
          field3d.frame(views, dt, now, {
            tumble: idle && !state.paused,
            snap: idle && !settling && now >= easeUntil,
          });
          if (field.current && field.current.dataset.capsules !== "live") field.current.dataset.capsules = "live";
        }
        // The stage's own word, not this field's copy of it: that copy
        // starts at "rest" and only learns otherwise a render later.
        if (idle && !placedAtRest && (stageRef.current?.dataset.yumiMode ?? "rest") === "rest") {
          placedAtRest = true;
          markReadyRef.current?.("standard", "field");
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      afterFrame.port1.onmessage = null;
      afterFrame.port1.close();
      window.removeEventListener("resize", onViewResize);
      jolts.dispose();
      window.removeEventListener("pointerdown", wake, true);
      window.removeEventListener("pointermove", wake, true);
    };
  }, [stageRef]);

  useEffect(() => {
    let hold: ReturnType<typeof setTimeout> | undefined;
    let press: { id: number; x: number; y: number } | null = null;
    const releaseGather = (scatterOut: boolean) => {
      clearTimeout(hold);
      clearTimeout(gatherTimer.current);
      if (gather.current && scatterOut) bodies.current.forEach(body => scatter(body, gather.current!.x, gather.current!.y, body.index));
      gather.current = null; press = null;
      field.current?.removeAttribute("data-gathering");
    };
    const cancel = () => {
      drag.current = null;
      field.current?.removeAttribute("data-dragging");
      stageRef.current?.dispatchEvent(new CustomEvent("yumi-cookie-gaze", { detail: null }));
      releaseGather(false);
    };
    const down = (event: PointerEvent) => {
      const state = latest.current;
      if (event.isPrimary === false || event.button !== 0 || state.mode !== "rest" || state.asking || state.paused) return;
      const target = event.target as Element;
      if (target.closest("button, a, input, textarea, [role='dialog']")) return;
      const box = stageRef.current?.querySelector("[data-yumi-figure]")?.getBoundingClientRect();
      if (box && Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2) < 100) return;
      press = { id: event.pointerId, x: event.clientX, y: event.clientY };
      hold = setTimeout(() => {
        if (!press) return;
        gather.current = { x: press.x, y: press.y };
        field.current?.style.setProperty("--gather-x", `${press.x}px`);
        field.current?.style.setProperty("--gather-y", `${press.y}px`);
        field.current?.setAttribute("data-gathering", "true");
      }, 430);
    };
    const move = (event: PointerEvent) => {
      const pointer = drag.current;
      if (pointer?.id === event.pointerId) {
        const body = bodies.current.get(pointer.cookie.id);
        if (!body) return;
        const now = performance.now(), dt = Math.max(.008, (now - pointer.time) / 1000);
        if (event.clientX !== pointer.x || event.clientY !== pointer.y) {
          body.vx = clamp((event.clientX - pointer.x) / dt, -450, 450);
          body.vy = clamp((event.clientY - pointer.y) / dt, -450, 450);
        }
        body.x = event.clientX; body.y = event.clientY;
        pointer.x = event.clientX; pointer.y = event.clientY; pointer.time = now;
        stageRef.current?.dispatchEvent(new CustomEvent("yumi-cookie-gaze", { detail: { x: event.clientX, y: event.clientY } }));
        pointer.moved ||= Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) > 5;
        if (pointer.moved) suppressClick.current = pointer.cookie.id;
      } else if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) releaseGather(false);
    };
    const up = (event: PointerEvent) => {
      const pointer = drag.current;
      if (pointer?.id === event.pointerId) {
        move(event);
        if (pointer.moved) {
          const stage = stageRef.current;
          const figure = stage?.querySelector("[data-yumi-figure]")?.getBoundingClientRect();
          const eye = yumiPlace(stage);
          const x = figure?.width ? figure.left + figure.width / 2 : eye?.x ?? NaN;
          const y = figure?.height ? figure.top + figure.height / 2 : eye?.y ?? NaN;
          stageRef.current?.dispatchEvent(new CustomEvent("yumi-cookie-gaze", { detail: null }));
          if (latest.current.mode === "rest" && Math.hypot(event.clientX - x, event.clientY - y) < 82) giveRef.current(pointer.cookie);
        }
        drag.current = null;
        field.current?.removeAttribute("data-dragging");
      }
      if (press?.id === event.pointerId) releaseGather(true);
    };
    /* She reaches for one by herself now and then. She used to eat it, unasked;
       since feeding her is answering its word (Chi, 2026-12-30) she only
       touches it: it gives way, and drifts back to its place. */
    const nudged = (event: Event) => {
      const body = bodies.current.get((event.target as HTMLElement).dataset.floatingCookie ?? "");
      const figure = stageRef.current?.querySelector("[data-yumi-figure]")?.getBoundingClientRect();
      if (!body || !figure || drag.current || gather.current || latest.current.paused || latest.current.asking || latest.current.mode !== "rest") return;
      const dx = body.x - figure.left - figure.width / 2, dy = body.y - figure.top - figure.height / 2, away = Math.hypot(dx, dy) || 1;
      body.vx += (dx / away) * NUDGED; body.vy += (dy / away) * NUDGED;
      body.homing = true;
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointermove", move, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", cancel, true);
    document.addEventListener("yumi-cookie-nudge", nudged);
    document.addEventListener("visibilitychange", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      cancel();
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", cancel, true);
      document.removeEventListener("yumi-cookie-nudge", nudged);
      document.removeEventListener("visibilitychange", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [stageRef]);

  return <OverlayPortal>
    <div ref={field} className={styles.field} data-floating-field="" data-mode={mode} data-paused={paused}
      data-crossing={crossing ? "true" : undefined}
      inert={mode !== "rest" || asking !== null} aria-hidden={mode !== "rest" || undefined}>
      <div ref={setCapsuleHost} className={styles.capsuleHost} aria-hidden="true" />
      {visible.map(cookie => <button type="button" key={cookie.id}
        ref={node => { if (node) buttons.current.set(cookie.id, node); else buttons.current.delete(cookie.id); }}
        className={styles.cookie} data-yumi-cookie="" data-floating-cookie={cookie.id}
        data-hint={cookie.id === hintId ? "feed" : undefined} data-resting={cookie.restsUntil && cookie.id !== asking ? "" : undefined}
        data-tone={variantFor(cookie.id) % 4} data-depth={variantFor(cookie.id) > 6 ? "back" : "front"}
        style={{ "--size": `${SIZES[variantFor(cookie.id)]}px` } as CSSProperties}
        aria-label={cookie.word}
        onPointerDown={event => {
          if (event.isPrimary === false || event.button !== 0 || drag.current) return;
          suppressClick.current = null;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          drag.current = { id: event.pointerId, cookie, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, time: performance.now(), moved: false };
          field.current?.setAttribute("data-dragging", "true");
        }}
        onLostPointerCapture={event => {
          if (drag.current?.id !== event.pointerId) return;
          drag.current = null;
          field.current?.removeAttribute("data-dragging");
          stageRef.current?.dispatchEvent(new CustomEvent("yumi-cookie-gaze", { detail: null }));
        }}
        onClick={event => {
          if (event.detail !== 0 && suppressClick.current === cookie.id) { suppressClick.current = null; return; }
          /* Over one of her little ones a tap is for it, the pet's close-up
             (YumiRingOverlay, yumi-piece-tap; Chi, 2026-12-13). A key on
             the capsule is for its word. */
          const tap = new CustomEvent("yumi-piece-tap", { cancelable: true, detail: { x: event.clientX, y: event.clientY } });
          if (event.detail !== 0 && stageRef.current && !stageRef.current.dispatchEvent(tap)) return;
          give(cookie);
        }}>
        <span aria-hidden="true">{cookieGlyph(cookie, cookie.type === "zhuyin"
          ? phoneticsFor({ text: cookie.sourceText, language: cookie.language })?.zhuyin
          : null)}</span>
      </button>)}
      <span className={styles.gatherRipple} aria-hidden="true" />
      {visible.length > 0 && <div className={styles.controls} data-yumi-protected="">
        <button type="button" className={styles.icon} aria-label={paused ? copy.resume : copy.pause} aria-pressed={paused} onClick={() => {
          clearTimeout(gatherTimer.current);
          gather.current = null;
          field.current?.removeAttribute("data-gathering");
          setPaused(value => !value);
        }}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>
      </div>}
    </div>
  </OverlayPortal>;
}
