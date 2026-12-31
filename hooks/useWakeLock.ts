"use client";

import { useEffect } from "react";

type Lock = { release: () => Promise<void> };

/**
 * Keeps the screen awake while `active`: the listening page, and Word
 * Yumi's listen tour. A phone's browser stops speaking when its screen
 * locks. Asked again when the page comes back to the front, since the
 * platform lets a hidden page's lock go.
 */
export default function useWakeLock(active: boolean) {
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<Lock> } };
    if (!active || !nav.wakeLock) return;
    let over = false;
    let held: Lock | null = null;
    const letGo = (lock: Lock | null) => void lock?.release().catch(() => undefined);
    const take = () => {
      nav.wakeLock?.request("screen").then((lock) => {
        if (over) return letGo(lock);
        letGo(held);
        held = lock;
      }).catch(() => undefined);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") take();
    };
    take();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", onVisible);
      letGo(held);
    };
  }, [active]);
}
