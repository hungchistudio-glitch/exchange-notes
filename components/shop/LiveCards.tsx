"use client";

import { useEffect } from "react";

import { isScrolling } from "@/lib/shop/scrollQuiet";
import { thumbnailsPaused } from "@/lib/shop/thumbnailQueue";
import type { LiveCardStage } from "@/lib/yumi3d/liveCard";

/* 商品卡自己動 (Chi, 2026-12-10): which card plays, and when. Once the
   catalogue has come to rest, the one nearest its middle does what its piece
   does for a few seconds (lib/yumi3d/liveCard.ts), then a few of those round
   it, one at a time and with a rest between. A mouse over a card plays that
   one. Nothing plays while the reader is scrolling, turning Yumi, trying
   something on or reading a sheet, or under reduced motion.

   Ready before it plays (Chi, 2026-12-20: 先備好再動): the card to come next
   is made ready while the one before rests (liveCard.ts, `prepare`), and the
   first after a scroll waits a little longer for the page to be quiet. */

/** After the last scroll, and between one card and the next. */
const SETTLE = 900;
const REST = 1_300;
/** After a piece is tapped: the stand is what to look at. */
const AFTER_TAP = 4_500;
/** How many play before the shop is quiet until the next scroll. */
const IN_A_ROW = 4;
const HOVER = 130;

const CARD = "[data-live-card]";

/** The cards on the screen. Only asks what is at a few places, so nothing has to be watched. */
function cardsOnScreen(): Map<HTMLElement, DOMRect> {
  const w = window.innerWidth, h = window.innerHeight;
  const found = new Map<HTMLElement, DOMRect>();
  for (let row = 1; row <= 9; row += 1) for (const x of [0.17, 0.5, 0.83, 0.97]) {
    const card = document.elementFromPoint(w * x, (h * row) / 10)?.closest<HTMLElement>(CARD);
    if (card && !found.has(card)) found.set(card, card.getBoundingClientRect());
  }
  return found;
}

/** Those that can be seen whole, the nearest to the middle first. */
function wholeCards(found: ReadonlyMap<HTMLElement, DOMRect>): HTMLElement[] {
  const w = window.innerWidth;
  const whole = [...found].filter(([card, r]) => {
    if (r.left < -2 || r.right > w + 2) return false;
    // Its picture, which is its upper part, is under neither the stand nor the bar.
    const host = card.querySelector("[data-card-picture]")?.getBoundingClientRect();
    return !!host && [host.top + 6, host.bottom - 6].every(y => document.elementFromPoint((host.left + host.right) / 2, y)?.closest(CARD) === card);
  });
  if (!whole.length) return [];
  const middle = (Math.min(...whole.map(([, r]) => r.top)) + Math.max(...whole.map(([, r]) => r.bottom))) / 2;
  const far = (r: DOMRect) => Math.hypot((r.left + r.right) / 2 - w / 2, (r.top + r.bottom) / 2 - middle);
  return whole.sort(([, a], [, b]) => far(a) - far(b)).map(([card]) => card);
}

const busy = () => document.hidden || thumbnailsPaused() || isScrolling(performance.now()) || !!document.querySelector('[aria-modal="true"]');

export default function LiveCards() {
  useEffect(() => {
    let stage: LiveCardStage | null = null;
    let gone = false, timer = 0, row = 0, playing = false;
    const lately: string[] = [];
    /* The lamp on a living card breathes only where it can be seen: a
       hundred and thirty of them, most off the screen, were worked out again
       on every frame the stand drew (2026-12-11). */
    let lit: HTMLElement[] = [];
    const light = (cards: Iterable<HTMLElement>) => {
      const now = [...cards];
      for (const card of lit) if (!now.includes(card)) delete card.dataset.lit;
      for (const card of now) card.dataset.lit = "";
      lit = now;
    };
    const canHover = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches ?? false;

    const later = (ms: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(next, ms);
    };
    const play = async (card: HTMLElement) => {
      const id = card.dataset.liveCard, host = card.querySelector<HTMLElement>("[data-card-picture]");
      if (!id || !host) return;
      if (!stage) {
        const { createLiveCardStage } = await import("@/lib/yumi3d/liveCard");
        if (gone) return;
        stage = createLiveCardStage();
        if (!stage || busy()) return;
      }
      lately.push(id);
      if (lately.length > 24) lately.shift();
      playing = true;
      const seen = await stage.play(host, id).catch(() => false);
      playing = false;
      if (gone || stage.slow) return;
      if (seen) row += 1;
      if (row < IN_A_ROW) {
        later(REST);
        prepareNext();
      }
    };
    /** The one in the middle first; then whoever has not been seen for longest. */
    const choose = (cards: HTMLElement[]) =>
      cards.find(one => !lately.includes(one.dataset.liveCard!)) ??
      cards.sort((a, b) => lately.lastIndexOf(a.dataset.liveCard!) - lately.lastIndexOf(b.dataset.liveCard!))[0];
    const next = () => {
      if (gone) return;
      if (busy()) { later(SETTLE); return; }
      const found = cardsOnScreen();
      light(found.keys());
      if (playing || stage?.slow) return;
      const card = choose(wholeCards(found));
      if (card) void play(card);
    };
    /** The card that will play after this rest, made ready during it. */
    const prepareNext = () => {
      if (gone || !stage || stage.slow || busy()) return;
      const card = choose(wholeCards(cardsOnScreen()));
      const id = card?.dataset.liveCard, host = card?.querySelector<HTMLElement>("[data-card-picture]");
      if (id && host) stage.prepare(host, id);
    };

    const onScroll = () => { row = 0; stage?.stop(); later(SETTLE); };
    const onDown = (event: PointerEvent) => {
      stage?.stop();
      later((event.target as Element | null)?.closest?.(CARD) ? AFTER_TAP : 900);
    };
    let over: HTMLElement | null = null, hover = 0;
    const onOver = (event: PointerEvent) => {
      const card = (event.target as Element | null)?.closest?.<HTMLElement>(CARD) ?? null;
      if (card === over) return;
      over = card;
      window.clearTimeout(hover);
      if (!card) return;
      hover = window.setTimeout(() => {
        if (gone || stage?.slow || busy()) return;
        window.clearTimeout(timer);
        row = IN_A_ROW;
        void play(card);
      }, HOVER);
    };
    const onHidden = () => { if (document.hidden) stage?.stop(); else later(SETTLE); };

    // Every scroller there is, the shelves' own too.
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("pointerdown", onDown, { passive: true, capture: true });
    document.addEventListener("visibilitychange", onHidden);
    if (canHover) document.addEventListener("pointerover", onOver, { passive: true });
    later(1_600);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      window.clearTimeout(hover);
      document.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("pointerdown", onDown, { capture: true });
      document.removeEventListener("visibilitychange", onHidden);
      document.removeEventListener("pointerover", onOver);
      light([]);
      stage?.dispose();
    };
  }, []);
  return null;
}
