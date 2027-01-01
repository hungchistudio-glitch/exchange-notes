"use client";

import { useEffect, useLayoutEffect, type RefObject } from "react";

/*
 * Yumi rises just enough for the field under her to clear the tour's card
 * (Chi, 2026-11-13: every Home step stands at the foot, and nothing may jump).
 *
 * A fixed rise could not do it. The card's height follows the reader's text
 * size and the step (the dial's checklist is the tallest), and so does the
 * column under her: measured on a 667px phone, a 10rem rise cleared the field
 * by 20px at the small size, missed it by 4 at the medium and by 43 at the
 * large. So this measures both and moves her by the difference.
 *
 * How: she is centred in the room the home surface leaves above its bottom
 * padding (StandardHome.module.css), so raising that padding by 2d raises her,
 * and the field under her, by d. The padding is written as `--coach-rise` on
 * the surface. Each measurement compares the field's foot with the card's
 * head, and moves by what is missing (or gives back what is spare); the next
 * measurement waits for her to settle, so it converges in a step or two
 * without chasing a moving target.
 *
 * Bounded above by the corner keys: she never rises into them. A text size
 * so large that she cannot clear the card that way keeps the best she can do.
 *
 * Only at rest: while she is answering, the ring is out, or the reader is
 * typing, the field is not under her rest position and would read as room.
 */

/** Air between the field and the card. */
const GAP = 12;

/**
 * How much taller her ring is drawn than the box that says where she stands
 * (measured 2026-12-28: 145px over a 96px box). By the box alone she stood in
 * the games' key under a card as tall as the first words' on a short phone.
 */
const DRAWN = 1.5;

/** Long enough for the padding's 480ms glide and her frame loop to follow. */
const SETTLE_MS = 650;

const busy = () =>
  Boolean(
    document.querySelector(
      '[data-yumi-answering="true"], [data-yumi-ring-open="true"], [data-yumi-typing="true"]',
    ),
  );

export default function useRiseClearOfCoach(
  stageRef: RefObject<HTMLElement | null>,
  coaching: boolean,
) {
  useEffect(() => {
    const surface = stageRef.current?.parentElement;
    if (!coaching || !surface) return;

    let timer = 0;

    const measure = () => {
      timer = 0;
      if (busy()) return;

      const card = document.querySelector("[data-coach-card]")?.getBoundingClientRect();
      const field = document
        .querySelector('[data-coach-target="search-field"]')
        ?.getBoundingClientRect();
      const figure = stageRef.current?.querySelector("[data-yumi-figure]")?.getBoundingClientRect();
      if (!card || !field || !figure || card.height === 0 || field.height === 0) return;

      /* Where she stands now: the padding as it is, glide finished. */
      const rise = parseFloat(getComputedStyle(surface).paddingBottom) || 0;

      /* A card that is not at the foot leaves the field alone. Told by its
         middle: the word cards (tutorial/CoachWords.tsx) stand at the foot
         and reach over half way up a short phone. */
      if ((card.top + card.bottom) / 2 < window.innerHeight / 2) {
        if (rise !== 0) apply(0);
        return;
      }

      const keys = Array.from(
        document.querySelectorAll("[data-home-shop-key], [data-home-hangyumi-key], [data-home-mode-portal]"),
        (key) => key.getBoundingClientRect().bottom,
      );
      /* The foot of what a finger can press: the drawings end 12px above it. */
      const ceiling = Math.max(0, ...keys);

      /* Positive: she has to go up this far. Negative: she may come down. */
      let shift = field.bottom + GAP - card.top;
      const head = (figure.top + figure.bottom) / 2 - (figure.height * DRAWN) / 2;
      shift = Math.min(shift, head - ceiling);
      shift = Math.max(shift, -rise / 2);

      if (Math.abs(shift) < 2) return;
      apply(Math.round(rise + 2 * shift));
    };

    const apply = (next: number) => {
      surface.style.setProperty("--coach-rise", `${Math.max(0, next)}px`);
      schedule();
    };

    const schedule = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(measure, SETTLE_MS);
    };

    /* The card changes height between steps and with the reader's text size;
       the column changes when the field shows or hides a line. */
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    const card = document.querySelector("[data-coach-card]");
    if (card) observer?.observe(card);
    if (stageRef.current) observer?.observe(stageRef.current);

    /* The card mounts beside this screen, and a step can swap it: watch for
       it arriving, and for the screen settling after the ring or an answer. */
    const watcher = new MutationObserver(() => {
      const next = document.querySelector("[data-coach-card]");
      if (next && next !== card) observer?.observe(next);
      schedule();
    });
    watcher.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-yumi-answering", "data-yumi-ring-open", "data-yumi-typing", "data-coach-step"],
      childList: false,
    });

    window.addEventListener("resize", schedule);
    schedule();

    return () => {
      if (timer) window.clearTimeout(timer);
      observer?.disconnect();
      watcher.disconnect();
      window.removeEventListener("resize", schedule);
      surface.style.removeProperty("--coach-rise");
    };
  }, [coaching, stageRef]);
}

/** From her eye to the column under her, at rest (YumiRingOverlay's `.below`). */
export const BELOW_OFFSET = 94;

/** Air between the review key and the keys in the foot's corners. */
const FOOT_GAP = 8;

/** Over her drawn ring: whichever of her little ones sits on it. */
const ON_HER = 36;

/*
 * What steps aside, a little more each time, while there is still no room
 * (StandardHome.module.css). The line on how Yumi feels goes before the story
 * and the quick sort do, and is back once they have made the room instead.
 */
const ASIDE = ["words", "words hint", "words hint mood", "words hint ways", "words hint ways mood"];

/*
 * And with cards to review she rises clear of the foot's own keys
 * (2026-12-29).
 *
 * The review key's card (the story and the quick sort are its lower half
 * since 2027-01-01) is the last thing under her, and the column ended where the
 * foot begins or below the screen: measured at the two heights an iPhone gives
 * this page, its two ends lay under the pets' key and the capsules' pause on
 * the Home Screen, and in Safari a third of it was cut off by the screen's
 * edge. So she goes up by what is missing, as far as the date over her. Where
 * that is not enough (Safari's short screen, the largest text) today's five
 * words step aside, as they do for the tour, until the cards are done; then
 * she hardly has to rise. On the narrowest phone, or with the largest text,
 * the line at the foot that says what a tap on her does goes as well, and
 * then what `ASIDE` lists: with a French review key on four lines, the card
 * lay over the messages' key (2027-01-01).
 *
 * Worked out from the page's layout and never from where she is drawn, with
 * its own last answer taken back first, so it is right at once and nothing is
 * seen looking for its place. She and the column glide there as they do to any
 * new place (the frame loop in YumiRingOverlay). Written as `--foot-rise` on
 * the stage: twice that is room under her (StandardHome.module.css).
 *
 * The answer is kept for the next visit, by the window's size, and put on the
 * stage before the first paint (`KEPT_RISE_SCRIPT`): the library is not in
 * yet then, and the ring that turns where she will be, and the floor's line
 * under it, jumped up as it came.
 */
const KEPT_RISE = "yumi-foot-rise";
const windowSize = () => `${window.innerWidth}x${window.innerHeight}`;

/** Runs inside the stage as the page is parsed. */
export const KEPT_RISE_SCRIPT = `try{var r=localStorage.getItem("${KEPT_RISE}").split(":");if(r[0]===innerWidth+"x"+innerHeight)document.currentScript.parentElement.style.setProperty("--foot-rise",r[1]+"px")}catch(e){}`;

function keepRise(rise: number) {
  try {
    if (rise > 0) window.localStorage.setItem(KEPT_RISE, `${windowSize()}:${rise}`);
    else window.localStorage.removeItem(KEPT_RISE);
  } catch {
    /* A private window: the next visit finds its place as it opens. */
  }
}

/** The same for a page built in the browser, where a script never runs. */
function takeKeptRise(stage: HTMLElement) {
  try {
    const [size, rise] = (window.localStorage.getItem(KEPT_RISE) ?? "").split(":");
    if (size === windowSize()) stage.style.setProperty("--foot-rise", `${rise}px`);
  } catch {
    /* As above. */
  }
}

export function useRiseClearOfFoot(
  stageRef: RefObject<HTMLElement | null>,
  /** Null until it is known: what the last visit found stands till then. */
  reviewing: boolean | null,
) {
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const surface = stage?.parentElement;
    if (!stage || !surface) return;
    if (reviewing === null) {
      takeKeptRise(stage);
      return;
    }

    let frame = 0;

    const giveBack = () => {
      stage.style.removeProperty("--foot-rise");
      delete stage.dataset.homeFull;
    };

    if (!reviewing) {
      giveBack();
      keepRise(0);
      return;
    }

    const measure = () => {
      frame = 0;
      const key = stage.querySelector<HTMLElement>("[data-home-today]");
      if (busy() || !key || key.offsetHeight === 0) return;

      giveBack();
      const figure = stage.querySelector("[data-yumi-figure]")?.getBoundingClientRect();
      const foot = stage.querySelector("[data-home-foot]");
      if (!figure || !foot || foot.getBoundingClientRect().height === 0) return;

      /* A tour that has just ended is still letting go of its own rise. */
      const letting = parseFloat(getComputedStyle(surface).paddingBottom) || 0;
      const eye = (figure.top + figure.bottom) / 2 + letting / 2;
      const over = stage.querySelector("[data-home-when]")?.getBoundingClientRect().bottom ?? 0;
      const room = Math.max(0, eye - (figure.height * DRAWN) / 2 - ON_HER - over);
      const missing = () =>
        eye + BELOW_OFFSET + key.offsetTop + key.offsetHeight + FOOT_GAP - foot.getBoundingClientRect().top;

      let rise = missing();
      for (const aside of ASIDE) {
        if (rise <= room) break;
        stage.dataset.homeFull = aside;
        rise = missing();
      }
      rise = Math.max(0, Math.round(Math.min(rise, room)));
      if (rise > 0) stage.style.setProperty("--foot-rise", `${rise}px`);
      keepRise(rise);
    };

    const schedule = () => {
      frame ||= requestAnimationFrame(measure);
    };

    /* The column grows and shrinks with the reader's text size, the day's
       words and a line that wraps; the foot with who is waiting in it. */
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    const column = stage.querySelector("[data-home-today]")?.parentElement;
    const foot = stage.querySelector("[data-home-foot]");
    if (column) observer?.observe(column);
    if (foot) observer?.observe(foot);
    window.addEventListener("resize", schedule);
    measure();

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      giveBack();
    };
  }, [reviewing, stageRef]);
}
