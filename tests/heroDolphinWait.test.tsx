import { act, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// No WebGL here: no print canvas, and the word is shown as soon as it is cut to.
vi.mock("@/components/landing/heroPrint", () => ({ playHeroPrint: () => null }));
vi.mock("@/components/landing/heroLife", () => ({ startHeroLife: () => () => {} }));

import HeroJourney from "@/components/landing/HeroJourney";
import { DOLPHIN_GRACE_MS, DOLPHIN_WAIT_MS } from "@/components/landing/heroPrintClock";

/*
 * The card's word is inked when the school's dolphin dives into it (Chi,
 * 2026-12-05: 魚群化成海豚). The school's script and the journey's load
 * apart, so the journey listens to what the school says on the page
 * (data-dolphin, data-dolphin-due) whichever starts first: on 2026-12-05
 * the journey read it before the school had said anything and inked the
 * word 0.6 s before the dolphin got there.
 */
function Stage({ attributes }: { attributes?: Record<string, string> }) {
  const ref = useRef<HTMLElement>(null);
  return (
    <main ref={ref} data-testid="stage" data-hero-journey="print" {...attributes}>
      <span data-journey-word="" data-testid="word">
        海豚
      </span>
      <HeroJourney stageRef={ref} />
    </main>
  );
}

const shown = (word: HTMLElement) => word.style.opacity === "1";

describe("the card's word waits for the dolphin", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance", "Date"] });
    HTMLElement.prototype.animate = vi.fn(() => ({ finished: Promise.resolve(), cancel() {} }) as unknown as Animation);
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });

  const advance = async (ms: number) => {
    await act(async () => {
      vi.advanceTimersByTime(ms);
    });
  };

  it("is inked as the print ends when the school says no dolphin is coming", async () => {
    const { getByTestId } = render(<Stage attributes={{ "data-dolphin": "none" }} />);
    const word = getByTestId("word");
    expect(shown(word)).toBe(false);
    await advance(200);
    expect(shown(word)).toBe(true);
  });

  it("waits for the dive, not the clock, while a dolphin is on its way", async () => {
    const due = String(performance.now() + 2400);
    const { getByTestId } = render(<Stage attributes={{ "data-dolphin": "swim", "data-dolphin-due": due }} />);
    const word = getByTestId("word");
    await advance(2000);
    expect(shown(word)).toBe(false);
    await act(async () => {
      window.dispatchEvent(new CustomEvent("landing-dolphin", { detail: { phase: "dive" } }));
    });
    expect(shown(word)).toBe(true);
  });

  it("hears the school when it speaks after the journey has started", async () => {
    const { getByTestId } = render(<Stage />);
    const word = getByTestId("word");
    const stage = getByTestId("stage");
    await advance(500);
    // The school's script arrives: a dolphin due well past the journey's own wait.
    await act(async () => {
      stage.setAttribute("data-dolphin-due", String(performance.now() + 3200));
      stage.setAttribute("data-dolphin", "swim");
    });
    await advance(DOLPHIN_WAIT_MS);
    expect(shown(word)).toBe(false);
    await act(async () => {
      window.dispatchEvent(new CustomEvent("landing-dolphin", { detail: { phase: "dive" } }));
    });
    expect(shown(word)).toBe(true);
  });

  it("stops waiting a little past the time the dolphin was due, if frames stopped", async () => {
    const due = String(performance.now() + 2400);
    const { getByTestId } = render(<Stage attributes={{ "data-dolphin": "swim", "data-dolphin-due": due }} />);
    const word = getByTestId("word");
    await advance(2400 + DOLPHIN_GRACE_MS - 50);
    expect(shown(word)).toBe(false);
    await advance(100);
    expect(shown(word)).toBe(true);
  });

  it("waits at most DOLPHIN_WAIT_MS for a school that never says anything", async () => {
    const { getByTestId } = render(<Stage />);
    const word = getByTestId("word");
    await advance(DOLPHIN_WAIT_MS - 50);
    expect(shown(word)).toBe(false);
    await advance(100);
    expect(shown(word)).toBe(true);
  });
});
