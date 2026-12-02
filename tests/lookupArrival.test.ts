import { afterEach, describe, expect, it, vi } from "vitest";

import { playLookupArrival, sweepExample } from "@/lib/lexicon/lookupArrival";

describe("a looked-up word arriving", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("decodes the headword and hands it back exactly, and leaves nothing behind", () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<article><p data-holo-word="">mariposa</p><div data-lookup-part="meaning">蝴蝶</div></article>`;
    const card = document.querySelector("article")!;
    const stop = playLookupArrival(card);
    expect(document.querySelector("[data-lookup-arrival]")).not.toBeNull();
    stop();
    expect(card.querySelector("[data-holo-word]")!.textContent).toBe("mariposa");
    expect(document.querySelector("[data-lookup-arrival]")).toBeNull();
    expect(card.children).toHaveLength(2);
  });

  it("ends at once when the reader touches the page", () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<article><p data-holo-word="">hola</p></article>`;
    playLookupArrival(document.querySelector("article")!);
    window.dispatchEvent(new Event("pointerdown"));
    expect(document.querySelector("[data-lookup-arrival]")).toBeNull();
    expect(document.querySelector("[data-holo-word]")!.textContent).toBe("hola");
  });

  it("lights nothing where the browser has no highlights", () => {
    document.body.innerHTML = `<p>Una mariposa azul</p>`;
    expect(() => sweepExample([document.querySelector("p")!])()).not.toThrow();
  });
});
