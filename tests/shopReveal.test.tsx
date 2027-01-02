import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import useLaidShelves from "@/components/shop/useLaidShelves";
import useShopReveal from "@/components/shop/useShopReveal";
import { markScrolling } from "@/lib/shop/scrollQuiet";

/* =========================================================
   The shop's pieces arriving as they come into view

   Cards rise in as they scroll onto the screen, a beat apart in reading
   order, once each; cards added later (a filter, a collection) arrive
   the same way. Without IntersectionObserver everything is just shown.
   ========================================================= */

type Fire = (targets: Element[]) => void;
let fire: Fire = () => {};

class FakeObserver {
  observed = new Set<Element>();
  constructor(callback: IntersectionObserverCallback) {
    fire = targets => callback(targets.map((target, index) => ({
      target,
      isIntersecting: true,
      boundingClientRect: { top: 0, left: index * 100 } as DOMRect,
    } as IntersectionObserverEntry)), this as unknown as IntersectionObserver);
  }
  observe(element: Element) { this.observed.add(element); }
  unobserve(element: Element) { this.observed.delete(element); }
  disconnect() { this.observed.clear(); }
}

function Shelf({ count }: { count: number }) {
  const ref = useRef<HTMLElement>(null);
  useShopReveal(ref, "li");
  return (
    <section ref={ref} data-reveal="on">
      <ul>{Array.from({ length: count }, (_, i) => <li key={i}>piece {i}</li>)}</ul>
    </section>
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("pieces arriving in the shop", () => {
  it("reveals the cards as they come into view, a beat apart", async () => {
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    const { container, rerender } = render(<Shelf count={3} />);
    const items = [...container.querySelectorAll("li")];
    expect(items.every(item => !item.dataset.revealed)).toBe(true);
    fire(items);
    expect(items.map(item => item.dataset.revealed)).toEqual(["true", "true", "true"]);
    expect(items.map(item => item.style.getPropertyValue("--reveal-delay"))).toEqual(["0ms", "45ms", "90ms"]);

    // A card added later arrives the same way.
    rerender(<Shelf count={4} />);
    await new Promise(resolve => setTimeout(resolve, 0));
    const added = container.querySelectorAll("li")[3];
    expect(added.dataset.revealed).toBeUndefined();
    fire([added]);
    expect(added.dataset.revealed).toBe("true");
  });

  it("simply shows everything without IntersectionObserver", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { container } = render(<Shelf count={2} />);
    expect(container.querySelector("section")).toHaveAttribute("data-reveal", "off");
  });
});

/* Laid out only as they came in, they held a scroll down the shop at 24
   frames a second on every visit but the day's first (Chi, 2027-01-01). */
describe("the shelves laid out ahead", () => {
  function Shop({ shelves, ready = true, behindDoors = false }: { shelves: number; ready?: boolean; behindDoors?: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    useLaidShelves(ref, "section", ready, behindDoors);
    return <div ref={ref}>{Array.from({ length: shelves }, (_, at) => <section key={at}><ul><li>{at}</li><li>another</li></ul></section>)}</div>;
  }

  it("asks where one piece of each is, a little at a time, and never while the page is scrolled", async () => {
    vi.useFakeTimers();
    const asked: string[] = [];
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      asked.push(this.textContent ?? "");
      // A slow phone: each takes a turn of its own.
      took += 20;
      return new DOMRect();
    });
    let took = 0;
    const now = performance.now.bind(performance);
    vi.spyOn(performance, "now").mockImplementation(() => now() + took);
    try {
      const { rerender, container } = render(<Shop shelves={4} ready={false} />);
      vi.advanceTimersByTime(1_000);
      expect(asked).toEqual([]);
      rerender(<Shop shelves={4} />);
      vi.advanceTimersByTime(125);
      expect(asked).toEqual(["0"]);
      vi.advanceTimersByTime(50);
      expect(asked).toEqual(["0", "1"]);

      for (let i = 0; i < 20; i += 1) { markScrolling(); vi.advanceTimersByTime(50); }
      expect(asked).toHaveLength(2);
      vi.advanceTimersByTime(1_000);
      expect(asked).toEqual(["0", "1", "2", "3"]);
      // A quick one does all it can in a turn.
      const quick = render(<Shop shelves={6} />);
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) { asked.push(`quick ${this.textContent}`); return new DOMRect(); });
      vi.advanceTimersByTime(125);
      expect(asked.filter(one => one.startsWith("quick"))).toHaveLength(6);
      quick.unmount();
      // Behind the doors a slow one does a few at a time: each turn has the page drawn again.
      let behind = 0;
      const doors = render(<Shop shelves={12} behindDoors />);
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => { behind += 1; took += 20; return new DOMRect(); });
      vi.advanceTimersByTime(125);
      expect(behind).toBe(5);
      doors.unmount();
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) { asked.push(`quick ${this.textContent}`); return new DOMRect(); });
      // They are not made visible for it: painting them all is the browser's to carry at every scroll.
      expect(container.querySelector("section")!.attributes).toHaveLength(0);

      // A filter puts up another: that one only.
      rerender(<Shop shelves={5} />);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(asked.at(-1)).toBe("quick 4");
      expect(asked).toHaveLength(4 + 6 + 1);
    } finally {
      vi.restoreAllMocks();
      vi.useRealTimers();
    }
  });
});
