import type { ReactNode } from "react";

/**
 * Where the set-up's one key stands: the foot of the screen, always in view
 * (Chi, 2026-12-29: 「繼續」固定在看得到的地方).
 *
 * It was the last thing on a page that is longer than an iPhone in Safari
 * shows: in every one of the seven languages the first page a newcomer meets
 * had no visible way on. The page now passes under it, fading as it goes, so
 * a line cut in half says there is more above the key and not that the page
 * ends there.
 */
export default function StepFoot({ children }: { children: ReactNode }) {
  return (
    <div
      data-step-foot=""
      className="pointer-events-none sticky bottom-0 z-10 -mx-6 mt-2 bg-gradient-to-t from-surface from-70% to-transparent px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 *:pointer-events-auto sm:-mx-8 sm:px-8"
    >
      {children}
    </div>
  );
}
