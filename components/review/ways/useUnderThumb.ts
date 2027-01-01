import { useEffect, useRef } from "react";

import { canAnimate } from "@/lib/motion/canAnimate";

/** What a card is answered with, brought into view over the key at the foot of a short screen once the card has come. */
export default function useUnderThumb<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      ref.current?.scrollIntoView?.({ block: "nearest", behavior: canAnimate() ? "smooth" : "instant" });
    }, 420);
    return () => window.clearTimeout(timer);
  }, []);
  return ref;
}
