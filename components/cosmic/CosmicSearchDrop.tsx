"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import styles from "./CosmicSearchDrop.module.css";

/* =========================================================
   Cosmic's search bar, drunk by Yumi (Chi, 2026-11-30: 冰光水滴飛進 Yumi
   眼睛)

   The same three beats as Standard's (components/home/yumi/
   YumiRingOverlay.module.css), in Cosmic's material: the bar's ends pull in
   until it is a round drop of ice-lit liquid, the drop rises to her eye with
   a faint light trail, and a ring of ice light spreads round her eye as it
   goes in. Cosmic's page scrolls as a whole, so the progress is how far the
   page has scrolled since the answer came (the first 120px), following the
   finger both ways.

   The bar is styled through attributes on its form (--gather, data-drop);
   the drop and the ring are fixed elements of their own, placed each frame
   between the bar's centre and her eye's (the deck's [data-cosmic-yumi],
   whose centre is where her eye is drawn).
   ========================================================= */

const COLLAPSE_SCROLL = 120;
const GATHER_END = 0.55;
const SIP_START = 0.86;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/* After hydration only: the server has no body to portal into, and a portal
   on the first client render would not match the server's HTML. */
const subscribeNothing = () => () => {};

export default function CosmicSearchDrop({
  formRef,
  active,
}: {
  formRef: React.RefObject<HTMLFormElement | null>;
  /** An answer is on the page. */
  active: boolean;
}) {
  const dropRef = useRef<HTMLSpanElement>(null);
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const sipRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const form = formRef.current;
    const drop = dropRef.current;
    const sip = sipRef.current;
    if (!active || !form || !drop || !sip) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const scroller: HTMLElement | Window =
      form.closest<HTMLElement>("[data-app-scroll-viewport]") ?? window;
    const scrollTop = () =>
      scroller === window ? window.scrollY : (scroller as HTMLElement).scrollTop;
    const base = scrollTop();
    const height = form.offsetHeight;
    form.style.setProperty("--pill-h", `${height}px`);

    let frame = 0;
    let last = -1;
    const paint = () => {
      frame = 0;
      const r = clamp01((scrollTop() - base) / COLLAPSE_SCROLL);
      if (r === last) return;
      last = r;
      const gather = clamp01(r / GATHER_END);
      const rise = clamp01((r - GATHER_END) / (1 - GATHER_END));
      const sipping = clamp01((r - SIP_START) / (1 - SIP_START));

      form.style.setProperty("--gather", gather.toFixed(3));
      if (!r) delete form.dataset.drop;
      else form.dataset.drop = rise > 0 ? "rising" : "gathering";

      const from = form.getBoundingClientRect();
      const eyeBox = document.querySelector("[data-cosmic-yumi]")?.getBoundingClientRect();
      const fx = from.left + from.width / 2;
      const fy = from.top + from.height / 2;
      const ex = eyeBox ? eyeBox.left + eyeBox.width / 2 : fx;
      const ey = eyeBox ? eyeBox.top + eyeBox.height / 2 : fy - 160;

      if (rise > 0 && rise < 1) {
        // An arc, not a line: it lifts first and curves in.
        const x = fx + (ex - fx) * rise;
        const y = fy + (ey - fy) * (1 - (1 - rise) * (1 - rise));
        const scale = 1 - 0.78 * rise;
        const wobble = 1 + 0.18 * Math.sin(rise * Math.PI);
        drop.style.opacity = r > 0.9 ? String(1 - (r - 0.9) / 0.1) : "1";
        drop.style.width = drop.style.height = `${height}px`;
        drop.style.transform =
          `translate(${(x - height / 2).toFixed(1)}px, ${(y - height / 2).toFixed(1)}px) ` +
          `scale(${scale.toFixed(3)}) scaleY(${wobble.toFixed(3)})`;
        drop.style.setProperty("--trail", `${Math.round(Math.abs(ey - fy) * 0.35 * Math.sin(rise * Math.PI))}px`);
      } else {
        drop.style.opacity = "0";
      }

      if (sipping > 0 && sipping < 1) {
        sip.style.opacity = (Math.sin(sipping * Math.PI) * 0.9).toFixed(3);
        sip.style.transform = `translate(${ex - 26}px, ${ey - 26}px) scale(${(0.3 + 1.1 * sipping).toFixed(3)})`;
      } else {
        sip.style.opacity = "0";
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    paint();
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
      form.style.removeProperty("--gather");
      form.style.removeProperty("--pill-h");
      delete form.dataset.drop;
      drop.style.opacity = "0";
      sip.style.opacity = "0";
    };
  }, [active, formRef, hydrated]);

  if (!hydrated) return null;
  return createPortal(
    <>
      <span ref={dropRef} className={styles.drop} aria-hidden="true" />
      <span ref={sipRef} className={styles.sip} aria-hidden="true" />
    </>,
    document.body,
  );
}
