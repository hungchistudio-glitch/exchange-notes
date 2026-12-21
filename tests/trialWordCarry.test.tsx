import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import TrialWordCarry from "@/components/foundation/TrialWordCarry";
import { rememberTrialWord, trialWordWaiting } from "@/lib/landing/trialCarry";
import { keepPhrase, resetNotebookForTests, setNotebook } from "@/lib/landing/trialNotebook";

const door = vi.hoisted(() => {
  class DuplicateVocabularyError extends Error {}
  return { create: vi.fn(), DuplicateVocabularyError };
});

vi.mock("@/lib/vocabulary/createEntry", () => ({
  createVocabularyEntry: door.create,
  DuplicateVocabularyError: door.DuplicateVocabularyError,
}));
vi.mock("@/hooks/useDisplayLanguages", () => ({
  default: () => ({ learningLanguage: "fr", supportLanguage: "ja", pair: ["fr", "ja"] }),
}));

const card = { id: "phrase" as const, text: "海豚", lang: "zh-Hant", speech: null, meaning: "dolphin", why: "a private line" };

beforeEach(() => {
  window.localStorage.clear();
  resetNotebookForTests();
  door.create.mockReset().mockResolvedValue({});
});

describe("the word kept on the landing page", () => {
  it("is remembered as kept, without a word of what was typed", () => {
    keepPhrase(card);
    expect(trialWordWaiting()).toBe(true);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain("private");
    setNotebook([]);
    expect(trialWordWaiting()).toBe(false);
  });

  it("goes into the library in the reader's own two languages, once", async () => {
    rememberTrialWord(true);
    render(<TrialWordCarry userId="reader" />);
    await waitFor(() => expect(trialWordWaiting()).toBe(false));
    expect(door.create).toHaveBeenCalledTimes(1);
    expect(door.create.mock.calls[0][0]).toMatchObject({ userId: "reader", term: "dauphin", translation: "イルカ" });
  });

  it("is done when the library already has it", async () => {
    door.create.mockRejectedValue(new door.DuplicateVocabularyError());
    rememberTrialWord(true);
    render(<TrialWordCarry userId="reader" />);
    await waitFor(() => expect(trialWordWaiting()).toBe(false));
  });

  it("waits for another opening when it could not be saved", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    door.create.mockRejectedValue(new Error("no signal"));
    rememberTrialWord(true);
    render(<TrialWordCarry userId="reader" />);
    await waitFor(() => expect(quiet).toHaveBeenCalled());
    expect(trialWordWaiting()).toBe(true);
    quiet.mockRestore();
  });

  it("is forgotten after a week", () => {
    rememberTrialWord(true);
    expect(trialWordWaiting(Date.now() + 8 * 24 * 60 * 60 * 1000)).toBe(false);
  });
});
