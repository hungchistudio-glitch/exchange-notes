"use client";

import { useEffect } from "react";

import { FRAME_MESSAGE, type FrameMessage } from "@/lib/frame/phoneFrame";

/**
 * The page's side of the phone-width column on a computer or a tablet
 * (lib/frame/phoneFrame.ts). Only inside that column; on a phone, nothing.
 *
 * - Tells the shell where it is, its title, which look it wears and the
 *   colour of its ground, so the address bar, the tab and both sides of the
 *   screen follow it.
 * - Opens another site's link in a new tab: most sites refuse to be shown
 *   inside another page, and would come up blank in the column.
 */
export default function FrameBridge() {
  useEffect(() => {
    if (window.parent === window) return;
    let parentOrigin = "";
    try {
      parentOrigin = window.parent.location.origin;
    } catch {
      return; // Framed by someone else: say nothing to them.
    }
    if (parentOrigin !== window.location.origin) return;

    /* The page's ground at its left edge, halfway down: the first colour
       painted under that point, walking out from what is there. */
    const ground = () => {
      // A page whose ground has gone clear for something the shell draws
      // behind it (the landing's sea, FishSchool.tsx) says what it was.
      const stated = document.documentElement.getAttribute("data-frame-ground");
      if (stated) return stated;
      let el = document.elementFromPoint(1, Math.round(window.innerHeight / 2)) as HTMLElement | null;
      while (el) {
        const colour = getComputedStyle(el).backgroundColor;
        if (colour && colour !== "transparent" && !/rgba\(.*,\s*0\)$/.test(colour)) return colour;
        el = el.parentElement;
      }
      return getComputedStyle(document.documentElement).backgroundColor;
    };

    let last = "";
    const report = () => {
      const message: FrameMessage = {
        type: FRAME_MESSAGE,
        href: window.location.href,
        title: document.title,
        look: document.documentElement.dataset.interfaceMode === "yumi-cosmic" ? "cosmic" : "standard",
        background: ground(),
      };
      const key = `${message.href}|${message.title}|${message.look}|${message.background}`;
      if (key === last) return;
      last = key;
      window.parent.postMessage(message, window.location.origin);
    };
    report();
    // Cheap enough to ask twice a second; a route change, a new title, a
    // change of look and a page with its own ground all show up in it.
    const timer = window.setInterval(report, 500);

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      let url: URL;
      try {
        url = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin === window.location.origin || !/^https?:$/.test(url.protocol)) return;
      event.preventDefault();
      window.open(url.href, "_blank", "noopener,noreferrer");
    };
    document.addEventListener("click", onClick, true);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return null;
}
