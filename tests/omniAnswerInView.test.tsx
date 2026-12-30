import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import OmniLexiconConsole from "@/components/cosmic/OmniLexiconConsole";

/* =========================================================
   An answer on Cosmic's home comes into view (2026-12-29)

   On an iPhone in Safari the console stands in the lower half of the screen
   and its answer opened below it, under the core.
   ========================================================= */

const lookup = vi.hoisted(() => ({ status: "idle", result: null as unknown, submit: vi.fn(), kept: "idle" }));

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "traditional-chinese" }));
vi.mock("@/contexts/LearningLanguageContext", () => ({
  useLearningLanguageContext: () => ({ learningLanguage: "en", nativeLanguage: "zh-TW" }),
}));
vi.mock("@/contexts/VocabularyContext", () => ({ useVocabulary: () => ({ items: [], addItem: vi.fn() }) }));
vi.mock("@/hooks/lexicon/useLexiconSearch", () => ({
  default: () => ({
    query: "rainbow", setQuery: vi.fn(), submit: lookup.submit, reset: vi.fn(), status: lookup.status, result: lookup.result, savedMatches: [],
  }),
}));
vi.mock("@/hooks/lexicon/useLexiconSave", () => ({ default: () => ({ stateFor: () => lookup.kept }) }));
vi.mock("@/hooks/lexicon/useLexiconShare", () => ({ default: () => ({ share: vi.fn(), copied: false }) }));
vi.mock("@/hooks/useVocabularyFriendPicker", () => ({ default: () => ({ friendPickerItem: null }) }));
vi.mock("@/hooks/useVoiceInput", () => ({ default: () => ({ supported: false, listening: false, phase: "idle" }) }));
vi.mock("@/components/lexicon/LexiconResults", () => ({ default: () => <p>answer</p> }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const come = vi.fn();
let foot = 900;

describe("an answer on Cosmic's home", () => {
  beforeEach(() => {
    come.mockReset();
    foot = 900;
    Object.assign(lookup, { status: "searching", result: null, kept: "idle" });
    Element.prototype.scrollIntoView = come;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => ({ bottom: foot }) as DOMRect);
  });
  afterEach(() => vi.unstubAllGlobals());

  const arrive = (view: ReturnType<typeof render>, result: object) => {
    Object.assign(lookup, { status: "ready", result });
    view.rerender(<OmniLexiconConsole />);
  };

  it("brings the page up to it, once for each", () => {
    const view = render(<OmniLexiconConsole />);
    expect(come).not.toHaveBeenCalled();

    arrive(view, { early: true });
    expect(come).toHaveBeenCalledExactlyOnceWith({ block: "start", behavior: "smooth" });

    // The AI's answer takes the offline one's place where the reader is.
    arrive(view, { early: false });
    expect(come).toHaveBeenCalledTimes(1);

    Object.assign(lookup, { status: "searching", result: null });
    view.rerender(<OmniLexiconConsole />);
    arrive(view, {});
    expect(come).toHaveBeenCalledTimes(2);
  });

  it("leaves the page alone when all of it is in view, and jumps under reduced motion", () => {
    foot = 500;
    arrive(render(<OmniLexiconConsole />), {});
    expect(come).not.toHaveBeenCalled();

    foot = 900;
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), addEventListener() {}, removeEventListener() {} }));
    arrive(render(<OmniLexiconConsole />), {});
    expect(come).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
  });

  /* It stood exactly on the key that keeps the word, on a screen of any
     height: a newcomer who had chosen Cosmic could keep nothing. */
  it("has the tour's card step aside until the word is kept", () => {
    const tucked = () => document.querySelector("[data-home-search-results]")!.hasAttribute("data-coach-tuck");
    const word = { kind: "word", entry: { term: "rainbow", translation: "彩虹" } };
    const view = render(<OmniLexiconConsole />);
    expect(tucked()).toBe(false);

    arrive(view, word);
    expect(tucked()).toBe(true);

    lookup.kept = "saved";
    view.rerender(<OmniLexiconConsole />);
    expect(tucked()).toBe(false);

    lookup.kept = "idle";
    arrive(view, { ...word, kind: "sentence" });
    expect(tucked()).toBe(false);
  });

  it("puts the keyboard away as the question is sent", () => {
    render(<OmniLexiconConsole />);
    const field = screen.getByRole("textbox");
    field.focus();
    fireEvent.submit(field.closest("form")!);
    expect(lookup.submit).toHaveBeenCalled();
    expect(document.activeElement).not.toBe(field);
  });
});
