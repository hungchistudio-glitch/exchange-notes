import { scramble } from "@/lib/motion/scramble";

/* =========================================================
   The sign-in card lights up from Yumi's orbit (Chi, 2026-12-02: 軌道點火 —
   利用現有 UI 去發想)

   Made of the card's own parts, nothing added:
     1. Yumi's orbit is drawn in one stroke and the gold star runs a lap.
     2. Yumi opens her eye and blinks.
     3. The languages decode across, then "Exchange Notes".
     4. The line under it settles in; the Google key floats up, a light
        sweeping over it once; the terms last.

   About two seconds. The CSS (LoginScreen.module.css) does the movement;
   this decodes the text in place and blinks her. A card that comes out of
   the landing page's eye waits, hidden, until it is shown, and plays then.
   Reduced motion: shown as it is.
   ========================================================= */

const LANGS_AT = 650;
const LANGS_MS = 520;
const TITLE_AT = 1000;
const TITLE_MS = 480;
const BLINK_AT = 620;
const END = 2300;
/** Longest wait for a card coming out of the landing page's eye. */
const SHOWN_WITHIN_MS = 3200;

/** Closes and opens every lid on the card's Yumi (both of her looks). */
export function blinkYumi(scope: ParentNode) {
  const lids = scope.querySelectorAll<SVGElement>(".yumi-blink-upper, .yumi-blink-lower");
  lids.forEach((lid) => {
    const upper = lid.classList.contains("yumi-blink-upper");
    const open = upper ? "translateY(-82px)" : "translateY(12px)";
    lid.animate?.(
      [
        { transform: open, opacity: 0 },
        { transform: "translateY(-2px)", opacity: 1, offset: 0.45 },
        { transform: "translateY(-2px)", opacity: 1, offset: 0.6 },
        { transform: open, opacity: 0 },
      ],
      { duration: 240, easing: "ease-in-out" },
    );
  });
}

/**
 * Plays the ignition on a card marked `data-ignite="wait"`. Returns a stop:
 * called before the end, it puts the text back and leaves the card waiting
 * for the next mount to play it whole (React's development double mount).
 */
export function playLoginIgnition(card: HTMLElement): () => void {
  const done = () => card.setAttribute("data-ignite", "done");
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
  if (reduced || typeof requestAnimationFrame !== "function") {
    done();
    return () => {};
  }

  // The texts it decodes, as React's own text nodes, rewritten in place.
  const texts = (
    [
      ["[data-ignite-langs]", LANGS_AT, LANGS_MS],
      ["[data-ignite-title]", TITLE_AT, TITLE_MS],
    ] as const
  ).flatMap(([selector, at, ms]) => {
    const node = card.querySelector(selector)?.firstChild;
    return node && node.nodeType === Node.TEXT_NODE ? [{ node, text: node.nodeValue ?? "", at, ms }] : [];
  });

  let frame = 0;
  let start = 0;
  let blinked = false;
  const waitedFrom = performance.now();

  const restore = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    for (const entry of texts) entry.node.nodeValue = entry.text;
  };

  const tick = (now: number) => {
    if (!start) {
      // Out of the landing page's eye, the card is held at opacity 0 until
      // the scan line reaches it: light it once it can be seen.
      const hidden = Number(getComputedStyle(card).opacity) < 0.5;
      if (hidden && now - waitedFrom < SHOWN_WITHIN_MS) {
        frame = requestAnimationFrame(tick);
        return;
      }
      start = now;
      card.setAttribute("data-ignite", "play");
    }
    const t = now - start;
    for (const entry of texts) {
      const p = (t - entry.at) / entry.ms;
      const next = p <= 0 ? scramble(entry.text, 0) : scramble(entry.text, p);
      if (entry.node.nodeValue !== next) entry.node.nodeValue = next;
    }
    if (!blinked && t >= BLINK_AT) {
      blinked = true;
      blinkYumi(card);
    }
    if (t >= END) {
      restore();
      done();
      return;
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return () => {
    if (!frame) return;
    restore();
    card.setAttribute("data-ignite", "wait");
  };
}
