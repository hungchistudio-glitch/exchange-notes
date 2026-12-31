"use client";

import { leaseInlineStyles } from "@/lib/ui/inlineStyleLease";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";

import styles from "./SheetMotion.module.css";

const EXIT_DURATION_MS = 380;
const ASKED_AGAIN_MS = 50;

/** How many frames a window that has been opened is waited for, two seconds at sixty a second; then it is let in without being measured. */
const MOST_FRAMES_WAITED = 120;

/*
 * How far down the sheet has to be let go to be dismissed.
 *
 * A fraction of the screen so the gesture means the same thing on every
 * phone, capped so it does not become a long haul on a tall one. Read in two
 * places — the resistance while dragging and the decision on release — and
 * they must agree, which is why it is a function and not two constants.
 */
function dismissThreshold() {
  return Math.min(window.innerHeight * 0.16, 150);
}

type SheetPresentation = "sheet" | "fullscreen";

/*
 * Everything an open sheet has to take away from the page behind it.
 *
 * The panel says aria-modal="true", which is a promise that the rest of the
 * app is unavailable. Nothing was keeping it: Tab walked straight out of the
 * sheet and into the page underneath, and closing left focus wherever it had
 * wandered to rather than on the control that opened the sheet.
 *
 * A stack rather than a flag, because sheets nest — the friend picker opens
 * over the dish sheet — and only the topmost one should be reachable.
 */
/*
 * Where the sheet came from.
 *
 * A sheet that grows out of the row you tapped and shrinks back into it is
 * the whole of what "opening" means on a phone home screen: the thing you
 * touched became the thing you are looking at. A sheet that always rises from
 * the bottom edge is a panel being delivered, which is a different idea and a
 * flatter one.
 *
 * Nothing is passed in. The control that opened a sheet is the one the finger
 * was last on, and — since the focus work below already has to know it — the
 * one focus goes back to when the sheet closes. Reading it here rather than
 * threading an `originRef` through fourteen call sites keeps every existing
 * sheet as it is.
 *
 * pointerdown rather than focus alone: iOS does not focus a button when it is
 * tapped, so focus would find `body` for exactly the readers this is for.
 */
let lastPointerDownTarget: Element | null = null;
let lastPointerDownAt = 0;

if (typeof window !== "undefined") {
  window.addEventListener(
    "pointerdown",
    (event) => {
      lastPointerDownTarget =
        event.target instanceof Element ? event.target : null;
      lastPointerDownAt = performance.now();
    },
    { capture: true, passive: true },
  );
}

/** Controls a sheet can plausibly have been opened from. */
const ORIGIN_CANDIDATE = [
  "button",
  "a[href]",
  "[role='button']",
  "[role='switch']",
  "[role='option']",
  "li",
].join(",");

function findOrigin(fallback: HTMLElement | null): HTMLElement | null {
  const tapped =
    performance.now() - lastPointerDownAt < 1200 ? lastPointerDownTarget : null;

  const candidate = tapped?.closest(ORIGIN_CANDIDATE) ?? fallback;
  if (!(candidate instanceof HTMLElement) || !candidate.isConnected) return null;
  /* What has the focus when nothing has it is the page itself. Nobody tapped
     for this sheet: it rises, rather than grow from the middle of the page. */
  if (candidate === document.body) return null;

  return candidate;
}

/**
 * The transform that puts the panel over its origin, ready to grow out of it.
 *
 * Measured with the panel's own transform switched off for the length of one
 * layout read, because every other answer — unpicking the computed matrix,
 * or deriving the layout box from whichever of the four base transforms is
 * currently winning — is a way of getting the same number wrong later.
 *
 * Returns null when the origin is gone or off screen: a sheet flying in from
 * a point nobody can see is worse than one that simply rises.
 */
function originTransform(panel: HTMLElement, origin: HTMLElement) {
  const originRect = origin.getBoundingClientRect();

  if (originRect.width === 0 || originRect.height === 0) return null;
  if (originRect.bottom < 0 || originRect.top > window.innerHeight) return null;

  panel.setAttribute("data-measuring", "true");
  const panelRect = panel.getBoundingClientRect();
  panel.removeAttribute("data-measuring");

  if (panelRect.width === 0 || panelRect.height === 0) return null;

  /*
   * Uniform, and floored well short of nothing. A row gives about 0.8 and
   * reads as the row opening; an icon button would give 0.08, and a panel of
   * text scaled to a tenth is a smear rather than a sheet on its way.
   */
  const scale = Math.min(
    0.92,
    Math.max(0.42, originRect.width / panelRect.width),
  );

  /*
   * Its top edge on the top edge of what was tapped, and its middle on that
   * one's middle, moved in as far as keeps both its sides on the screen.
   *
   * Not middle on middle up and down as well: a sheet is several times as
   * tall as a row, so half of it stood above the row, off the screen for one
   * near the top, and it came in like a card dropped from there (seen on
   * film, 2026-12-30).
   */
  const half = (panelRect.width * scale) / 2;
  const middle = Math.max(
    half,
    Math.min(originRect.left + originRect.width / 2, window.innerWidth - half),
  );

  return {
    x: middle - (panelRect.left + panelRect.width / 2),
    /* Counted from its lower edge, about which it is scaled (the stylesheet's
       transform-origin): that is the edge it stands on. A line that comes to
       it on its way, a word's pronunciation, makes it taller upwards, as it
       does at rest; counted from the top one, all of it jumped up the page. */
    y: Math.max(0, originRect.top) + panelRect.height * scale - panelRect.bottom,
    scale,
  };
}

function applyOrigin(panel: HTMLElement | null, origin: HTMLElement | null) {
  if (!panel) return;

  const placement = origin ? originTransform(panel, origin) : null;

  if (placement) {
    panel.style.setProperty("--sheet-from-x", `${placement.x}px`);
    panel.style.setProperty("--sheet-from-y", `${placement.y}px`);
    panel.style.setProperty("--sheet-from-scale", `${placement.scale}`);
    panel.setAttribute("data-origin", "true");
  } else {
    panel.removeAttribute("data-origin");
  }

  /*
   * Read, so that this is what the browser has settled last: a movement
   * begins from there. Measuring had it settled at its own place, so that is
   * where every sheet began, and none was seen to grow; and one pulled down
   * and let go jumped back up before it left (until 2026-12-30).
   */
  void panel.offsetWidth;
}

const openPanels: HTMLElement[] = [];
const inertedElements = new Set<Element>();

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/**
 * Makes every body-level subtree except the topmost panel's inert.
 *
 * `inert` is what actually removes the page behind from the tab order, the
 * accessibility tree and hit testing, in one attribute. The Tab handler below
 * is the fallback for browsers without it, and the thing that wraps focus
 * around the ends — inert alone would let Tab escape to the browser chrome.
 */
/*
 * The sheet opened last is drawn on top (2026-11-21).
 *
 * Every sheet's layer is a z-index its own file chose, and inertness goes by
 * the order they opened in: the newest is the one that may be touched. The
 * two disagreed whenever a sheet opened over one with a higher number. The
 * lookup sheet (z-[130]) opened from a news story, then "Report a problem"
 * in its results opened a BottomSheet (z-[100]): the report was drawn
 * underneath, and the lookup, still on top, had just been made inert, so
 * nothing on the screen answered a tap. So a sheet that opens is lifted, on
 * its own layer under <body>, above every other sheet already open, and
 * goes back to its own number when it closes. A sheet that is already
 * higher is left alone.
 */
/** Each lifted sheet's panel → its layer and the z-index it had inline. */
const liftedLayers = new Map<HTMLElement, { layer: HTMLElement; previous: string }>();

function layerOf(panel: HTMLElement) {
  return (Array.from(document.body.children).find((child) => child.contains(panel)) ?? null) as HTMLElement | null;
}

function zIndexOf(element: HTMLElement) {
  const z = Number.parseInt(getComputedStyle(element).zIndex, 10);
  return Number.isFinite(z) ? z : 0;
}

function liftAboveOpenSheets(panel: HTMLElement) {
  const layer = layerOf(panel);
  if (!layer) return;
  let highest = Number.NEGATIVE_INFINITY;
  for (const other of openPanels) {
    if (other === panel) continue;
    const otherLayer = layerOf(other);
    if (otherLayer && otherLayer !== layer) highest = Math.max(highest, zIndexOf(otherLayer));
  }
  if (highest === Number.NEGATIVE_INFINITY || zIndexOf(layer) > highest) return;
  if (!liftedLayers.has(panel)) liftedLayers.set(panel, { layer, previous: layer.style.zIndex });
  layer.style.zIndex = String(highest + 1);
}

/* Kept by panel, not looked up again: by the time a closing sheet's
   cleanup runs, its layer may already be off the page. */
function lowerLayer(panel: HTMLElement) {
  const lifted = liftedLayers.get(panel);
  if (!lifted) return;
  lifted.layer.style.zIndex = lifted.previous;
  liftedLayers.delete(panel);
}

/*
 * A layer a sheet opens over itself is not behind it (2026-12-05).
 *
 * The lookup's camera is portalled to <body> beside the sheet that owns it
 * and drawn above it (z-[150] over z-[130]). Raised by its key, it mounted
 * after this had run and stayed live. Raised with the sheet in one commit —
 * the library's Capture keys open the lookup straight onto it — it mounted
 * first, since a child's effects run before its parent's, and was made
 * inert with the page: on screen, and every tap fell through it to the
 * hidden sheet. Such a layer says so with `data-over-sheets`.
 */
const OVER_SHEETS = "data-over-sheets";

function applyInertness() {
  for (const element of inertedElements) element.removeAttribute("inert");
  inertedElements.clear();

  const top = openPanels[openPanels.length - 1];
  if (!top) return;

  for (const child of Array.from(document.body.children)) {
    if (child.contains(top) || child.hasAttribute(OVER_SHEETS)) continue;
    child.setAttribute("inert", "");
    inertedElements.add(child);
  }
}

/**
 * Makes `panel` the one window in reach: what is behind it is inert, and the
 * focus goes into it and, once it is let go, back to what had it (or to
 * `opener`, where nothing had). Returns what lets it go. A sheet has this
 * from the hook below; Word Yumi's room, which has a look and an entrance of
 * its own, asks for it here (2026-12-31).
 */
export function holdPageBehind(panel: HTMLElement, opener?: () => HTMLElement | null): () => void {
  /*
   * body does not count as "where focus was".
   *
   * iOS does not focus a button when it is tapped, so for a reader on a
   * phone document.activeElement is the document itself — and handing focus
   * back to <body> is the same as dropping it. The control the finger was
   * on is already known for the entrance, and it is the honest answer to
   * "what was the reader using before this opened".
   */
  const previouslyFocused =
    document.activeElement instanceof HTMLElement
    && document.activeElement !== document.body
      ? document.activeElement
      : null;

  openPanels.push(panel);
  liftAboveOpenSheets(panel);
  applyInertness();

  if (!panel.contains(document.activeElement)) {
    panel.focus({ preventScroll: true });
  }

  return () => {
    const index = openPanels.indexOf(panel);
    if (index !== -1) openPanels.splice(index, 1);
    lowerLayer(panel);
    applyInertness();

    // Only if it is still on the page, and still somewhere focus can go.
    const returnTo = previouslyFocused ?? opener?.() ?? null;

    if (returnTo && returnTo.isConnected) {
      returnTo.focus({ preventScroll: true });
    }
  };
}

/** Whether it is the window opened last, the one a key pressed now is meant for. */
export const isTopWindow = (panel: HTMLElement | null) => panel !== null && openPanels[openPanels.length - 1] === panel;

let bodyLockCount = 0;
let previousBodyOverflow = "";
let previousBodyOverscroll = "";
let previousBodyPosition = "";
let previousBodyTop = "";
let previousBodyLeft = "";
let previousBodyRight = "";
let previousBodyWidth = "";
let lockedWindowScrollY = 0;
let releaseScrollStyles: (() => void) | null = null;

function lockBodyScroll() {
  if (bodyLockCount === 0) {
    const body = document.body;
    const root = document.documentElement;
    const overflow = body.style.overflow;

    // Never remember a locked state as the value to restore. If something
    // else hid overflow first, storing "hidden" here means releasing this
    // lock re-applies it — and the page stays unscrollable for good once the
    // other holder lets go. That is exactly what stranded the capture screen
    // after taking a photo.
    previousBodyOverflow = overflow === "hidden" ? "" : overflow;
    previousBodyOverscroll = body.style.overscrollBehavior;
    previousBodyPosition = body.style.position;
    previousBodyTop = body.style.top;
    previousBodyLeft = body.style.left;
    previousBodyRight = body.style.right;
    previousBodyWidth = body.style.width;
    lockedWindowScrollY = window.scrollY;

    /*
     * The protected app no longer scrolls the document; it scrolls this one
     * viewport-sized element. Locking only body therefore leaves the actual
     * page free to move under a sheet. Hold both layers: the app scroller for
     * signed-in routes, and html/body for public overlays and iOS rubber-band
     * gestures at the root edge.
     */
    const scroller = document.querySelector<HTMLElement>("[data-app-scroll-viewport]");
    const releaseRoot = leaseInlineStyles(root, { overflow: "hidden", "overscroll-behavior": "none", "scroll-behavior": "auto" });
    const releaseApp = scroller ? leaseInlineStyles(scroller, { "overflow-y": "hidden", "overscroll-behavior": "none" }) : null;
    releaseScrollStyles = () => { releaseRoot(); releaseApp?.(); };
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    body.style.position = "fixed";
    body.style.top = `-${lockedWindowScrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
  }

  bodyLockCount += 1;
}

function unlockBodyScroll() {
  bodyLockCount = Math.max(0, bodyLockCount - 1);

  if (bodyLockCount === 0) {
    const body = document.body;
    body.style.overflow = previousBodyOverflow;
    body.style.overscrollBehavior = previousBodyOverscroll;
    body.style.position = previousBodyPosition;
    body.style.top = previousBodyTop;
    body.style.left = previousBodyLeft;
    body.style.right = previousBodyRight;
    body.style.width = previousBodyWidth;

    /* Avoid the global smooth-scroll rule animating the page back into place. */
    if (lockedWindowScrollY !== 0) {
      window.scrollTo(0, lockedWindowScrollY);
    }
    releaseScrollStyles?.();
    releaseScrollStyles = null;
  }
}

type DragPointer = {
  id: number;
  startY: number;
  lastY: number;
  lastTime: number;
  currentY: number;
  velocityY: number;
};

const EMPTY_STYLE: CSSProperties = {};

export default function useSheetMotion({
  open = true,
  onClose,
  closeDisabled = false,
  presentation = "sheet",
}: {
  open?: boolean;
  onClose: () => void;
  closeDisabled?: boolean;
  presentation?: SheetPresentation;
}) {
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);
  const [settled, setSettled] = useState(false);
  const [closing, setClosing] = useState(false);
  /* =========================================================
     The drag is written to the DOM, not to React

     These were two useState values set on every pointermove. A finger on an
     iPhone produces pointer events at up to 120Hz, so dragging a sheet
     re-rendered the sheet and its entire subtree — every choice card, every
     row, the whole vocabulary detail — a hundred-odd times a second, to move
     one element by a few pixels.

     Both values only ever reach CSS custom properties, and a custom property
     written straight onto the node does the same thing without a render. The
     defaults live in SheetMotion.module.css, so clearing the property is how
     the drag resets — there is no value to keep in sync anywhere.

     `dragging` stays state: it flips twice per gesture and real things
     besides the transform read it.
     ========================================================= */
  const backdropRef = useRef<HTMLElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frameRef = useRef<number | null>(null);
  const secondFrameRef = useRef<number | null>(null);
  const closingRef = useRef(false);
  const pointerRef = useRef<DragPointer | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const originRef = useRef<HTMLElement | null>(null);
  /** Let in, and neither there yet nor taken hold of. */
  const arrivingRef = useRef(false);
  /*
   * Two heights for a long sheet (Chi, 2026-11-29: 長內容的視窗改兩段): one
   * taller than most of the screen opens half way, is pulled up to its
   * whole height, and is let down to half before it closes. A short sheet
   * has its one height. The half is a smaller max-height (its footer, the
   * sheet's actions, stays in view), written as data-detent.
   */
  const detentRef = useRef<"full" | "half">("full");
  const hasHalfRef = useRef(false);

  // A callback ref so it can be spread onto whatever element a sheet uses for
  // its panel — a section, a div — without the hook having to know which.
  const setPanelRef = useCallback((node: HTMLElement | null) => {
    panelRef.current = node;
  }, []);

  const setBackdropRef = useCallback((node: HTMLElement | null) => {
    backdropRef.current = node;
  }, []);

  /**
   * Where the sheet is under the finger, and how far the scrim has lifted.
   *
   * Passing null puts both back to the stylesheet's own values, which is what
   * "not being dragged" is — rather than a zero this hook has to remember.
   */
  const writeDrag = useCallback(
    (drag: { y: number; progress: number } | null) => {
      const panel = panelRef.current;
      const backdrop = backdropRef.current;

      /*
       * The panel's position is its own `transform`, not a custom property
       * (2026-11-21, the animation-performance skill). A custom property is
       * inherited, so setting one on the panel restyled every element inside
       * it on every pointermove: a vocabulary detail or a settings sheet is
       * hundreds of nodes, and the drag got heavier the fuller the sheet.
       * A transform touches the panel alone. Every visible state in
       * SheetMotion.module.css rests at translate3d(0, 0, 0) with an
       * identity scale, so this is the same picture the stylesheet drew.
       * The scrim has no children, so its variable costs nothing.
       */
      if (!drag) {
        panel?.style.removeProperty("transform");
        backdrop?.style.removeProperty("--sheet-drag-progress");
        return;
      }

      arrivingRef.current = false;
      if (panel) panel.style.transform = `translate3d(0, ${drag.y}px, 0)`;
      backdrop?.style.setProperty("--sheet-drag-progress", `${drag.progress}`);
    },
    [],
  );

  const setDetent = useCallback((detent: "full" | "half") => {
    detentRef.current = detent;
    const panel = panelRef.current;
    if (!panel) return;
    // Kept on a long sheet at either height, so the change between them is animated both ways.
    if (hasHalfRef.current) panel.setAttribute("data-detent", detent);
    else panel.removeAttribute("data-detent");
  }, []);

  /* Measured as it opens, before it is seen: does this sheet open half way? */
  const measureDetents = useCallback(() => {
    hasHalfRef.current = false;
    setDetent("full");
    const panel = panelRef.current;
    if (!panel || presentation !== "sheet" || window.innerWidth >= 640 || closeDisabled) return;
    if (panel.offsetHeight > window.innerHeight * 0.7) {
      hasHalfRef.current = true;
      setDetent("half");
      /*
       * Read once more, so that it is half way already when it is let in. It
       * used to shrink there on its way in, and only the page itself can draw
       * a height: what brings the window in goes on without the page, so a
       * busy phone showed it whole until it had a moment (until 2026-12-30).
       */
      void panel.offsetHeight;
    }
  }, [closeDisabled, presentation, setDetent]);

  const clearMotionTimers = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (secondFrameRef.current !== null) {
      cancelAnimationFrame(secondFrameRef.current);
      secondFrameRef.current = null;
    }
  }, []);

  const animationDuration = useCallback(() => {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 1
      : EXIT_DURATION_MS;
  }, []);

  const settleAfterMotion = useCallback(() => {
    /* On a busy phone it sets out late. Told that it has arrived while it is on
       its way, it sets out again from there, slowly at first, and is seen to
       falter: so it is asked, and not only timed. */
    const rest = () => {
      const moving = panelRef.current?.getAnimations?.()
        .some((each) => (each as CSSTransition).transitionProperty === "transform");
      if (moving) {
        settleTimerRef.current = setTimeout(rest, ASKED_AGAIN_MS);
        return;
      }
      settleTimerRef.current = null;
      arrivingRef.current = false;
      setSettled(true);
    };

    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(rest, animationDuration());
  }, [animationDuration]);

  /*
   * Where it goes back to: measured again rather than reused. The page behind
   * is frozen while a sheet is up, but it need not be where it was when the
   * sheet opened — a new sheet may have replaced the list, the row may have
   * been the last one and since been removed, or the sheet itself has been
   * pulled up to its whole height. If the row is gone, applyOrigin drops the
   * attribute and the sheet leaves the ordinary way.
   *
   * Not while it is still on its way in, nor when it is leaving already and
   * its page closes it too. To be measured it has to stop, and it stops at its
   * own place; what was measured a moment ago still holds, and it goes there
   * from wherever it has got to.
   */
  const aimBack = useCallback(() => {
    const panel = panelRef.current;
    if (!arrivingRef.current && panel?.dataset.visible === "true") {
      applyOrigin(panel, originRef.current);
    }
    arrivingRef.current = false;
  }, []);

  const requestClose = useCallback(() => {
    if (closingRef.current || closeDisabled) return;

    closingRef.current = true;
    pointerRef.current = null;
    aimBack();
    setClosing(true);
    setSettled(false);
    setDragging(false);
    writeDrag(null);
    setVisible(false);
    clearMotionTimers();

    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setRendered(false);
      writeDrag(null);
      onClose();
      closingRef.current = false;
      setClosing(false);
    }, animationDuration());
  }, [aimBack, animationDuration, clearMotionTimers, closeDisabled, onClose, writeDrag]);

  /* For the finger below, whose gesture must outlive a render. A window that
     belongs to the screen it opened over (the conversation's "delete?") is
     drawn again as the drag begins, with a new `onClose`: hung on that, the
     listeners were replaced under the finger, and every other pull did
     nothing (until 2026-12-30). */
  const closeByFinger = useEffectEvent(requestClose);

  useEffect(() => {
    if (open) {
      clearMotionTimers();
      closingRef.current = false;
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        setClosing(false);
        setSettled(false);
        setRendered(true);
        writeDrag(null);
        /*
         * Measured and let in on the next frame, or on the first that finds
         * the window in the page. A busy phone has not drawn it by the next:
         * there was nothing to measure, and it stood at its whole height at
         * once, without its slide (until 2026-12-30).
         */
        const letIn = (waited: number) => {
          secondFrameRef.current = requestAnimationFrame(() => {
            secondFrameRef.current = null;
            if (!panelRef.current && waited < MOST_FRAMES_WAITED) {
              letIn(waited + 1);
              return;
            }
            measureDetents();
            /* Half way it stands lower, and so is its way there from the row
               it grows out of; and one drawn late has not been over it yet. */
            applyOrigin(panelRef.current, originRef.current);
            arrivingRef.current = true;
            setVisible(true);
            settleAfterMotion();
          });
        };
        letIn(0);
      });
      return;
    }

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      aimBack();
      setClosing(true);
      setSettled(false);
      setVisible(false);
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        setRendered(false);
        writeDrag(null);
        setClosing(false);
      }, animationDuration());
    });
  }, [aimBack, animationDuration, clearMotionTimers, measureDetents, open, settleAfterMotion, writeDrag]);

  useEffect(() => {
    if (!rendered) return;
    lockBodyScroll();
    return unlockBodyScroll;
  }, [rendered]);

  useEffect(() => {
    if (!rendered) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") requestClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [rendered, requestClose]);

  /*
   * Focus goes in when the sheet arrives and comes back when it leaves.
   *
   * The panel itself, not the first field in it: several sheets focus their
   * own input on purpose and a couple deliberately do not, because raising
   * the keyboard during an entrance is its own kind of rough. Hence the
   * guard — if the sheet has already put focus somewhere inside itself, that
   * was a decision, and this leaves it alone.
   */
  /*
   * Before the first paint, not after it.
   *
   * The panel is in the document by the time a layout effect runs and the
   * browser has not drawn it yet, which is the only moment the "from" state
   * can be installed without a frame of the sheet sitting somewhere else
   * first. An ordinary effect is one paint too late.
   */
  useLayoutEffect(() => {
    if (!rendered) return;

    /*
     * On `rendered` alone, not on "rendered and not yet visible". The two
     * happen a frame apart and the panel has to be measured in between — but
     * a guard that depends on catching that gap is a guard that fails the
     * moment the two land in one commit. Writing the offsets while the sheet
     * is already open costs nothing: the visible rule wins until it closes,
     * and then they are exactly what the closing rule needs.
     */
    originRef.current = findOrigin(
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
    );

    applyOrigin(panelRef.current, originRef.current);
  }, [rendered]);

  useEffect(() => {
    if (!rendered) return;

    const panel = panelRef.current;
    if (!panel) return;

    return holdPageBehind(panel, () => originRef.current);
  }, [rendered]);

  /*
   * Tab stays inside. `inert` already stops it reaching the page behind; this
   * is what stops it reaching the browser's own chrome, and what wraps it
   * from the last control back to the first.
   */
  useEffect(() => {
    if (!rendered) return;

    function handleTab(event: KeyboardEvent) {
      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel || !isTopWindow(panel)) return;

      const stops = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((node) => !node.hasAttribute("hidden"));

      if (stops.length === 0) {
        event.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }

      const first = stops[0];
      const last = stops[stops.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleTab);
    return () => window.removeEventListener("keydown", handleTab);
  }, [rendered]);

  useEffect(() => clearMotionTimers, [clearMotionTimers]);

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (closingRef.current || closeDisabled || event.button !== 0) return;
    // A finger drags the whole sheet (the effect below); the handle is for a mouse or a pen.
    if (event.pointerType === "touch") return;

    // The sheet header doubles as the drag handle and also holds the close
    // button. Capturing the pointer retargets pointerup to the header, so the
    // browser never finds a common target for a click and the button silently
    // stops working. Let the press through instead of starting a drag.
    // Element rather than HTMLElement: the close button's icon is an <svg>,
    // so a press usually lands on an SVGElement, which is an Element but not
    // an HTMLElement. Narrowing to HTMLElement here would skip the guard for
    // the exact press this exists to protect.
    const target = event.target;
    if (
      target instanceof Element
      && target.closest("button, a, input, select, textarea, [role='button']")
    ) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    pointerRef.current = {
      id: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: performance.now(),
      currentY: 0,
      velocityY: 0,
    };
    setSettled(false);
    setDragging(true);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.id !== event.pointerId) return;

    event.preventDefault();
    const now = performance.now();
    const elapsed = Math.max(1, now - pointer.lastTime);
    const instantVelocity = (event.clientY - pointer.lastY) / elapsed;
    const rawY = event.clientY - pointer.startY;
    const threshold = dismissThreshold();

    /*
     * Upward is rubber — the sheet is already as far up as it goes.
     *
     * Downward tracks the finger exactly until the dismiss threshold, then
     * takes on resistance. That change of feel *is* the signal that letting
     * go now will dismiss: the sheet tells the reader where the edge is by
     * getting heavier at it, rather than by leaving while they are still
     * holding it.
     *
     * It used to call requestClose() from right here, mid-gesture. The sheet
     * left from under the finger the instant the threshold was crossed, and
     * there was no way to change your mind by dragging back up — which is
     * the whole reason a threshold is judged on release everywhere else.
     */
    const nextY = rawY < 0
      ? -Math.min(Math.abs(rawY) * 0.12, 18)
      : rawY > threshold
        ? threshold + (rawY - threshold) * 0.5
        : rawY;

    pointer.lastY = event.clientY;
    pointer.lastTime = now;
    pointer.currentY = nextY;
    pointer.velocityY = pointer.velocityY * 0.64 + instantVelocity * 0.36;
    writeDrag({
      y: nextY,
      progress: Math.min(1, Math.max(0, nextY) / threshold),
    });
  }

  function finishPointer(event: ReactPointerEvent<HTMLElement>) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.id !== event.pointerId) return;

    pointerRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);

    const projectedY = pointer.currentY + pointer.velocityY * 180;
    if (projectedY > dismissThreshold() || pointer.velocityY > 0.62) {
      // A long sheet at its whole height goes down to half first.
      if (detentRef.current === "full" && hasHalfRef.current) {
        setDetent("half");
        writeDrag(null);
        settleAfterMotion();
        return;
      }
      requestClose();
      return;
    }
    if ((projectedY < -60 || pointer.velocityY < -0.5) && detentRef.current === "half") setDetent("full");

    writeDrag(null);
    settleAfterMotion();
  }

  /* =========================================================
     The whole sheet answers a finger, not only its bar (Chi, 2026-11-29:
     應該只要拉該視窗就可以展開，目前一定要點到那個 bar 才可以使用; chose
     像 iPhone 一樣)

     - A vertical drag decides itself after a few pixels; a sideways one (a
       row of chips, a carousel) is left alone, and so is anything that does
       its own dragging (touch-action: none or pan-x, a range input, or
       [data-sheet-no-drag]).
     - Down, with what it started on scrolled to the top: the sheet follows
       and, let go past the line, steps down (whole → half on a long sheet,
       else closed). Up, while it is half way: it follows and steps up.
       Otherwise the content scrolls as it always did.
     - A drag that began on a button is a drag: the click is swallowed.
     Touch events, because only a non-passive touchmove can stop the page
     scrolling at the moment the sheet takes the gesture.
     ========================================================= */
  useEffect(() => {
    const panel = panelRef.current;
    if (!rendered || !panel) return;
    type Gesture = { x: number; y: number; lastY: number; lastTime: number; velocity: number; dy: number; mode: "undecided" | "sheet" | "content" | "sideways"; scroller: HTMLElement | null };
    let gesture: Gesture | null = null;
    let swallowClick = false;

    const scrollerFrom = (target: EventTarget | null) => {
      for (let element = target instanceof Element ? target : null; element && element !== panel.parentElement; element = element.parentElement) {
        if (element instanceof HTMLElement) {
          const overflow = getComputedStyle(element).overflowY;
          if ((overflow === "auto" || overflow === "scroll") && element.scrollHeight > element.clientHeight + 1) return element;
        }
        if (element === panel) break;
      }
      return null;
    };
    const dragsItself = (target: EventTarget | null) => {
      for (let element = target instanceof Element ? target : null; element && element !== panel; element = element.parentElement) {
        // The bar and the header are the sheet's own handle: they drag it.
        if (element.classList.contains(styles.handle)) return false;
        if (element.matches("input[type=range], [data-sheet-no-drag]")) return true;
        const touchAction = getComputedStyle(element).touchAction;
        if (touchAction === "none" || touchAction === "pan-x") return true;
      }
      return false;
    };

    const onTouchStart = (event: TouchEvent) => {
      if (closingRef.current || closeDisabled || event.touches.length !== 1 || dragsItself(event.target)) {
        gesture = null;
        return;
      }
      const touch = event.touches[0];
      gesture = { x: touch.clientX, y: touch.clientY, lastY: touch.clientY, lastTime: performance.now(), velocity: 0, dy: 0, mode: "undecided", scroller: scrollerFrom(event.target) };
    };
    const onTouchMove = (event: TouchEvent) => {
      const g = gesture;
      const touch = event.touches[0];
      if (!g || !touch) return;
      const now = performance.now();
      g.velocity = g.velocity * 0.64 + ((touch.clientY - g.lastY) / Math.max(1, now - g.lastTime)) * 0.36;
      g.lastY = touch.clientY;
      g.lastTime = now;
      if (g.mode === "undecided") {
        const dy = touch.clientY - g.y;
        const dx = touch.clientX - g.x;
        if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
        if (Math.abs(dx) > Math.abs(dy)) g.mode = "sideways";
        else if (dy > 0 ? (g.scroller?.scrollTop ?? 0) <= 0 : detentRef.current === "half") g.mode = "sheet";
        else g.mode = "content";
        if (g.mode !== "sheet") return;
        // Measured from where the sheet took it, so it does not jump.
        g.y = touch.clientY;
        setSettled(false);
        setDragging(true);
      }
      if (g.mode !== "sheet") return;
      if (event.cancelable) event.preventDefault();
      const rawY = touch.clientY - g.y;
      g.dy = rawY;
      const threshold = dismissThreshold();
      const y = rawY < 0
        ? detentRef.current === "half" ? rawY * 0.45 : -Math.min(Math.abs(rawY) * 0.12, 18)
        : rawY > threshold ? threshold + (rawY - threshold) * 0.5 : rawY;
      writeDrag({ y, progress: Math.min(1, Math.max(0, y) / threshold) });
    };
    const onTouchEnd = () => {
      const g = gesture;
      gesture = null;
      if (!g || g.mode !== "sheet") return;
      setDragging(false);
      swallowClick = true;
      window.setTimeout(() => {
        swallowClick = false;
      }, 0);
      const projected = g.dy + g.velocity * 180;
      if (projected > dismissThreshold() || g.velocity > 0.62) {
        if (detentRef.current === "full" && hasHalfRef.current) {
          setDetent("half");
        } else {
          closeByFinger();
          return;
        }
      } else if ((projected < -60 || g.velocity < -0.5) && detentRef.current === "half") {
        setDetent("full");
      }
      writeDrag(null);
      settleAfterMotion();
    };
    const onClick = (event: MouseEvent) => {
      if (!swallowClick) return;
      event.preventDefault();
      event.stopPropagation();
      swallowClick = false;
    };

    panel.addEventListener("touchstart", onTouchStart, { passive: true });
    panel.addEventListener("touchmove", onTouchMove, { passive: false });
    panel.addEventListener("touchend", onTouchEnd);
    panel.addEventListener("touchcancel", onTouchEnd);
    panel.addEventListener("click", onClick, true);
    return () => {
      panel.removeEventListener("touchstart", onTouchStart);
      panel.removeEventListener("touchmove", onTouchMove);
      panel.removeEventListener("touchend", onTouchEnd);
      panel.removeEventListener("touchcancel", onTouchEnd);
      panel.removeEventListener("click", onClick, true);
    };
  }, [closeDisabled, rendered, setDetent, settleAfterMotion, writeDrag]);

  function cancelPointer(event: ReactPointerEvent<HTMLElement>) {
    const pointer = pointerRef.current;
    if (!pointer || pointer.id !== event.pointerId) return;

    pointerRef.current = null;
    setDragging(false);
    writeDrag(null);
    settleAfterMotion();
  }

  return {
    rendered,
    visible,
    settled,
    dragging,
    requestClose,
    /* How it comes and goes, and what it is made of at night (app/cosmic.css). */
    backdropClassName: `${styles.backdrop} cosmic-sheet-scrim`,
    panelClassName: styles.panel,
    handleClassName: styles.handle,
    backdropProps: {
      ref: setBackdropRef,
      "data-visible": visible ? "true" : "false",
      /*
       * The scrim lifts as the sheet is pulled down, so the gesture is
       * answered on the frame it happens rather than only when it ends. With
       * the dismissal now judged on release (see handlePointerMove), this is
       * what tells the reader the drag is being received at all.
       */
      "data-dragging": dragging ? "true" : "false",
    },
    panelRef,
    panelProps: {
      ref: setPanelRef,
      // So the panel itself can hold focus while a sheet is open.
      tabIndex: -1,
      "data-visible": visible ? "true" : "false",
      "data-dragging": dragging ? "true" : "false",
      "data-settled": settled ? "true" : "false",
      "data-closing": closing ? "true" : "false",
      "data-presentation": presentation,
      /*
       * Kept, and kept empty: callers spread it into their own style object,
       * and the drag value it used to carry is now written straight to the
       * node. The stylesheet declares the resting values.
       */
      style: EMPTY_STYLE,
    },
    handleProps: {
      "data-dragging": dragging ? "true" : "false",
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: finishPointer,
      onPointerCancel: cancelPointer,
      onLostPointerCapture: finishPointer,
    },
  };
}
