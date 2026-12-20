import { act, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The card's word is cut in its own face (2026-12-20). In Chrome its face
 * never came (the Zhuyin subset's weights split Noto Sans TC in two, see
 * scripts/font-css.mjs), the cut found it unloaded at the dive and the word
 * was inked plainly on every visit. Now the dive waits a moment for a face
 * still on its way, and the field worked out ahead waits for it too.
 */
const cutWord = vi.fn(() => true);
const prepareWord = vi.fn();
let faces: { resolve: (ok: boolean) => void } | null = null;
const wordFacesReady = vi.fn(() => new Promise<boolean>((resolve) => {
  faces = { resolve };
}));

vi.mock("@/components/landing/heroPrint", () => ({
  playHeroPrint: () => ({ done: Promise.resolve(), cutWord, prepareWord, stop() {} }),
  fontSheetsIn: () => Promise.resolve(),
  wordFacesReady: (...args: unknown[]) => wordFacesReady(...(args as [])),
}));
vi.mock("@/components/landing/heroLife", () => ({ startHeroLife: () => () => {} }));

import HeroJourney from "@/components/landing/HeroJourney";
import { facesLoaded } from "@/components/landing/heroMaterial";
import { WORD_FACE_WAIT_MS } from "@/components/landing/heroPrintClock";

function Stage({ due }: { due: string }) {
  const ref = useRef<HTMLElement>(null);
  return (
    <main ref={ref} data-hero-journey="print" data-dolphin="swim" data-dolphin-due={due}>
      <span data-journey-word="" data-testid="word">海豚</span>
      <HeroJourney stageRef={ref} />
    </main>
  );
}

describe("the card's word at the dive", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance", "Date"] });
    HTMLElement.prototype.animate = vi.fn(() => ({ finished: Promise.resolve(), cancel() {} }) as unknown as Animation);
    cutWord.mockClear();
    prepareWord.mockClear();
    wordFacesReady.mockClear();
    faces = null;
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });

  it("waits for its face, at most WORD_FACE_WAIT_MS, before it is cut", async () => {
    render(<Stage due={String(performance.now() + 2000)} />);
    // The field worked out ahead asks first; let it through.
    await act(async () => {});
    faces?.resolve(true);
    await act(async () => {});
    wordFacesReady.mockClear();

    await act(async () => {
      window.dispatchEvent(new CustomEvent("landing-dolphin", { detail: { phase: "dive" } }));
    });
    expect(wordFacesReady).toHaveBeenCalledWith(expect.any(HTMLElement), WORD_FACE_WAIT_MS);
    expect(cutWord).not.toHaveBeenCalled();
    await act(async () => {
      faces?.resolve(true);
    });
    expect(cutWord).toHaveBeenCalledTimes(1);
  });

  it("works out the word's field only once its face is in", async () => {
    render(<Stage due={String(performance.now() + 2000)} />);
    await act(async () => {});
    expect(wordFacesReady).toHaveBeenCalledTimes(1);
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(prepareWord).not.toHaveBeenCalled();
    await act(async () => {
      faces?.resolve(true);
    });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(prepareWord).toHaveBeenCalledTimes(1);
  });
});

describe("facesLoaded", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const face = (status: FontFaceLoadStatus, load: () => Promise<FontFace>) =>
    ({ status, load: vi.fn(load) }) as unknown as FontFace;

  it("answers at once when every face is in", async () => {
    const one = face("loaded", () => Promise.reject(new Error("not asked")));
    await expect(facesLoaded([one], 10)).resolves.toBe(true);
    expect(one.load).not.toHaveBeenCalled();
  });

  it("asks for a face not yet asked for, and answers when it comes", async () => {
    const one = face("unloaded", () => Promise.resolve({} as FontFace));
    await expect(facesLoaded([one], 1000)).resolves.toBe(true);
    expect(one.load).toHaveBeenCalledTimes(1);
  });

  it("gives up when the time runs out", async () => {
    vi.useFakeTimers();
    const one = face("loading", () => new Promise<FontFace>(() => {}));
    const answer = facesLoaded([one], WORD_FACE_WAIT_MS);
    vi.advanceTimersByTime(WORD_FACE_WAIT_MS);
    await expect(answer).resolves.toBe(false);
  });
});
