import { requestCapsuleThrow } from "@/lib/home/capsuleThrow";
import { borrowText } from "@/lib/motion/borrowText";
import { scramble } from "@/lib/motion/scramble";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";

/* =========================================================
   Home's own arrival, after the opening (Chi, 2026-12-02: 主頁開場細節;
   all four, and only with the opening)

     0.00 s  駕駛艙點燈 — the keys at the top power on one by one, left to
             right: a flicker, a flash, a ring, a click a little higher
             each time. The counts under her (messages, friends, review)
             pop in last, once the console is up.
     0.15 s  膠囊從 Yumi 撒出 — the capsules leave her one after another on
             arcs to where they float, the words due today last
             (lib/home/capsuleThrow.ts; the field does the flying).
     0.20 s  數字與時鐘解碼 — the date and time decode, digits spinning
             before they settle; the review count rolls up from 0
             (RollingNumber); Cosmic's readings count up.
     0.75 s  搜尋列寫出你的字 — the search field's hint writes one of the
             reader's own words, holds it, rubs it out and gives the usual
             hint back: this is where you ask.

   After a sign-in the relay (lib/home/signInRelay.ts) already brings her in
   and runs a star over the keys, so then the keys are left to it and the
   rest waits for her to land.

   The keys are lit through their own `opacity`/`filter`/`scale`, by WAAPI
   with fill "backwards" so they are dark from the first frame; text is
   decoded on React's own text nodes and handed back exactly as it was. A
   tap or a key press anywhere ends it all at once, finished. About 2.6 s.
   ========================================================= */

const GOLD = "#8bc4df";

const KEYS = [
  "[data-home-word-yumi-key]",
  "[data-home-hangyumi-key]",
  "[data-home-shop-key]",
  "[data-home-mode-portal]",
  '[data-coach-target="cosmic-orbit-key"]',
];

const SEARCH_INPUTS = [
  '[data-coach-target="search-field"] input',
  '[data-coach-target="cosmic-omni"] input',
];

type Options = {
  /** One of the reader's own words, for the search field to write. */
  word: string | null;
  /** The sign-in relay is about to play: it has the keys. */
  afterRelay?: boolean;
};

function shown(el: Element): DOMRect | null {
  const box = el.getBoundingClientRect();
  if (box.width < 2 || box.height < 2) return null;
  // Tucked away (the keys step aside under the tour's card, a sheet, a search).
  if (getComputedStyle(el).visibility === "hidden") return null;
  if (box.bottom < 0 || box.top > window.innerHeight || box.right < 0 || box.left > window.innerWidth) return null;
  return box;
}

/** Every text node under `root` that says something. */
function textNodes(root: Element): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if ((node as Text).nodeValue?.trim()) out.push(node as Text);
  }
  return out;
}

/** scramble(), with the digits spinning too, as a clock's would. */
function decodeFrame(text: string, p: number): string {
  if (p >= 1) return text;
  const noisy = Array.from(scramble(text, p));
  const settled = Math.floor(noisy.length * Math.max(0, p));
  return noisy.map((char, i) => (i >= settled && /\d/.test(char) ? String(Math.floor(Math.random() * 10)) : char)).join("");
}

export function playHomeOpening({ word, afterRelay = false }: Options): () => void {
  const animations: Animation[] = [];
  const timers: number[] = [];
  const frames = new Set<number>();
  const restores: (() => void)[] = [];
  let ended = false;

  const play = (el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
    const a = el.animate?.(keyframes, options);
    if (a) animations.push(a);
    return a;
  };
  const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));
  const shift = afterRelay ? 900 : 0;

  const layer = document.createElement("div");
  layer.setAttribute("data-home-opening", "");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", zIndex: "59", pointerEvents: "none", overflow: "hidden" });
  document.body.appendChild(layer);

  /* ── 駕駛艙點燈 ─────────────────────────────────────────── */
  const keys: { el: HTMLElement; box: DOMRect }[] = [];
  for (const selector of KEYS) {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      const box = shown(el);
      if (box) keys.push({ el, box });
    }
  }
  keys.sort((a, b) => a.box.left - b.box.left || a.box.top - b.box.top);
  const KEY_GAP = 120;
  if (!afterRelay) {
    keys.forEach(({ el, box }, i) => {
      const delay = 60 + i * KEY_GAP;
      play(
        el,
        [
          { opacity: 0, filter: "brightness(1)", scale: "0.92" },
          { opacity: 0.7, filter: "brightness(1.9)", scale: "1", offset: 0.18 },
          { opacity: 0.15, filter: "brightness(1)", offset: 0.3 },
          { opacity: 1, filter: "brightness(1.7)", scale: "1.05", offset: 0.45 },
          { opacity: 1, filter: "brightness(1)", scale: "1" },
        ],
        { duration: 520, delay, easing: "ease-out", fill: "backwards" },
      );
      later(delay + 230, () => {
        interfaceSounds.power(i);
        const ring = document.createElement("i");
        const size = Math.max(box.width, box.height) + 10;
        Object.assign(ring.style, {
          position: "absolute",
          left: `${box.left + box.width / 2 - size / 2}px`,
          top: `${box.top + box.height / 2 - size / 2}px`,
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: "50%",
          border: `1.5px solid ${GOLD}`,
          boxShadow: `0 0 12px ${GOLD}66`,
        });
        layer.appendChild(ring);
        play(ring, [{ opacity: 0.9, scale: "0.8" }, { opacity: 0, scale: "1.35" }], {
          duration: 560,
          easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
          fill: "forwards",
        });
      });
    });
  }

  /* The counts under her, once the console is up. */
  const noticesAt = afterRelay ? shift + 500 : 60 + keys.length * KEY_GAP + 260;
  document.querySelectorAll<HTMLElement>("[data-home-notice]").forEach((el, i) => {
    /* A chip pops up; the review key, as wide as the column, only settles. */
    const [small, over] = el.hasAttribute("data-home-review") ? ["0.92", "1.015"] : ["0.6", "1.12"];
    play(
      el,
      [
        { opacity: 0, scale: small },
        { opacity: 1, scale: over, offset: 0.6 },
        { opacity: 1, scale: "1" },
      ],
      { duration: 420, delay: noticesAt + i * 90, easing: "cubic-bezier(0.3, 1.4, 0.5, 1)", fill: "backwards" },
    );
  });

  /* ── 膠囊從 Yumi 撒出 ──────────────────────────────────── */
  requestCapsuleThrow(150 + shift);

  /* ── 數字與時鐘解碼 ────────────────────────────────────── */
  const decode = (el: Element, startAt: number, length: number) => {
    const nodes = textNodes(el).map(borrowText);
    if (!nodes.length) return;
    // Scrambled from the first frame, so the true text never shows first.
    for (const node of nodes) node.write(decodeFrame(node.original, 0));
    let done = false;
    // Handed back only if still mid-decode: once done, the clock owns it again.
    restores.push(() => {
      if (!done) for (const node of nodes) node.giveBack();
    });
    const begin = performance.now() + startAt;
    let last = 0;
    const tick = (now: number) => {
      const p = (now - begin) / length;
      // Changing glyphs every frame is a blur; every 50 ms is a readout.
      if (p >= 1 || now - last > 50) {
        last = now;
        // The minute turned meanwhile: the clock is React's again.
        for (const node of nodes) if (!node.write(decodeFrame(node.original, Math.max(0, p)))) done = true;
      }
      if (p >= 1) done = true;
      if (!done && !ended) frames.add(requestAnimationFrame(tick));
    };
    frames.add(requestAnimationFrame(tick));
  };
  document.querySelectorAll("[data-home-when]").forEach((el) => decode(el, 200 + shift, 750));

  // Cosmic's readings, counting up.
  document.querySelectorAll("[data-home-count]").forEach((el) => {
    const nodes = textNodes(el);
    const node = nodes[0];
    const text = node?.nodeValue ?? "";
    const target = Number(text.replace(/[^\d]/g, ""));
    if (!node || !Number.isFinite(target) || target <= 0) return;
    const begin = performance.now() + 200 + shift;
    const length = Math.min(900, 380 + target * 8);
    const borrowed = borrowText(node);
    borrowed.write("0");
    let done = false;
    restores.push(() => {
      if (!done) borrowed.giveBack();
    });
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - begin) / length));
      const eased = 1 - Math.pow(1 - p, 3);
      if (!borrowed.write(p >= 1 ? text : Math.round(target * eased).toLocaleString(document.documentElement.lang || undefined))) done = true;
      if (p >= 1) done = true;
      if (!done && !ended) frames.add(requestAnimationFrame(tick));
    };
    frames.add(requestAnimationFrame(tick));
  });

  // The review count rolls up from 0 on its wheels.
  later(200 + shift, () => {
    void import("@/components/foundation/motion/RollingNumber").then(({ replayRollingNumbers }) => {
      if (!ended) replayRollingNumbers();
    });
  });

  /* ── 搜尋列寫出你的字 ──────────────────────────────────── */
  const input = SEARCH_INPUTS.map((s) => document.querySelector<HTMLInputElement>(s)).find((el) => el && shown(el));
  if (input && word) {
    const original = input.getAttribute("placeholder") ?? "";
    const letters = Array.from(word);
    const TYPE_MS = 70;
    const ERASE_MS = 32;
    const HOLD_MS = 850;
    const start = 750 + shift;
    let stopped = false;
    const put = (value: string) => {
      if (!stopped) input.setAttribute("placeholder", value);
    };
    const giveBack = () => {
      stopped = true;
      input.setAttribute("placeholder", original);
    };
    restores.push(giveBack);
    // The reader reaching for the field takes it back at once.
    const onFocus = () => giveBack();
    input.addEventListener("focus", onFocus, { once: true });
    restores.push(() => input.removeEventListener("focus", onFocus));
    later(start - 120, () => put(""));
    letters.forEach((_, i) => later(start + i * TYPE_MS, () => put(`${letters.slice(0, i + 1).join("")}▍`)));
    const typed = start + letters.length * TYPE_MS;
    later(typed + HOLD_MS * 0.5, () => put(word));
    later(typed + HOLD_MS * 0.75, () => put(`${word}▍`));
    letters.forEach((_, i) =>
      later(typed + HOLD_MS + i * ERASE_MS, () => put(`${letters.slice(0, letters.length - i - 1).join("")}▍`)),
    );
    later(typed + HOLD_MS + letters.length * ERASE_MS + 60, giveBack);
  }

  const end = () => {
    if (ended) return;
    ended = true;
    window.removeEventListener("pointerdown", end, true);
    window.removeEventListener("keydown", end, true);
    timers.forEach((timer) => window.clearTimeout(timer));
    frames.forEach((frame) => cancelAnimationFrame(frame));
    for (const a of animations) a.cancel();
    for (const restore of restores) restore();
    layer.remove();
  };
  window.addEventListener("pointerdown", end, true);
  window.addEventListener("keydown", end, true);
  const wordLength = word ? Array.from(word).length : 0;
  later(Math.max(2600 + shift, 750 + shift + wordLength * 102 + 1100), end);
  return end;
}
