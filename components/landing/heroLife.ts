import {
  SWAP_MATERIAL_MS,
  createWordOverlay,
  heroMarkColours,
  playMaterialFilm,
  swapMarkAt,
  type WordOverlay,
} from "./heroMaterial";
import { TITLE_WORDS } from "./heroWords";

/* =========================================================
   The first screen, alive after it arrives (Chi, 2026-12-01: 更有生命感)

   Started by HeroJourney once the journey is over, never under reduced
   motion, and held still while the first screen is off the screen or the
   tab is hidden:

   - Yumi's eye on the Start key blinks now and then (4–7s apart), its iris
     looks toward the finger or the pointer, and widens as it comes near;
   - the title's word for "phrase" turns now and then into the same word
     in another of the app's languages, and back to the reader's: a hard
     cut to the new word in one of the three materials, the next each
     time, and then to ink (heroMaterial.ts; Chi, 2026-12-05). Where the
     materials cannot be drawn it turns over as a card does;
   - a point of light walks the plain line, 看到 → 留下 → 讀懂 → 分享,
     each word brightening as it passes (CSS; this sets where they are);
   - the three-tap card, left untouched, shows what can be touched: a ring
     from the phrase and a pulse from its listen key, a few times at most.

   The breathing mist and the scroll's parallax are the stylesheet's own
   (LandingPage.module.css), under [data-hero-life].
   ========================================================= */

const OWN_WORD_MS = 3_600;
const OTHER_WORD_MS = 1_500;
const FIRST_HINT_MS = 6_000;
const HINT_EVERY_MS = 9_000;
const HINTS = 4;

export function startHeroLife(stage: HTMLElement): () => void {
  const hero = stage.querySelector<HTMLElement>("[data-hero]") ?? stage;
  const cleanups: Array<() => void> = [];
  let visible = true;
  let inView = true;
  const awake = () => visible && inView;

  stage.setAttribute("data-hero-life", "");
  cleanups.push(() => stage.removeAttribute("data-hero-life"));

  const onVisibility = () => {
    visible = document.visibilityState !== "hidden";
  };
  document.addEventListener("visibilitychange", onVisibility);
  cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));

  if (typeof IntersectionObserver === "function") {
    const watch = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      stage.toggleAttribute("data-hero-still", !inView);
    });
    watch.observe(hero);
    cleanups.push(() => watch.disconnect());
  }

  cleanups.push(eyeLife(stage, awake));
  cleanups.push(titleLife(stage, awake));
  cleanups.push(lineLife(stage));
  cleanups.push(cardLife(stage, awake));

  return () => cleanups.splice(0).forEach((cleanup) => cleanup());
}

/** A timer that skips its turn while the screen is asleep, and tries again. */
function every(next: () => number, run: () => void, awake: () => boolean) {
  let timer = 0;
  const tick = () => {
    if (awake()) run();
    timer = window.setTimeout(tick, next());
  };
  timer = window.setTimeout(tick, next());
  return () => window.clearTimeout(timer);
}

function eyeLife(stage: HTMLElement, awake: () => boolean) {
  const eye = stage.querySelector<HTMLElement>("[data-life-eye]");
  const iris = eye?.querySelector<HTMLElement>("[data-life-iris]");
  if (!eye || !iris || typeof eye.animate !== "function") return () => {};

  const stopBlink = every(
    () => 4_000 + Math.random() * 3_000,
    () => {
      const twice = Math.random() < 0.25;
      eye.animate(
        twice
          ? [{ transform: "scaleY(1)" }, { transform: "scaleY(0.08)", offset: 0.2 }, { transform: "scaleY(1)", offset: 0.45 }, { transform: "scaleY(0.08)", offset: 0.65 }, { transform: "scaleY(1)" }]
          : [{ transform: "scaleY(1)" }, { transform: "scaleY(0.08)", offset: 0.45 }, { transform: "scaleY(1)" }],
        { duration: twice ? 380 : 180, easing: "ease-in-out" },
      );
    },
    awake,
  );

  let frame = 0;
  let target: { x: number; y: number } | null = null;
  const look = () => {
    frame = 0;
    if (!target || !awake()) return;
    const box = eye.getBoundingClientRect();
    const dx = target.x - (box.left + box.width / 2);
    const dy = target.y - (box.top + box.height / 2);
    const distance = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, distance / 240) * (box.width * 0.16);
    const near = distance < 120;
    iris.style.transform = `translate(${(dx / distance) * reach}px, ${(dy / distance) * reach}px) scale(${near ? 1.18 : 1})`;
  };
  const onPointer = (event: PointerEvent) => {
    target = { x: event.clientX, y: event.clientY };
    if (!frame) frame = requestAnimationFrame(look);
  };
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerdown", onPointer, { passive: true });

  return () => {
    stopBlink();
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("pointerdown", onPointer);
    if (frame) cancelAnimationFrame(frame);
    iris.style.transform = "";
  };
}

function titleLife(stage: HTMLElement, awake: () => boolean) {
  const word = stage.querySelector<HTMLElement>("[data-title-word]");
  const own = word?.dataset.ownWord;
  if (!word || !own || typeof word.animate !== "function") return () => {};
  const ownLang = word.lang;
  // Each word once ("frase" is Spanish and Italian alike), never the reader's own.
  const others = Object.values(TITLE_WORDS).filter(
    (entry, i, all) => entry.word !== own && all.findIndex((other) => other.word === entry.word) === i,
  );
  // A different order each visit, each word once before any comes back.
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  let next = 0;
  let showingOwn = true;
  let timer = 0;
  let stopped = false;
  let turning: Animation | null = null;
  let stopFilm: (() => void) | null = null;
  // Made at the first turn, and kept: one canvas over the word for its life.
  let material: WordOverlay | null | undefined;
  let cuts = 0;
  // A turn still waiting for its font is not overtaken by the next.
  let busy = false;
  // The word's own width, held while another stands in its place: a longer
  // word is narrowed to fit rather than moving the title, because a title
  // that rewraps moves the whole first screen, and the globe behind it.
  let held = 0;

  const fit = () => {
    if (!held) return;
    word.style.scale = "";
    // The text's own width, read from the text itself.
    const range = document.createRange();
    range.selectNodeContents(word);
    const natural = range.getBoundingClientRect().width || word.scrollWidth;
    word.style.scale = natural > held ? `${(held / natural).toFixed(3)} 1` : "";
  };

  const setWord = (text: string, lang: string) => {
    if (text !== own && !held) {
      held = word.getBoundingClientRect().width;
      word.style.width = `${held}px`;
      word.style.textAlign = "center";
      // A word too long for the box is set from its start edge, whatever the
      // alignment (CSS Text), so it is squeezed toward that edge: from the
      // centre, it was pushed right by half of what it lost.
      word.style.transformOrigin = "0 50%";
    }
    word.textContent = text;
    if (lang) word.lang = lang;
    else word.removeAttribute("lang");
    if (text === own) {
      // Home again: let go of the width, so a resize is measured afresh.
      held = 0;
      word.style.width = "";
      word.style.scale = "";
    } else {
      fit();
    }
  };

  /* Where the materials cannot be drawn: over like a card, and back. */
  const flip = (text: string, lang: string) => {
    turning = word.animate(
      [{ transform: "perspective(400px) rotateX(0deg)", opacity: 1 }, { transform: "perspective(400px) rotateX(90deg)", opacity: 0.4 }],
      { duration: 160, easing: "ease-in" },
    );
    turning.onfinish = () => {
      setWord(text, lang);
      turning = word.animate(
        [{ transform: "perspective(400px) rotateX(-90deg)", opacity: 0.4 }, { transform: "perspective(400px) rotateX(0deg)", opacity: 1 }],
        { duration: 240, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
      );
    };
  };

  const turnTo = async (text: string, lang: string) => {
    if (material === undefined) {
      const colours = heroMarkColours(stage);
      material = colours ? createWordOverlay(word, colours) : null;
    }
    // The old word stays in ink until the new one's font is here.
    busy = true;
    const ready = material ? await material.ready(text, lang, 1_200) : false;
    busy = false;
    if (stopped) return;
    if (!material || !ready) {
      flip(text, lang);
      return;
    }
    // In one task: the new word set, drawn into the field, hidden, and
    // its first material frame drawn over it. Nothing between is seen.
    setWord(text, lang);
    if (!material.capture()) return;
    word.style.opacity = "0";
    const beat = (cuts % 3) as 0 | 1 | 2;
    cuts += 1;
    stopFilm = playMaterialFilm({
      overlays: [material],
      markAt: (time) => swapMarkAt(time, beat),
      inkAt: SWAP_MATERIAL_MS,
      onInk: () => {
        word.style.opacity = "";
        stopFilm = null;
      },
    });
  };

  const tick = () => {
    if (awake() && !busy) {
      if (showingOwn) {
        const other = others[next % others.length];
        next += 1;
        void turnTo(other.word, other.lang);
      } else {
        void turnTo(own, ownLang);
      }
      showingOwn = !showingOwn;
    }
    timer = window.setTimeout(tick, showingOwn ? OWN_WORD_MS : OTHER_WORD_MS);
  };
  timer = window.setTimeout(tick, OWN_WORD_MS);

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    turning?.cancel();
    stopFilm?.();
    material?.dispose();
    word.style.opacity = "";
    word.textContent = own;
    if (ownLang) word.lang = ownLang;
    word.style.width = "";
    word.style.scale = "";
    word.style.textAlign = "";
    word.style.transformOrigin = "";
  };
}

/** Where each word of the plain line sits, for the walking light. */
function lineLife(stage: HTMLElement) {
  const line = stage.querySelector<HTMLElement>("[data-journey-line]");
  if (!line) return () => {};
  const place = () => {
    const box = line.getBoundingClientRect();
    if (!box.width) return;
    line.querySelectorAll<HTMLElement>("[data-journey-step]").forEach((step) => {
      const own = step.getBoundingClientRect();
      const at = (own.left + own.width / 2 - box.left) / box.width;
      step.style.setProperty("--at", at.toFixed(3));
    });
  };
  place();
  window.addEventListener("resize", place);
  return () => window.removeEventListener("resize", place);
}

function cardLife(stage: HTMLElement, awake: () => boolean) {
  const card = stage.querySelector<HTMLElement>("[data-journey='keep']");
  const phrase = card?.querySelector<HTMLElement>("[data-journey-phrase]");
  const listen = card?.querySelector<HTMLElement>("[data-journey-listen] button");
  if (!card || !phrase) return () => {};
  let shown = 0;
  let timer = 0;
  let stopped = false;
  const rings: HTMLElement[] = [];

  const ring = (host: HTMLElement, delay: number) => {
    const node = document.createElement("span");
    node.className = "hero-hint-ring";
    node.setAttribute("aria-hidden", "true");
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.appendChild(node);
    rings.push(node);
    const run = node.animate?.(
      [{ transform: "scale(0.7)", opacity: 0 }, { opacity: 0.55, offset: 0.15 }, { transform: "scale(1.35)", opacity: 0 }],
      { duration: 1_000, delay, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
    );
    const remove = () => node.remove();
    if (run) run.finished.then(remove, remove);
    else remove();
  };

  const hint = () => {
    if (stopped) return;
    if (awake()) {
      ring(phrase, 0);
      if (listen) {
        ring(listen, 260);
        ring(listen, 560);
      }
      shown += 1;
    }
    if (shown < HINTS) timer = window.setTimeout(hint, HINT_EVERY_MS);
  };
  const stop = () => {
    stopped = true;
    window.clearTimeout(timer);
  };
  timer = window.setTimeout(hint, FIRST_HINT_MS);
  card.addEventListener("pointerdown", stop, { once: true });
  card.addEventListener("keydown", stop, { once: true });

  return () => {
    stop();
    card.removeEventListener("pointerdown", stop);
    card.removeEventListener("keydown", stop);
    rings.forEach((node) => node.remove());
  };
}
