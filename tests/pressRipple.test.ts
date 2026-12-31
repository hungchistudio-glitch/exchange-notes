import { afterEach, describe, expect, it, vi } from "vitest";

import { ripple } from "@/lib/motion/pressFeedback";

/* The ripple is the shape of what is seen of a key (lib/motion/pressFeedback.ts). */

const box = (left: number, top: number, width: number, height: number) => () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect;
const clips = () => [...document.querySelectorAll<HTMLElement>("[data-press-ripples] > span")];

function key(face: boolean) {
  document.body.innerHTML = `<button style="border-radius: 20px"><span ${face ? "data-press-face" : ""} style="display: block; border-radius: 50%"></span>Not now</button>`;
  const button = document.querySelector("button")!;
  button.getBoundingClientRect = box(100, 500, 120, 110);
  button.querySelector("span")!.getBoundingClientRect = box(130, 504, 60, 60);
  return button;
}

describe("the press ripple", () => {
  afterEach(() => { document.body.innerHTML = ""; });

  it("is the key's own box, or the part of it that is marked as its face", () => {
    Element.prototype.animate = vi.fn() as unknown as Element["animate"];
    ripple(key(false), 150, 590);
    expect(clips().at(-1)!.style).toMatchObject({ left: "100px", width: "120px", height: "110px", borderRadius: "20px" });
    ripple(key(true), 150, 590);
    expect(clips().at(-1)!.style).toMatchObject({ left: "130px", top: "504px", width: "60px", height: "60px", borderRadius: "50%" });
  });
});
