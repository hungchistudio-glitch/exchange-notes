import { scramble } from "@/lib/motion/scramble";

/* =========================================================
   The relay from the sign-in card to Home (Chi, 2026-12-02: 登入接力,
   after the opening)

   The sign-in card ended on Yumi in her orbit at its top left and a gold
   star running round the key. Home picks that up:

     0.0 s  her orbit, card-sized, where the card's Yumi was, flies to the
            middle and opens out past the screen's edges;
     0.0 s  Yumi herself comes in from the same place to where she lives;
     0.7 s  the gold star leaves her and touches each part of Home in turn —
            the search, a capsule, the keys at the top — each lighting up
            with a ring as it passes;
     1.0 s  a line under her decodes: "Welcome back, Chi" (or "Welcome" for a
            reader just through the onboarding), then fades.

   Everything is laid over the page with pointer-events off, or moves an
   element by its `translate`/`scale` properties only, so nothing it touches
   has its own transform disturbed. About three seconds; never blocks a tap.
   ========================================================= */

type Relay = { greeting: string };

const GOLD = "#8bc4df";

const TARGETS = [
  '[data-coach-target="search-field"]',
  '[data-coach-target="cosmic-omni"]',
  "[data-floating-cookie]:not([data-out])",
  "[data-home-word-yumi-key]",
  "[data-home-hangyumi-key]",
  "[data-home-shop-key]",
  "[data-home-mode-portal]",
  '[data-coach-target="cosmic-orbit-key"]',
];

function visible(el: Element | null): DOMRect | null {
  if (!el) return null;
  const box = el.getBoundingClientRect();
  if (box.width < 4 || box.height < 4) return null;
  if (box.bottom < 0 || box.top > window.innerHeight || box.right < 0 || box.left > window.innerWidth) return null;
  return box;
}

export function playSignInRelay({ greeting }: Relay): () => void {
  const cosmic = document.documentElement.dataset.interfaceMode === "yumi-cosmic";
  const ink = cosmic ? "#b8e8e5" : "#2a5bd7";
  const yumi =
    document.querySelector<HTMLElement>("[data-yumi-figure]") ??
    document.querySelector<HTMLElement>("[data-cosmic-yumi-live]");
  const yumiBox = visible(yumi);
  const cx = yumiBox ? yumiBox.left + yumiBox.width / 2 : window.innerWidth / 2;
  const cy = yumiBox ? yumiBox.top + yumiBox.height / 2 : window.innerHeight * 0.42;
  const below = yumiBox ? yumiBox.bottom : cy + 80;

  // Where the sign-in card's Yumi was: the card's top left.
  const cardWidth = Math.min(448, window.innerWidth - 40);
  const fromX = window.innerWidth / 2 - cardWidth / 2 + 80;
  const fromY = Math.max(80, window.innerHeight / 2 - 240);

  const layer = document.createElement("div");
  layer.setAttribute("data-sign-in-relay", "");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, {
    position: "fixed",
    inset: "0",
    zIndex: "60",
    pointerEvents: "none",
    overflow: "hidden",
  });
  document.body.appendChild(layer);
  const animations: Animation[] = [];
  const timers: number[] = [];
  const play = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
    const a = el.animate?.(frames, options);
    if (a) animations.push(a);
    return a;
  };

  // The orbit, from the card's corner to the middle, then out past the edges.
  const orbit = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  orbit.setAttribute("viewBox", "-120 -75 240 150");
  Object.assign(orbit.style, {
    position: "absolute",
    left: `${cx - 120}px`,
    top: `${cy - 75}px`,
    width: "240px",
    height: "150px",
    overflow: "visible",
  });
  orbit.innerHTML = `<g transform="rotate(-14)"><ellipse rx="112" ry="64" fill="none" stroke="${ink}" stroke-opacity="0.55" stroke-width="1.2" vector-effect="non-scaling-stroke"/><circle cx="0" cy="-64" r="3.5" fill="${GOLD}"/></g>`;
  layer.appendChild(orbit);
  play(
    orbit,
    [
      { translate: `${fromX - cx}px ${fromY - cy}px`, scale: "0.42", opacity: 0 },
      { translate: `${(fromX - cx) * 0.6}px ${(fromY - cy) * 0.6}px`, scale: "0.55", opacity: 1, offset: 0.18 },
      { translate: "0px 0px", scale: "1", opacity: 1, offset: 0.48 },
      { translate: "0px 0px", scale: "9", opacity: 0 },
    ],
    { duration: 1500, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" },
  );

  // Yumi, from the same place.
  if (yumi && yumiBox) {
    play(
      yumi,
      [
        { translate: `${fromX - cx}px ${fromY - cy}px`, scale: "0.4", opacity: 0 },
        { opacity: 1, offset: 0.25 },
        { translate: "0px 0px", scale: "1" },
      ],
      {
        duration: 820,
        easing: "linear(0, 0.13 7%, 0.48 17%, 0.86 29%, 1.04 40%, 1.07 47%, 1.04 58%, 1 72%, 0.995 85%, 1)",
      },
    );
  }

  // The star's round of Home.
  const stops: { el: HTMLElement; box: DOMRect }[] = [];
  const seen = new Set<Element>();
  for (const selector of TARGETS) {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      if (seen.has(el)) continue;
      const box = visible(el);
      if (!box) continue;
      seen.add(el);
      stops.push({ el, box });
      break;
    }
  }
  const star = document.createElement("i");
  Object.assign(star.style, {
    position: "absolute",
    left: "-5px",
    top: "-5px",
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    background: GOLD,
    boxShadow: `0 0 12px 3px ${GOLD}aa`,
    opacity: "0",
  });
  layer.appendChild(star);
  const HOP = 190;
  const START = 700;
  const path = [{ x: cx, y: cy }, ...stops.map(({ box }) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 }))];
  if (stops.length) {
    play(
      star,
      path.map((point, i) => ({
        translate: `${point.x}px ${point.y}px`,
        opacity: i === 0 ? 0 : 1,
        offset: i / (path.length - 1),
      })).concat([]),
      { duration: HOP * stops.length, delay: START, easing: "linear", fill: "both" },
    );
    play(star, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: START + HOP * stops.length, fill: "forwards" });
    stops.forEach(({ el, box }, i) => {
      timers.push(
        window.setTimeout(() => {
          const ring = document.createElement("i");
          const radius = Math.min(box.height / 2, 28);
          Object.assign(ring.style, {
            position: "absolute",
            left: `${box.left - 3}px`,
            top: `${box.top - 3}px`,
            width: `${box.width + 6}px`,
            height: `${box.height + 6}px`,
            borderRadius: `${radius + 3}px`,
            border: `1.5px solid ${GOLD}`,
            boxShadow: `0 0 14px ${GOLD}66`,
          });
          layer.appendChild(ring);
          play(ring, [{ opacity: 0.95, scale: "1" }, { opacity: 0, scale: "1.18" }], {
            duration: 700,
            easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
            fill: "forwards",
          });
          play(el, [{ scale: "1" }, { scale: "1.06" }, { scale: "1" }], { duration: 360, easing: "ease-out" });
        }, START + HOP * (i + 1)),
      );
    });
  }

  // The greeting, decoding under her.
  const line = document.createElement("p");
  Object.assign(line.style, {
    position: "absolute",
    left: "50%",
    top: `${Math.min(window.innerHeight - 60, below + 14)}px`,
    translate: "-50% 0",
    margin: "0",
    padding: "6px 14px",
    borderRadius: "999px",
    whiteSpace: "nowrap",
    fontSize: "0.9375rem",
    fontWeight: "600",
    letterSpacing: "0.01em",
    color: cosmic ? "#e4ecee" : "#0d1b2e",
    background: cosmic ? "rgb(16 24 32 / 0.72)" : "rgb(247 249 252 / 0.82)",
    border: `1px solid ${cosmic ? "rgb(184 232 229 / 0.3)" : "rgb(47 125 107 / 0.18)"}`,
    backdropFilter: "blur(8px)",
    opacity: "0",
  });
  line.style.left = `${cx}px`;
  const text = document.createTextNode(scramble(greeting, 0));
  line.appendChild(text);
  layer.appendChild(line);
  play(
    line,
    [
      { opacity: 0, translate: "-50% 6px" },
      { opacity: 1, translate: "-50% 0", offset: 0.12 },
      { opacity: 1, translate: "-50% 0", offset: 0.85 },
      { opacity: 0, translate: "-50% -4px" },
    ],
    { duration: 2200, delay: 1000, fill: "both", easing: "ease-out" },
  );
  const decodeStart = performance.now() + 1000;
  let frame = 0;
  const tick = (now: number) => {
    const p = (now - decodeStart) / 650;
    text.nodeValue = scramble(greeting, Math.max(0, p));
    if (p < 1) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  const end = () => {
    cancelAnimationFrame(frame);
    timers.forEach((timer) => window.clearTimeout(timer));
    for (const a of animations) a.cancel();
    layer.remove();
  };
  timers.push(window.setTimeout(end, 3400));
  return end;
}
