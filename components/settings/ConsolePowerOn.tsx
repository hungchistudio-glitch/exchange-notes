"use client";

import { useEffect } from "react";

/* =========================================================
   Settings arrives as a console powering on (Chi, 2026-11-30: 控制台通電,
   both looks)

   Panel by panel, top to bottom: a light runs once round the panel's frame
   to connect it; its rows switch on one after another with a short
   flicker; each switch that is on throws from off to on; each value
   (a language, a text size) decodes through symbols into what it is.
   Celadon light in Standard, ice in Cosmic (app/settings-power.css).

   About a second for what is on screen, and the page is usable throughout:
   it is only light and opacity over rows already in place. The page's
   <main> carries data-power, "waiting" before the first paint (the
   stylesheet dims the panels then, with a fail-safe) and "done" after;
   reduced motion gets the page as it is.
   ========================================================= */

const PANEL_GAP_MS = 120;
const TRACE_MS = 520;
const ROW_GAP_MS = 55;
const DECODE_MS = 420;
const GLYPHS = "▓▒░◆◇●○◐◑⌁⌇⏚⟁∆∑01";
/* What counts as a panel: the settings sections, the profile card, the
   progress HUD's cards (components/cosmic/ProgressHud.tsx). */
const PANELS = ".settings-panel, .settings-profile-card, [data-power-panel]";

export default function ConsolePowerOn({ rootRef }: { rootRef: React.RefObject<HTMLElement | null> }) {
  /* A pressed row is swept by a scan of light (Cosmic's HUD bays,
     app/cosmic-settings.css: [data-scan]). */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onDown = (event: PointerEvent) => {
      const row = (event.target as Element | null)?.closest<HTMLElement>(".settings-panel > *");
      if (!row || !root.contains(row)) return;
      row.removeAttribute("data-scan");
      void row.offsetWidth;
      row.setAttribute("data-scan", "");
      window.setTimeout(() => row.removeAttribute("data-scan"), 480);
    };
    root.addEventListener("pointerdown", onDown, { passive: true });
    return () => root.removeEventListener("pointerdown", onDown);
  }, [rootRef]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof root.animate !== "function") {
      root.dataset.power = "done";
      return;
    }

    const animations: Animation[] = [];
    const timers: number[] = [];
    const decoding: HTMLElement[] = [];
    let frame = 0;
    let queued = 0;

    root.dataset.power = "on";

    /* One panel, connected: the trace round its frame, its glass lighting,
       its rows on in turn, its switches thrown, its values decoding. */
    const powerOn = (panel: HTMLElement, start: number) => {
      panel.dataset.powered = "";

      const trace = document.createElement("span");
      trace.className = "power-trace";
      trace.setAttribute("aria-hidden", "true");
      panel.appendChild(trace);
      animations.push(
        trace.animate(
          [
            { "--power-angle": "0deg", opacity: 1 } as Keyframe,
            { "--power-angle": "360deg", opacity: 1, offset: 0.85 } as Keyframe,
            { "--power-angle": "360deg", opacity: 0 } as Keyframe,
          ],
          { duration: TRACE_MS, delay: start, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" },
        ),
      );
      timers.push(window.setTimeout(() => trace.remove(), start + TRACE_MS + 60));

      animations.push(
        panel.animate(
          [
            { opacity: 0.18, filter: "saturate(0) brightness(0.9)" },
            { opacity: 0.55, offset: 0.4 },
            { opacity: 1, filter: "saturate(1) brightness(1)" },
          ],
          { duration: TRACE_MS, delay: start, easing: "ease-out", fill: "backwards" },
        ),
      );

      const rows = Array.from(panel.children).filter(
        (child): child is HTMLElement => child instanceof HTMLElement && !child.classList.contains("power-trace"),
      );
      rows.forEach((row, r) => {
        const at = start + TRACE_MS * 0.45 + r * ROW_GAP_MS;
        animations.push(
          row.animate(
            [
              { opacity: 0 },
              { opacity: 1, offset: 0.25 },
              { opacity: 0.35, offset: 0.4 },
              { opacity: 1, offset: 0.6 },
              { opacity: 1 },
            ],
            { duration: 260, delay: at, easing: "linear", fill: "backwards" },
          ),
        );

        const thumb = row.querySelector<HTMLElement>('[aria-checked="true"] [data-switch-thumb]') ??
          (row.matches('[aria-checked="true"]') ? row.querySelector<HTMLElement>("[data-switch-thumb]") : null);
        if (thumb) {
          animations.push(
            thumb.animate(
              [{ transform: "translateX(2px)" }, { transform: "translateX(25px)", offset: 0.7 }, { transform: "translateX(22px)" }],
              { duration: 300, delay: at + 120, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)", fill: "backwards" },
            ),
          );
        }

        for (const value of Array.from(row.querySelectorAll<HTMLElement>(".settings-row-value"))) {
          const text = value.textContent?.trim();
          if (!text) continue;
          value.dataset.decodeFrom = String(performance.now() + at);
          value.dataset.decodeText = text;
          decoding.push(value);
        }
      });
      if (!frame && decoding.length) frame = requestAnimationFrame(decode);
    };

    /* Each panel powers on the first time it is on screen: the ones there
       now one after another, the rest as the reader scrolls to them. */
    const panels = Array.from(root.querySelectorAll<HTMLElement>(PANELS));
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target as HTMLElement);
        seen.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
        for (const panel of seen) {
          observer.unobserve(panel);
          powerOn(panel, queued * PANEL_GAP_MS);
          queued += 1;
        }
        // Panels later in the same batch wait their turn; a later batch
        // starts its own turns from now.
        timers.push(window.setTimeout(() => { queued = 0; }, 60));
      },
      { threshold: 0.15 },
    );
    panels.forEach((panel) => observer.observe(panel));

    /* The values: drawn over by a glyph per letter that settles left to
       right (the real text stays in place, transparent, so nothing moves). */
    function decode(now: number) {
      let running = false;
      for (const value of decoding) {
        const from = Number(value.dataset.decodeFrom);
        const text = value.dataset.decodeText ?? "";
        const t = (now - from) / DECODE_MS;
        if (t >= 1) {
          if (value.hasAttribute("data-decode")) value.removeAttribute("data-decode");
          continue;
        }
        running = true;
        if (t < 0) {
          value.dataset.decode = " ";
          continue;
        }
        const settled = Math.floor(t * text.length);
        let shown = text.slice(0, settled);
        for (let i = settled; i < text.length; i += 1) {
          shown += text[i] === " " ? " " : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
        value.dataset.decode = shown;
      }
      frame = running ? requestAnimationFrame(decode) : 0;
    }

    /* Nothing stays dark for long: whatever has not been scrolled to by
       then is simply on (the stylesheet dims only while this is "on"). */
    timers.push(window.setTimeout(() => {
      observer.disconnect();
      root.dataset.power = "done";
    }, 8_000));

    return () => {
      observer.disconnect();
      panels.forEach((panel) => delete panel.dataset.powered);
      animations.forEach((animation) => animation.cancel());
      timers.forEach((id) => window.clearTimeout(id));
      if (frame) cancelAnimationFrame(frame);
      root.querySelectorAll(".power-trace").forEach((trace) => trace.remove());
      decoding.forEach((value) => {
        value.removeAttribute("data-decode");
        delete value.dataset.decodeFrom;
        delete value.dataset.decodeText;
      });
      root.dataset.power = "done";
    };
  }, [rootRef]);

  return null;
}
