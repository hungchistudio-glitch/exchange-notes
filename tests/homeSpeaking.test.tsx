import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { doneSpeaking, mayISpeak, resetSpeakingForTests, screenIsFree, speakingNow, startSpeaking, stopWanting, useTurn, want, type Speaker } from "@/lib/home/speaking";

/* One thing said at a time (the 2026-12-17 audit, Chi chose all of it): a
   pet's day first, then the egg, then the evolution capsule; whoever is on
   the screen keeps it until it goes. */

beforeEach(() => {
  resetSpeakingForTests();
  document.body.innerHTML = "";
});

describe("the turn", () => {
  it("goes to a pet's day before the egg, and the egg before the capsule, whoever asked first", () => {
    want("evolution-capsule");
    want("egg-note");
    want("family-note");
    expect(mayISpeak("evolution-capsule")).toBe(false);
    expect(mayISpeak("egg-note")).toBe(false);
    expect(mayISpeak("family-note")).toBe(true);
    startSpeaking("family-note");
    doneSpeaking("family-note");
    expect(mayISpeak("egg-note")).toBe(true);
    stopWanting("egg-note");
    expect(mayISpeak("evolution-capsule")).toBe(true);
  });

  it("is kept by whoever is on the screen, even from one that comes before it", () => {
    want("evolution-capsule");
    startSpeaking("evolution-capsule");
    want("family-note");
    expect(speakingNow()).toBe("evolution-capsule");
    expect(mayISpeak("family-note")).toBe(false);
    expect(mayISpeak("evolution-capsule")).toBe(true);
    doneSpeaking("evolution-capsule");
    expect(mayISpeak("family-note")).toBe(true);
  });

  it("is never given to one that did not ask", () => {
    expect(mayISpeak("egg-note")).toBe(false);
  });

  it("is taken by a note drawn by React when it comes, and let go when it unmounts", () => {
    const seen: boolean[] = [];
    function Note({ who, wanted }: { who: Speaker; wanted: boolean }) {
      seen.push(useTurn(who, wanted));
      return null;
    }
    act(() => startSpeaking("egg-note"));
    const note = render(<Note who="family-note" wanted />);
    expect(seen.at(-1)).toBe(false);
    act(() => doneSpeaking("egg-note"));
    expect(seen.at(-1)).toBe(true);
    expect(speakingNow()).toBe("family-note");
    note.unmount();
    expect(speakingNow()).toBeNull();
  });
});

describe("a free screen", () => {
  it("has no tour step, no tip and no dialog", () => {
    expect(screenIsFree({ coaching: false, tip: false })).toBe(true);
    expect(screenIsFree({ coaching: true, tip: false })).toBe(false);
    expect(screenIsFree({ coaching: false, tip: true })).toBe(false);
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    document.body.append(dialog);
    expect(screenIsFree({ coaching: false, tip: false })).toBe(false);
  });
});
