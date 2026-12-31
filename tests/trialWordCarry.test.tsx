import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import TrialWordCarry from "@/components/foundation/TrialWordCarry";
import { rememberGift, waitingGift } from "@/lib/hello/keptWord";
import { metPet, rememberMetPet } from "@/lib/landing/metPet";
import { rememberTrialWord, trialWordWaiting } from "@/lib/landing/trialCarry";
import { keepPhrase, resetNotebookForTests, setNotebook } from "@/lib/landing/trialNotebook";

const door = vi.hoisted(() => {
  class DuplicateVocabularyError extends Error {}
  return { create: vi.fn(), claim: vi.fn(), tell: vi.fn(), DuplicateVocabularyError };
});

vi.mock("@/lib/vocabulary/createEntry", () => ({
  createVocabularyEntry: door.create,
  DuplicateVocabularyError: door.DuplicateVocabularyError,
}));
vi.mock("@/lib/shop/wallet", () => ({ claimLandingEgg: door.claim }));
vi.mock("@/lib/shop/family", () => ({ tellFamily: door.tell }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/components/stay/LandingPetNote", () => ({
  default: ({ id, left }: { id: string; left: number }) => <p>{`${id} ${left}`}</p>,
}));
vi.mock("@/components/stay/GiftWordNote", () => ({
  default: ({ from, word }: { from: string; word: string }) => <p>{`${from}: ${word}`}</p>,
}));
vi.mock("@/hooks/useDisplayLanguages", () => ({
  default: () => ({ learningLanguage: "fr", supportLanguage: "ja", pair: ["fr", "ja"] }),
}));

const card = { id: "phrase" as const, text: "海豚", lang: "zh-Hant", speech: null, meaning: "dolphin", why: "a private line" };

beforeEach(() => {
  window.localStorage.clear();
  resetNotebookForTests();
  door.create.mockReset().mockResolvedValue({});
  door.claim.mockReset().mockResolvedValue({ given: true, state: { egg: { needed: 3 } } });
  door.tell.mockReset();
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

describe("who was met on the landing page", () => {
  it("is brought home before the word is saved, so the word counts towards the egg", async () => {
    rememberMetPet("hatch-axolotl");
    rememberTrialWord(true);
    render(<TrialWordCarry userId="reader" />);
    expect(await screen.findByText("hatch-axolotl 2")).toBeTruthy();
    expect(door.claim.mock.calls[0][1]).toBe("hatch-axolotl");
    expect(door.claim.mock.invocationCallOrder[0]).toBeLessThan(door.create.mock.invocationCallOrder[0]);
    expect(door.tell).toHaveBeenCalledTimes(1);
    expect(metPet()).toBeNull();
    expect(trialWordWaiting()).toBe(false);
  });

  it("comes alone when no word was kept, and saves nothing", async () => {
    rememberMetPet("hatch-dragon");
    render(<TrialWordCarry userId="reader" />);
    expect(await screen.findByText("hatch-dragon 3")).toBeTruthy();
    expect(door.create).not.toHaveBeenCalled();
  });

  it("says nothing to a reader who has had an egg already, and asks no more", async () => {
    door.claim.mockResolvedValue({ given: false, state: { egg: null } });
    rememberMetPet("hatch-dragon");
    const { container } = render(<TrialWordCarry userId="reader" />);
    await waitFor(() => expect(metPet()).toBeNull());
    expect(container.textContent).toBe("");
  });

  it("waits for the next opening when it could not be asked, and the word does not wait with it", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    door.claim.mockRejectedValue(new Error("no signal"));
    rememberMetPet("hatch-parrot");
    rememberTrialWord(true);
    render(<TrialWordCarry userId="reader" />);
    await waitFor(() => expect(trialWordWaiting()).toBe(false));
    expect(metPet()).toBe("hatch-parrot");
    quiet.mockRestore();
  });

  it("is only ever one of the seven, for a week", () => {
    rememberMetPet("pal-fox");
    expect(metPet()).toBeNull();
    rememberMetPet("hatch-parrot");
    expect(metPet(Date.now() + 8 * 24 * 60 * 60 * 1000)).toBeNull();
  });
});

describe("the word a friend's Yumi brought", () => {
  const gift = {
    id: "walk-hello-3", from: "Geneviève", pair: ["ko", "it"] as const,
    sense: { ko: { text: "여행" }, it: { text: "viaggio" }, fr: { text: "voyage", partOfSpeech: "noun" }, ja: { text: "旅行" } },
  };

  it("goes into the library in the reader's own two languages, and is said once", async () => {
    rememberGift(gift);
    render(<TrialWordCarry userId="reader" />);
    expect(await screen.findByText("Geneviève: voyage")).toBeTruthy();
    expect(door.create).toHaveBeenCalledTimes(1);
    expect(door.create.mock.calls[0][0]).toMatchObject({
      userId: "reader", term: "voyage", translation: "旅行", partOfSpeech: "noun",
      language: { stated: { term: "fr", translation: "ja" } },
    });
    expect(waitingGift()).toBeNull();
  });

  it("says nothing of a word the library already had, and does not ask again", async () => {
    door.create.mockRejectedValue(new door.DuplicateVocabularyError());
    rememberGift(gift);
    render(<TrialWordCarry userId="reader" />);
    await waitFor(() => expect(waitingGift()).toBeNull());
    expect(screen.queryByText(/voyage/)).toBeNull();
  });

  it("waits for another opening when it could not be saved", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    door.create.mockRejectedValue(new Error("no signal"));
    rememberGift(gift);
    render(<TrialWordCarry userId="reader" />);
    await waitFor(() => expect(quiet).toHaveBeenCalled());
    expect(waitingGift()?.id).toBe("walk-hello-3");
    quiet.mockRestore();
  });
});
