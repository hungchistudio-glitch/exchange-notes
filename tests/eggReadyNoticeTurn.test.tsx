import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { doneSpeaking, resetSpeakingForTests, startSpeaking } from "@/lib/home/speaking";
import { familyForPreview } from "@/lib/shop/family";

/* The egg's note on pages away from home (the 2026-12-17 audit, Chi chose
   all of it): never during the tour, after a note already up, and told only
   once it has been seen or answered. */

const page = vi.hoisted(() => ({ path: "/vocabulary", push: vi.fn(), coach: 99 }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path, useRouter: () => ({ push: page.push }) }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/lib/home/tutorialCoach", async original => ({ ...(await original<typeof import("@/lib/home/tutorialCoach")>()), COACH_FINISHED: 99, getCoachStep: () => page.coach }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

const note = () => document.querySelector("[data-family-note=egg]");

async function notice() {
  vi.useFakeTimers();
  const { default: EggReadyNotice } = await import("@/components/family/EggReadyNotice");
  return render(<EggReadyNotice />);
}
const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetSpeakingForTests();
  Object.assign(page, { path: "/vocabulary", coach: 99 });
  page.push.mockReset();
  familyForPreview({ companions: {}, egg: { id: "egg-1", words: 27, needed: 27 } });
});
afterEach(() => { vi.useRealTimers(); });

describe("the egg's note", () => {
  it("waits for the tour to be over", async () => {
    page.coach = 1;
    await notice();
    await pass(5_000);
    expect(note()).toBeNull();
    page.coach = 99;
    await pass(1_200);
    expect(note()).not.toBeNull();
  });

  it("comes after a note already being said", async () => {
    startSpeaking("family-note");
    await notice();
    await pass(4_000);
    expect(note()).toBeNull();
    act(() => doneSpeaking("family-note"));
    await pass(1_200);
    expect(note()).not.toBeNull();
  });

  it("is told again on a later page when it went before it could be seen", async () => {
    const first = await notice();
    await pass(1_500);
    expect(note()).not.toBeNull();
    first.unmount();
    await notice();
    await pass(1_500);
    expect(note()).not.toBeNull();
  });

  it("is told once answered, and leads home", async () => {
    const first = await notice();
    await pass(1_500);
    fireEvent.click(screen.getByRole("button", { name: /home/i }));
    expect(page.push).toHaveBeenCalledExactlyOnceWith("/home");
    first.unmount();
    await notice();
    await pass(5_000);
    expect(note()).toBeNull();
  });
});
