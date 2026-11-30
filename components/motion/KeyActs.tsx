"use client";

import { useEffect } from "react";

import { isKeyAct, mayAct, playKeyAct } from "@/lib/motion/keyActs";

/*
 * One listener for every acting key in the document (lib/motion/keyActs.ts):
 * a press anywhere on one plays it, and so does a real pointer coming over
 * it (a mouse or trackpad, never a finger, whose "hover" is the same tap).
 */
export default function KeyActs() {
  useEffect(() => {
    const keyOf = (target: EventTarget | null) =>
      target instanceof Element ? target.closest<HTMLElement>("[data-act]") : null;

    const play = (key: HTMLElement | null) => {
      if (!key || key.matches(":disabled")) return;
      const act = key.dataset.act;
      if (!isKeyAct(act) || !mayAct(key)) return;
      playKeyAct(key, act);
    };

    const onDown = (event: PointerEvent) => play(keyOf(event.target));
    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const key = keyOf(event.target);
      // Only on the way in, not on every move between its own children.
      if (key && !key.contains(event.relatedTarget as Node | null)) play(key);
    };

    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerover", onOver);
    };
  }, []);

  return null;
}
