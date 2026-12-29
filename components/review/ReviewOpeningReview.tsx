"use client";

import { useEffect, useRef, useState } from "react";

import ReviewKeys from "@/components/review/ReviewKeys";
import ReviewOpening from "@/components/review/ReviewOpening";
import MissionLaunchStage from "@/components/cosmic/MissionLaunchStage";
import { InterfaceModeProvider } from "@/contexts/InterfaceModeContext";

/* =========================================================
   Development only: a review session's first card, laid out as
   app/(protected)/review/page.tsx lays it, with the same data hooks, so
   ReviewOpening and the grade keys can be watched without an account.
   Any key but Tab starts the session again; ?mode=cosmic.
   ========================================================= */

/* A word on its way: three answers in, six days apart. */
const WORD = { review_ease: 2.5, review_repetitions: 2, review_interval: 6, review_count: 3, correct_count: 3, review_lapses: 0 };

function Session({ cosmic }: { cosmic: boolean }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [token, setToken] = useState(1);
  const [revealedAt, setRevealedAt] = useState<number | null>(null);
  useEffect(() => {
    const again = (event: KeyboardEvent) => {
      if (event.key === "Tab") return;
      setRevealedAt(null);
      setToken((n) => n + 1);
    };
    window.addEventListener("keyup", again);
    return () => window.removeEventListener("keyup", again);
  }, []);
  return (
    <main className="flex flex-col" style={{ minHeight: "100svh" }}>
      {cosmic && <MissionLaunchStage key={`m${token}`} />}
      <ReviewOpening key={token} cardRef={cardRef} total={12} cosmic={cosmic} />
      <div className="px-4 pb-4" style={{ paddingTop: 24 }}>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-ink-faint">Review</p>
          <h1 className="mt-1 text-[1.75rem] font-bold">Today&apos;s words</h1>
        </div>
        <p className="shrink-0 pt-1 text-sm font-bold" data-review-count="">
          {1} / {12}
        </p>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm text-ink-soft">
        <span>12 left</span>
        <span>0%</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]" data-review-bar="">
        <div className="h-full w-full rounded-full bg-black" style={{ transform: "translateX(-100%)" }} />
      </div>
      <div ref={cardRef} className="mt-6 rounded-[28px] border border-line bg-white p-6 will-change-transform">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-ink-faint">Vocabulary</p>
        <p className="mt-4 text-[2.25rem] font-bold tracking-[-0.02em]" data-review-word="">
          蝴蝶
        </p>
        <p className="mt-2 text-sm text-ink-soft">ㄏㄨˊ ㄉㄧㄝˊ · hú dié</p>
        {revealedAt !== null && (
          <div className="mt-5 border-t border-line pt-5">
            <p className="text-2xl font-bold">mariposa</p>
          </div>
        )}
      </div>
      </div>
      <ReviewKeys
        word={WORD}
        revealedAt={revealedAt}
        busy={false}
        onReveal={() => setRevealedAt(Date.now())}
        onGrade={() => setRevealedAt(null)}
      />
    </main>
  );
}

export default function ReviewOpeningReview({ cosmic }: { cosmic: boolean }) {
  return (
    <InterfaceModeProvider initialMode={cosmic ? "yumi-cosmic" : "standard"} preview>
      <Session cosmic={cosmic} />
    </InterfaceModeProvider>
  );
}
