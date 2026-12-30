import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import EvolutionCapsule from "@/components/family/EvolutionCapsule";
import OfflineBanner from "@/components/foundation/OfflineBanner";
import ProtectedNav from "@/components/foundation/layout/ProtectedNav";
import { resetSpeakingForTests } from "@/lib/home/speaking";
import { setInRound } from "@/lib/review/inRound";
import { familyForPreview } from "@/lib/shop/family";
import { wearForPreview } from "@/lib/shop/wornOutfit";

/* =========================================================
   While a review card is up (Chi, 2026-12-29: 複習時底列讓開)

   The four grades stand where the dock does. They used to lie under it: on
   an iPhone the top of each key was all that showed. Whatever else keeps to
   the foot or the top of the screen waits for the round to end.
   ========================================================= */

const page = vi.hoisted(() => ({ cosmic: false }));
vi.mock("next/navigation", () => ({ usePathname: () => "/review", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/contexts/InterfaceModeContext", () => ({ useInterfaceMode: () => ({ isCosmic: page.cosmic }) }));
vi.mock("@/contexts/LexiconSearchContext", () => ({ useLexiconSearchSheet: () => ({ openSearch: vi.fn() }) }));
vi.mock("@/hooks/messages/useUnreadMessageCount", () => ({ default: () => ({ unreadCount: 0 }) }));
vi.mock("@/hooks/friends/useIncomingFriendRequestCount", () => ({ default: () => ({ count: 0 }) }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/hooks/useReducedMotion", () => ({ default: () => false }));
vi.mock("@/lib/home/tutorialCoach", async (original) => ({ ...(await original<typeof import("@/lib/home/tutorialCoach")>()), COACH_FINISHED: 99, getCoachStep: () => 99 }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

beforeEach(() => {
  window.localStorage.clear();
  resetSpeakingForTests();
});
afterEach(() => {
  act(() => setInRound(false));
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("while a card is up", () => {
  it.each([false, true])("the dock is away, and back with the round's end (Cosmic: %s)", (cosmic) => {
    page.cosmic = cosmic;
    const { container } = render(<ProtectedNav />);
    expect(container.querySelector("nav")).not.toBeNull();
    act(() => setInRound(true));
    expect(container).toBeEmptyDOMElement();
    act(() => setInRound(false));
    expect(container.querySelector("nav")).not.toBeNull();
  });

  it("a pet ready to evolve waits", async () => {
    vi.useFakeTimers();
    wearForPreview({ neck: "pal-fox" });
    familyForPreview({ companions: { "pal-fox": { since: Date.now(), words: 40 } }, seen: { "pal-fox": { stage: 1, day: 1 } } });
    setInRound(true);
    render(<EvolutionCapsule />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1_300); });
    expect(document.querySelector("[data-evolution-capsule]")).toBeNull();
    act(() => setInRound(false));
    await act(async () => { await vi.advanceTimersByTimeAsync(1_300); });
    expect(document.querySelector("[data-evolution-capsule]")).not.toBeNull();
  });

  it("the offline card leaves the room to the review, which says it over its keys", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<OfflineBanner />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    act(() => setInRound(true));
    expect(screen.queryByRole("status")).toBeNull();
  });
});
