import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   Home stands still while she asks

   Yumi stands in the middle of what the lines under her leave, and the whole
   of Home with her: the field, the words and the review key. The hint under
   her status is not said while she is fed, and it used to leave the page, so
   Home sank by twelve pixels for as long as she asked and came up again
   afterwards (measured 2026-12-30). It keeps its room now.
   ========================================================= */

vi.mock("@/hooks/i18n/useTranslation", () => ({ default: () => ({ language: "english", t: english }) }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "en", supportLanguage: "zh-TW" }) }));
vi.mock("@/contexts/LearningLanguageContext", () => ({ useLearningLanguageContext: () => ({ learningLanguage: "en", nativeLanguage: "zh-TW" }) }));
vi.mock("@/hooks/preferences/useDailyGoalWords", () => ({ default: () => 3 }));
vi.mock("@/hooks/usePhonetics", () => ({ default: () => () => null }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/supabase/sessionUser", () => ({ getSessionUser: async () => null }));
vi.mock("@/lib/speech", async (original) => ({
  ...(await original<typeof import("@/lib/speech")>()), speak: vi.fn(), stopSpeech: vi.fn() }));

import { reviewWords } from "@/components/home/yumi/reviewWords";
import YumiHomeStage, { type YumiLines } from "@/components/home/yumi/YumiHomeStage";
import english from "@/lib/i18n/en";

/* The day's one-time greetings would change her lines under the test. */
beforeEach(() => {
  const now = new Date();
  const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  for (const once of ["yumi-home-welcomed", "yumi-home-danced", "yumi-home-lonely-tear"]) window.localStorage.setItem(once, today);
});

describe("the line under her status", () => {
  it("keeps its room while she asks a capsule's word, and is said again after", async () => {
    const said = vi.fn<(lines: YumiLines) => void>();
    render(<YumiHomeStage items={reviewWords} onLinesChange={said} />);
    const { secondary } = said.mock.lastCall![0];
    expect(secondary).not.toBe("");
    const hint = () => screen.getByText(secondary);
    expect(hint()).not.toHaveAttribute("data-unsaid");

    fireEvent.click(document.querySelector("[data-yumi-cookie]")!);
    await screen.findByRole("dialog");
    expect(said).toHaveBeenLastCalledWith({ primary: english.vocabulary.mascot.feedingAnticipating, secondary: "" });
    expect(hint()).toHaveAttribute("data-unsaid");

    fireEvent.click(screen.getByRole("button", { name: english.common.close }));
    await waitFor(() => expect(hint()).not.toHaveAttribute("data-unsaid"));
    expect(said.mock.lastCall![0].secondary).toBe(secondary);
  });
});
