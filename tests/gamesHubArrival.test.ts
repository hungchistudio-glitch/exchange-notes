import { afterEach, describe, expect, it } from "vitest";

import { bindCardTilt, noteGamesFromKey, playDeal, takeGamesFromKey } from "@/lib/games/hubArrival";

describe("into the games from Home's key", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    window.sessionStorage.clear();
  });

  it("is read once, and only while it is fresh", () => {
    const key = document.createElement("a");
    document.body.appendChild(key);
    noteGamesFromKey(key);
    expect(takeGamesFromKey()).not.toBeNull();
    expect(takeGamesFromKey()).toBeNull();
    window.sessionStorage.setItem("exchange-notes:games-from-key", JSON.stringify({ x: 0, y: 0, w: 44, h: 44, at: Date.now() - 60_000 }));
    expect(takeGamesFromKey()).toBeNull();
  });

  it("deals, and on a touch lands everything at once and says so", () => {
    document.body.innerHTML = `<h1 id="sign">Yumi's games</h1><span id="pad"></span><a data-tilt-card><span data-card-art>♦</span></a><a data-tilt-card></a>`;
    let done = 0;
    playDeal({
      from: { x: 300, y: 18, w: 44, h: 44 },
      pad: document.getElementById("pad")!,
      sign: document.getElementById("sign")!,
      cards: Array.from(document.querySelectorAll<HTMLElement>("[data-tilt-card]")),
      done: () => done++,
    });
    expect(document.querySelector("[data-games-deal]")).not.toBeNull();
    window.dispatchEvent(new Event("pointerdown"));
    expect(document.querySelector("[data-games-deal]")).toBeNull();
    expect(done).toBe(1);
    expect(document.getElementById("pad")!.style.display).toBe("none");
  });

  it("leans a card toward the finger and lets it go", () => {
    document.body.innerHTML = `<ul id="cards"><li><a data-tilt-card>Hangyumi</a></li></ul>`;
    const root = document.getElementById("cards")!;
    const card = root.querySelector<HTMLElement>("[data-tilt-card]")!;
    card.getBoundingClientRect = () => ({ left: 0, top: 0, right: 300, bottom: 150, width: 300, height: 150, x: 0, y: 0, toJSON() {} }) as DOMRect;
    const unbind = bindCardTilt(root);
    card.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 290, clientY: 10, pointerType: "touch" }));
    expect(card.hasAttribute("data-tilting")).toBe(true);
    expect(parseFloat(card.style.getPropertyValue("--ry"))).toBeGreaterThan(0);
    window.dispatchEvent(new PointerEvent("pointerup", { pointerType: "touch" }));
    expect(card.hasAttribute("data-tilting")).toBe(false);
    unbind();
  });
});
