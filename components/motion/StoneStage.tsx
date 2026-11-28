"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect, useRef, type ReactNode } from "react";

import useCosmicMode from "@/hooks/useCosmicMode";
import type { WindPlace } from "@/lib/discover/newsWindDay";
import { prepareStones } from "@/lib/motion/stoneArrival";

/* The stones' director, loaded after the page: the page is already hidden under it. */
const StoneArrival = dynamic(() => import("./StoneArrival"), { ssr: false });

/**
 * A page that arrives as thrown stones (the library; Chi, 2026-11-28). Its
 * children mark their pieces `data-stone="heavy" | "medium" | "light" |
 * "boulder"` (and `data-stone-from` to choose a side); this hides them
 * before the first paint, and owns the page's arrival, so RouteStage's warp
 * or lamp does not play over the stones.
 */
export default function StoneStage({
  place,
  ready,
  children,
  className,
}: {
  place: WindPlace;
  /** The page's content is in. */
  ready: boolean;
  children: ReactNode;
  className?: string;
}) {
  const stage = useRef<HTMLDivElement | null>(null);
  const cosmic = useCosmicMode();
  useLayoutEffect(() => {
    if (stage.current) prepareStones(stage.current, place);
  }, [place]);
  return (
    /* Hidden from the server's HTML on: a first load showed the whole page
       before the script ran, then hid it, then threw it in. */
    <div ref={stage} data-stone-stage="" data-own-arrival="" data-stones="waiting" className={className}>
      {children}
      <StoneArrival stageRef={stage} ready={ready} cosmic={cosmic} />
    </div>
  );
}
