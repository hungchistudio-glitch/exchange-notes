import { afterEach, describe, expect, it, vi } from "vitest";

/* Under reduced motion both openings must show the page at once. */
const reduceMotion = () =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} }));

afterEach(() => {
  vi.unstubAllGlobals();
});

import { playLoginPrint } from "@/components/auth/loginPrint";
import { GREETING_TITLES, greetingOrder, playGreeting } from "@/components/onboarding/steps/languagesGreeting";
import { scramble } from "@/lib/motion/scramble";

describe("the languages page's seven-language hello (Chi, 2026-12-01)", () => {
  it("asks in every other language first and lands on the reader's own", () => {
    const order = greetingOrder("zh-TW", ["en", "zh-TW", "es", "fr", "it", "ja", "ko"]);
    expect(order).toEqual(["en", "es", "fr", "it", "ja", "ko", "zh-TW"]);
    expect(Object.keys(GREETING_TITLES)).toHaveLength(7);
  });

  it("shows the page at once under reduced motion, so nothing stays hidden", () => {
    reduceMotion();
    const stage = document.createElement("div");
    stage.setAttribute("data-greet", "wait");
    const title = document.createElement("span");
    title.textContent = "你想學習哪一種語言？";
    stage.append(title);
    playGreeting(stage, title, ["en", "zh-TW"]);
    expect(stage.getAttribute("data-greet")).toBe("done");
    expect(title.textContent).toBe("你想學習哪一種語言？");
  });
});

describe("the sign-in card's print (Chi, 2026-12-05)", () => {
  it("lets go of the card at once under reduced motion", () => {
    reduceMotion();
    const card = document.createElement("section");
    card.setAttribute("data-print", "wait");
    card.appendChild(document.createElement("div")).setAttribute("data-print-content", "");
    const print = playLoginPrint(card);
    expect(card.getAttribute("data-print")).toBe("done");
    print.start();
    expect(card.style.clipPath).toBe("");
  });
});

describe("the text decode the openings share", () => {
  it("decodes in the text's own script and keeps its spaces and marks", () => {
    const noisy = scramble("日本語 · 한국어", 0);
    expect(noisy).toMatch(/^[^\s·]{3} · [^\s·]{3}$/);
    expect(scramble("Exchange Notes", 1)).toBe("Exchange Notes");
  });
});
