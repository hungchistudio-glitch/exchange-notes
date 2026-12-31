"use client";

import { useEffect, type RefObject } from "react";

import { canAnimate } from "@/lib/motion/canAnimate";

/**
 * Brings up what has just come in below the foot of the screen.
 *
 * An answer's verdict and the key to the next question arrive under the
 * answers, which on a small phone is behind the dock. Give the element
 * `scroll-mb-28`, the room every screen keeps for the dock.
 */
export default function useBringUp(ref: RefObject<HTMLElement | null>, shown: boolean) {
  useEffect(() => {
    if (shown) ref.current?.scrollIntoView?.({ block: "nearest", behavior: canAnimate() ? "smooth" : "instant" });
  }, [ref, shown]);
}
