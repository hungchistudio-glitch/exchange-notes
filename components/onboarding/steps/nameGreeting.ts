import { scramble } from "@/lib/motion/scramble";

/* =========================================================
   The name page's opening (Chi, 2026-12-02: 名字頁也要做), the languages
   page's hello carried on (languagesGreeting.ts):

     1. The title decodes.
     2. The photo pops in and Yumi's orbit is drawn round it, the gold star
        running one lap — the same orbit as the sign-in card.
     3. The two fields rise one after the other, a line of light drawn
        along each as it lands; the username's "@" turns once.
     4. The finish key floats up last.

   Once per page load; a run cut short (React's development double mount)
   does not count. Reduced motion: shown as it is.
   ========================================================= */

const TITLE_MS = 520;
const END = 1900;

let played = false;

export function resetNameGreetingForTests() {
  played = false;
}

export function playNameGreeting(stage: HTMLElement): () => void {
  const show = () => stage.setAttribute("data-name-greet", "done");
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
  const titleNode = stage.querySelector("[data-ng-title]")?.firstChild ?? null;
  if (played || reduced || typeof requestAnimationFrame !== "function" || titleNode?.nodeType !== Node.TEXT_NODE) {
    show();
    return () => {};
  }
  const finalText = titleNode.nodeValue ?? "";
  stage.setAttribute("data-name-greet", "play");

  const start = performance.now();
  let frame = 0;
  const restore = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    titleNode.nodeValue = finalText;
  };
  const tick = (now: number) => {
    const t = now - start;
    const next = scramble(finalText, t / TITLE_MS);
    if (titleNode.nodeValue !== next) titleNode.nodeValue = next;
    if (t >= END) {
      restore();
      played = true;
      show();
      return;
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return () => {
    if (!frame) return;
    restore();
    stage.setAttribute("data-name-greet", "wait");
  };
}
