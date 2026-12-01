"use client";

import { useEffect } from "react";

import "./MessagesReceive.css";

/* =========================================================
   Messages arrive as transmissions (Chi, 2026-11-30: 訊號逐則接收)

   It replaces a hanging scroll that unrolled once over the page as it
   opened: the conversations load after that, so for most readers it swept
   an empty page and the list just appeared under it ("只掃上面"). Here each
   conversation plays its own arrival when it is first on screen, however
   many there are and whenever they load:

   - it slides in from the right, as a message comes in;
   - a light sweeps across it, left to right, as it is received;
   - a radar ring leaves its avatar;
   - the name decodes through symbols into the name;
   - the last message is transmitted onto the line, left to right;
   - an unread count pops.

   Rows that come into view together are staggered, but never by more than
   ~0.6s in all, so a long list is no slower than a short one; rows further
   down play as they are scrolled to. With nothing to show, the empty card
   arrives the same way, and Yumi at the top sends one ping as the page
   opens. Celadon in Standard, ice in Cosmic. Reduced motion: none of it.

   A row opts in with data-receive-row; its parts with data-receive-avatar,
   -name, -line and -dot (ConversationRow); Yumi's mark with
   data-receive-origin.
   ========================================================= */

const STAGGER_MS = 70;
const STAGGER_CAP_MS = 560;
const DECODE_MS = 380;
const GLYPHS = "▓▒░◆◇●○⌁⌇∆∑01<>/";
const OUT_BACK = "cubic-bezier(0.34, 1.32, 0.64, 1)";
const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

function ping(host: HTMLElement, rings: number, size = "100%") {
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  for (let i = 0; i < rings; i += 1) {
    const ring = document.createElement("span");
    ring.className = "receive-ping";
    ring.style.width = ring.style.height = size;
    ring.setAttribute("aria-hidden", "true");
    host.appendChild(ring);
    const animation = ring.animate(
      [
        { transform: "translate(-50%, -50%) scale(1)", opacity: 0.85 },
        { transform: "translate(-50%, -50%) scale(2.1)", opacity: 0 },
      ],
      { duration: 700, delay: i * 140, easing: OUT, fill: "backwards" },
    );
    const remove = () => ring.remove();
    animation.finished.then(remove, remove);
  }
}

export default function MessagesReceive({ rootRef }: { rootRef: React.RefObject<HTMLElement | null> }) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof root.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const animations: Animation[] = [];
    const timers: number[] = [];
    const decoding = new Set<HTMLElement>();
    let frame = 0;
    let batch = 0;
    let batchTimer = 0;

    // Yumi sends one ping as the page opens.
    const origin = root.querySelector<HTMLElement>("[data-receive-origin]");
    if (origin) ping(origin, 3, "min(104px, 60%)");

    function decode(now: number) {
      let running = false;
      for (const name of decoding) {
        const from = Number(name.dataset.decodeFrom);
        const text = name.dataset.decodeText ?? "";
        const t = (now - from) / DECODE_MS;
        if (t >= 1) {
          name.removeAttribute("data-decode");
          decoding.delete(name);
          continue;
        }
        running = true;
        if (t < 0) {
          name.dataset.decode = text.replace(/\S/g, "·");
          continue;
        }
        const chars = Array.from(text);
        const settled = Math.floor(t * chars.length);
        name.dataset.decode = chars
          .map((char, i) => (i < settled || char === " " ? char : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join("");
      }
      frame = running ? requestAnimationFrame(decode) : 0;
    }

    const receive = (row: HTMLElement, delay: number) => {
      animations.push(
        row.animate(
          [
            { transform: "translateX(36px)", opacity: 0 },
            { opacity: 1, offset: 0.45 },
            { transform: "translateX(0)", opacity: 1 },
          ],
          { duration: 460, delay, easing: OUT_BACK, fill: "backwards" },
        ),
      );

      // The light of its reception, sweeping across.
      if (getComputedStyle(row).position === "static") row.style.position = "relative";
      const sweep = document.createElement("span");
      sweep.className = "receive-sweep";
      sweep.setAttribute("aria-hidden", "true");
      row.appendChild(sweep);
      const swept = sweep.animate(
        [
          { transform: "translateX(-60%)", opacity: 0 },
          { opacity: 1, offset: 0.2 },
          { transform: "translateX(160%)", opacity: 0 },
        ],
        { duration: 520, delay: delay + 80, easing: OUT, fill: "backwards" },
      );
      const removeSweep = () => sweep.remove();
      swept.finished.then(removeSweep, removeSweep);

      const avatar = row.querySelector<HTMLElement>("[data-receive-avatar]");
      if (avatar) timers.push(window.setTimeout(() => ping(avatar, 1), delay + 200));

      const name = row.querySelector<HTMLElement>("[data-receive-name]");
      const text = name?.textContent?.trim();
      if (name && text) {
        name.dataset.decodeFrom = String(performance.now() + delay + 140);
        name.dataset.decodeText = text;
        decoding.add(name);
        if (!frame) frame = requestAnimationFrame(decode);
      }

      const line = row.querySelector<HTMLElement>("[data-receive-line]");
      if (line) {
        animations.push(
          line.animate(
            [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
            { duration: 420, delay: delay + 220, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "backwards" },
          ),
        );
      }

      const dot = row.querySelector<HTMLElement>("[data-receive-dot]");
      if (dot) {
        animations.push(
          dot.animate(
            [{ transform: "scale(0)" }, { transform: "scale(1.35)", offset: 0.6 }, { transform: "scale(1)" }],
            { duration: 360, delay: delay + 420, easing: OUT_BACK, fill: "backwards" },
          ),
        );
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement)
          .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
        for (const row of seen) {
          observer.unobserve(row);
          receive(row, Math.min(batch * STAGGER_MS, STAGGER_CAP_MS));
          batch += 1;
        }
        // Rows seen in the same moment share a stagger; a later moment starts afresh.
        window.clearTimeout(batchTimer);
        batchTimer = window.setTimeout(() => { batch = 0; }, 120);
      },
      { threshold: 0.2 },
    );

    const watched = new WeakSet<Element>();
    const watch = () => {
      for (const row of Array.from(root.querySelectorAll("[data-receive-row]"))) {
        if (watched.has(row)) continue;
        watched.add(row);
        observer.observe(row);
      }
    };
    watch();
    // Conversations load after the page: each new row is watched as it mounts.
    const mutations = new MutationObserver(watch);
    mutations.observe(root, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutations.disconnect();
      window.clearTimeout(batchTimer);
      timers.forEach((id) => window.clearTimeout(id));
      animations.forEach((animation) => animation.cancel());
      if (frame) cancelAnimationFrame(frame);
      for (const name of decoding) name.removeAttribute("data-decode");
      root.querySelectorAll(".receive-sweep, .receive-ping").forEach((node) => node.remove());
    };
  }, [rootRef]);

  return null;
}
