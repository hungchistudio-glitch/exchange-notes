"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * Holds what is below an element where it is on the screen as it opens.
 *
 * A panel that opens above the key that opened it pushes that key out from
 * under the finger. Chrome keeps a page still through most of these by itself
 * (scroll anchoring), though never at the very top of a page; Safari does not.
 * So the page is moved here by as much as the element grew, before anything
 * is drawn. Its place is then kept, so that an emptier moment does not close
 * it again.
 */
export default function useHoldBelow(ref: RefObject<HTMLElement | null>, open: boolean) {
  const shut = useRef(0);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (!open) {
      shut.current = element.offsetHeight;
      return;
    }
    const height = element.offsetHeight;
    element.style.minHeight = `${height}px`;
    if (height > shut.current) {
      element
        .closest<HTMLElement>("[data-app-scroll-viewport]")
        ?.scrollBy?.({ top: height - shut.current, behavior: "instant" });
    }
    return () => {
      element.style.minHeight = "";
    };
  }, [open, ref]);
}
