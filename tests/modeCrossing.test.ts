import { afterEach, describe, expect, it } from "vitest";

import { playBuild, playDawn, playDusk } from "@/lib/home/modeCrossing";

describe("the crossing between the two homes", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("draws the dusk and the dawn inside the veil, and stops cleanly", () => {
    for (const play of [playDusk, playDawn]) {
      const stage = document.createElement("div");
      document.body.appendChild(stage);
      const stop = play(stage, 1300);
      // The sky's washes, the sun and its light are the veil's own children.
      expect(stage.querySelectorAll("i").length).toBeGreaterThan(3);
      expect(() => stop()).not.toThrow();
    }
  });

  it("lays the build over the page and takes it away on a touch", () => {
    document.body.innerHTML = `<p data-deck-identity="">Command deck</p><div data-arrive="text">Readings</div>`;
    playBuild("yumi-cosmic");
    expect(document.querySelector("[data-mode-build]")).not.toBeNull();
    window.dispatchEvent(new Event("pointerdown"));
    expect(document.querySelector("[data-mode-build]")).toBeNull();
    expect(document.querySelector("[data-deck-identity]")?.textContent).toBe("Command deck");
  });
});
