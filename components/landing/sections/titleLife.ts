import { startWordLife } from "@/components/landing/heroLife";
import { rippleTitle } from "@/components/landing/heroRipple";

import { SECTION_TITLE_WORDS, type SectionTitleKey } from "./titleWords";

/* =========================================================
   Every section's title alive as the first screen's is (Chi, 2026-12-13:
   每個功能介紹標題都要能互動、有生命 · 跟最上面一模一樣):

   - a finger (or the pointer) drawn across it stirs it like water, its
     letters riding a ripple out from under it (heroRipple.ts), and the
     school behind parts round the finger as it does everywhere;
   - its one word ([data-title-word], SECTION_TITLE_WORDS) turns now and
     then into the same word in another of the app's languages and back,
     cut through the three materials to ink (heroLife.ts startWordLife).

   Each title marks itself `data-title-life` (and `data-title-words` with
   its key). Both wait for it to have come in as a watermark
   (sections/watermark.ts, `--wm` all but 1) and for it to be on the screen;
   the turns keep their WebGL canvas only while it is. Started by
   SectionsLife, never under reduced motion.
   ========================================================= */

/**
 * Whether every word of it has come in (or none was ever a watermark): whole,
 * or as good as (a title in the middle of the screen keeps its last line a
 * breath short of ink until it is scrolled a little higher).
 */
function whole(title: HTMLElement) {
  const pieces = title.querySelectorAll<HTMLElement>("[data-wm-piece]");
  return Array.from(pieces).every(
    (piece) => piece.hasAttribute("data-wm-done") || (parseFloat(piece.style.getPropertyValue("--wm")) || 0) >= 0.95,
  );
}

export function startSectionTitles(root: ParentNode, colours: Element): () => void {
  const cleanups: Array<() => void> = [];
  const titles = Array.from(root.querySelectorAll<HTMLElement>("[data-title-life]"));
  if (!titles.length) return () => {};
  let visible = document.visibilityState !== "hidden";
  const onVisibility = () => {
    visible = document.visibilityState !== "hidden";
  };
  document.addEventListener("visibilitychange", onVisibility);
  cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));

  const onScreen = new Map<Element, boolean>();
  const watch = typeof IntersectionObserver === "function"
    ? new IntersectionObserver((entries) => entries.forEach((entry) => onScreen.set(entry.target, entry.isIntersecting)))
    : null;
  if (watch) cleanups.push(() => watch.disconnect());

  for (const title of titles) {
    watch?.observe(title);
    const awake = () => visible && (watch ? onScreen.get(title) === true : true) && whole(title);
    cleanups.push(rippleTitle(title, "[data-focus-unit]", { ready: () => whole(title), rejoin: true }));
    const key = title.dataset.titleWords as SectionTitleKey | undefined;
    const word = title.querySelector<HTMLElement>("[data-title-word]");
    if (key && word && SECTION_TITLE_WORDS[key]) {
      cleanups.push(startWordLife({ word, colours, words: SECTION_TITLE_WORDS[key], awake, release: true }));
    }
  }
  return () => cleanups.splice(0).forEach((cleanup) => cleanup());
}
