import {
  SWAP_MATERIAL_MS,
  createWordOverlay,
  heroMarkColours,
  playMaterialFilm,
  swapMarkAt,
  type WordOverlay,
} from "./heroMaterial";
import { startTitleRipple } from "./heroRipple";
import { TITLE_WORDS } from "./heroWords";
import { startTitleLight } from "./school/titleLight";
import type { WordFlightRequest } from "./school/wordFlight";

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
     materials cannot be drawn it turns over as a card does. The word is
     drawn at its own width and what follows it on its line slides along
     to meet it (Chi, 2026-12-06: 換字不留空; it used to be centred in the
     reader's word's width, leaving "a  frase  ."), as far as the line
     has room. The title is never laid out again: it is balanced, and
     would set all its lines afresh;
   - a point of light walks the plain line, 看到 → 留下 → 讀懂 → 分享,
     each word brightening as it passes (CSS; this sets where they are);
   - the three-tap card, left untouched, shows what can be touched: a ring
     from the phrase and a pulse from its listen key, a few times at most;
   - a finger (or the pointer) drawn across the title stirs it like water:
     its letters ride a ripple out from under it (heroRipple.ts; Chi,
     2026-12-06: 摸標題起水波);
   - the title's own light (school/titleLight.ts; Chi, 2026-12-06): blue
     tears in its ink where the sea is stirred, the moon's tide standing
     in each line, the real sun's edge on its strokes and city lights in
     them at night;
   - before the word turns into another language, the school flies it in
     from where that language is spoken (`landing-word-flight`,
     school/wordFlight.ts; 一句話從世界那端飛來), and it is cut into its
     materials as the fish arrive; when the reader's word comes back, the
     visitor swims home. Where no school flies, the word turns at once.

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
  cleanups.push(startTitleRipple(stage));
  const title = stage.querySelector<HTMLElement>("[data-journey-title]");
  const titleLight = title ? startTitleLight(title, awake) : null;
  if (titleLight) cleanups.push(() => titleLight.dispose());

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
  // The reader's word's own width, held while another stands in its
  // place, so the title is never laid out again: it is balanced, so any
  // change of the word's width would set all its lines afresh, and move
  // the whole first screen and the globe behind it (2026-12-06: 한마디
  // took the title from five lines to four). The new word is drawn from
  // the box's start edge at its own width, and what follows it on its
  // line is drawn along to meet it (Chi, 2026-12-06: 換字不留空; it used
  // to be centred, leaving "a  frase  ."), moved, never laid out. A word
  // longer than its line has room for is narrowed to fit.
  let held = 0;
  let room = 0;
  let shifted: HTMLElement[] = [];

  const naturalWidth = () => {
    // The text's own width, read from the text itself.
    const range = document.createRange();
    range.selectNodeContents(word);
    return range.getBoundingClientRect().width || word.scrollWidth;
  };

  // What follows the word on its line, which slides as the word's width changes.
  const followers = () => {
    const title = word.closest("h1");
    if (!title) return [];
    const top = word.getBoundingClientRect().top;
    const units = Array.from(title.querySelectorAll<HTMLElement>("[data-journey-unit]"));
    const after = units.slice(units.indexOf(word) + 1);
    return after.filter((unit) => Math.abs(unit.getBoundingClientRect().top - top) < 4);
  };

  const setWord = (text: string, lang: string) => {
    if (text !== own && !held) {
      held = word.getBoundingClientRect().width;
      room = lineRoom(word);
      word.style.width = `${held}px`;
      word.style.textAlign = "start";
      // A word too long is squeezed toward its start edge.
      word.style.transformOrigin = "0 50%";
    }
    word.textContent = text;
    if (lang) word.lang = lang;
    else word.removeAttribute("lang");
    word.style.scale = "";
    let shift = 0;
    if (text === own) {
      // Home again: let go of the width, so a resize is measured afresh.
      held = 0;
      word.style.width = "";
      word.style.textAlign = "";
    } else {
      const natural = naturalWidth();
      const most = held + room;
      if (natural > most) word.style.scale = `${(most / natural).toFixed(3)} 1`;
      shift = Math.min(natural, most) - held;
    }
    // What follows on the line slides along, on a spring, and back home.
    const moving = Math.abs(shift) >= 0.5 ? followers() : [];
    for (const unit of shifted) if (!moving.includes(unit)) unit.style.transform = "";
    for (const unit of moving) {
      unit.style.transition = "transform 460ms cubic-bezier(0.34, 1.56, 0.64, 1)";
      unit.style.transform = `translateX(${shift.toFixed(1)}px)`;
    }
    shifted = moving.length ? moving : shifted;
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

  // The languages a word is spoken in: "frase" is Spanish and Italian.
  const langsOf = (text: string) => Object.values(TITLE_WORDS).filter((entry) => entry.word === text).map((entry) => entry.lang);

  // Asks the school to fly the word in from where it is spoken
  // (FishSchool.tsx); `then` as it lands, or at once if none will.
  let waiting = 0;
  const fly = (langs: string[], home: boolean, then: () => void) => {
    let done = false;
    const once = () => {
      if (done || stopped) return;
      done = true;
      window.clearTimeout(waiting);
      then();
    };
    const ask: WordFlightRequest = { langs, home, onLand: once };
    window.dispatchEvent(new CustomEvent("landing-word-flight", { detail: ask }));
    if (!ask.claimed) once();
    else if (!done) waiting = window.setTimeout(once, 3_200);
  };

  const tick = () => {
    if (!awake() || busy) {
      timer = window.setTimeout(tick, showingOwn ? OWN_WORD_MS : OTHER_WORD_MS);
      return;
    }
    if (showingOwn) {
      const other = others[next % others.length];
      next += 1;
      fly(langsOf(other.word), false, () => {
        showingOwn = false;
        void turnTo(other.word, other.lang);
        timer = window.setTimeout(tick, OTHER_WORD_MS);
      });
    } else {
      fly([ownLang], true, () => {
        showingOwn = true;
        void turnTo(own, ownLang);
        timer = window.setTimeout(tick, OWN_WORD_MS);
      });
    }
  };
  timer = window.setTimeout(tick, OWN_WORD_MS);

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    window.clearTimeout(waiting);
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
    for (const unit of shifted) {
      unit.style.transform = "";
      unit.style.transition = "";
    }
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

/** How many px are free at the end of the title's line that `word` is on. */
export function lineRoom(word: HTMLElement): number {
  const title = word.closest("h1");
  if (!title) return 0;
  const box = title.getBoundingClientRect();
  const right = box.right - (parseFloat(getComputedStyle(title).paddingRight) || 0);
  const top = word.getBoundingClientRect().top;
  const line = Array.from(title.querySelectorAll<HTMLElement>("[data-journey-unit]")).filter(
    (unit) => Math.abs(unit.getBoundingClientRect().top - top) < 4,
  );
  const lineRight = Math.max(...line.map((unit) => unit.getBoundingClientRect().right));
  return Math.max(0, right - lineRight - 1);
}
