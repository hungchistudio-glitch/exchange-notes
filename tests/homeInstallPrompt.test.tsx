import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   When the app offers to be put on the Home Screen

   Chi, 2026-12-29: 安裝視窗等第一隻寵物孵出後才出現. On an iPhone in Safari
   the sheet came a second after a newcomer's first look at Home, over the
   tour, on top of the word cards it had just asked for.

   Two older reports still hold. It must not open behind the opening, which
   owns the screen for 2.8 seconds: its delay counts from when the reader
   has the screen. And it is the one offer made unasked, so it has to come
   on whichever home the reader chose.
   ========================================================= */

const install = vi.hoisted(() => ({ platform: "ios", isStandalone: false, canPromptInstall: false }));
const path = vi.hoisted(() => ({ now: "/home" }));
const webPush = vi.hoisted(() => ({ getWebPushStatus: vi.fn(), enableWebPush: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => path.now }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => ({ items: [] }) }));
vi.mock("@/contexts/LexiconSearchContext", () => ({ useLexiconSearchSheet: () => ({ openSearch: vi.fn() }) }));
vi.mock("@/hooks/pwa/usePwaInstall", () => ({ default: () => install }));
vi.mock("@/lib/push/client", () => webPush);
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc: async () => ({ data: { eligible: false }, error: null }) }) }));
vi.mock("@/components/pwa/PwaInstallOverlay", () => ({
  default: ({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) =>
    open ? <div data-testid="install-card" aria-modal="true"><button onClick={onClose}>Close the sheet</button>{children}</div> : null,
}));
vi.mock("@/components/pwa/InstallPromptCard", () => ({ default: () => <p>Install Exchange Notes</p> }));

const StayMount = (await import("@/components/stay/StayMount")).default;
const { setLaunching } = await import("@/lib/launchState");
const { resetSpeakingForTests } = await import("@/lib/home/speaking");
const { COACH_FINISHED, setCoachStep } = await import("@/lib/home/tutorialCoach");
const { familyForPreview } = await import("@/lib/shop/family");
const { announceWordSaved } = await import("@/lib/vocabulary/savedWords");

const hatched = (...ids: string[]) => familyForPreview({ companions: Object.fromEntries(ids.map((id) => [id, { since: Date.now(), words: 0 }])) });
const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const card = () => screen.queryByTestId("install-card");

/* The sheet's and the note's code is fetched when they have something to say:
   once, before the clock is held. */
beforeAll(async () => {
  webPush.getWebPushStatus.mockResolvedValue({ code: "available", available: true, permission: "default", subscribed: false });
  setLaunching(false);
  setCoachStep(COACH_FINISHED);
  const both = render(<StayMount />);
  act(() => announceWordSaved({ id: "0", word: "umbrella" } as never));
  await waitFor(() => expect(document.querySelector("[data-yumi-note]")).not.toBeNull(), { timeout: 8_000 });
  both.unmount();
  resetSpeakingForTests();
  hatched("hatch-forest-fawn");
  render(<StayMount />);
  await waitFor(() => expect(card()).not.toBeNull(), { timeout: 8_000 });
  cleanup();
}, 20_000);

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  Object.assign(install, { platform: "ios", isStandalone: false, canPromptInstall: false });
  path.now = "/home";
  resetSpeakingForTests();
  setLaunching(false);
  setCoachStep(COACH_FINISHED);
  hatched("hatch-forest-fawn");
  webPush.getWebPushStatus.mockReset().mockResolvedValue({ code: "needs-home-screen", available: false, permission: "unavailable", subscribed: false });
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("the offer to install", () => {
  it("waits for the first pet, and comes a moment after it", async () => {
    familyForPreview({ companions: {} });
    render(<StayMount />);
    await pass(8_000);
    expect(card()).toBeNull();

    act(() => hatched("hatch-forest-fawn"));
    await pass(1_000);
    expect(card()).toBeNull();
    await pass(400);
    expect(card()).not.toBeNull();
  });

  it("waits for the tour to be over", async () => {
    setCoachStep(3);
    render(<StayMount />);
    await pass(8_000);
    expect(card()).toBeNull();
    act(() => setCoachStep(COACH_FINISHED));
    await pass(1_000);
    expect(card()).not.toBeNull();
  });

  it("stays away for the whole opening, and arrives a moment after it", async () => {
    setLaunching(true);
    render(<StayMount />);
    await pass(4_000);
    expect(card()).toBeNull();
    act(() => setLaunching(false));
    await pass(600);
    expect(card()).not.toBeNull();
  });

  it("never comes over a word being typed, or an answer being read", async () => {
    const field = document.body.appendChild(document.createElement("input"));
    field.focus();
    render(<StayMount />);
    await pass(4_000);
    expect(card()).toBeNull();
    const answer = document.body.appendChild(document.createElement("div"));
    answer.setAttribute("data-home-search-results", "");
    field.remove();
    await pass(4_000);
    expect(card()).toBeNull();
    answer.remove();
    await pass(600);
    expect(card()).not.toBeNull();
  });

  it("is made on Home only, and not again for a week once it is closed", async () => {
    path.now = "/vocabulary";
    const elsewhere = render(<StayMount />);
    await pass(4_000);
    expect(card()).toBeNull();
    elsewhere.unmount();

    path.now = "/home";
    const home = render(<StayMount />);
    await pass(1_400);
    act(() => screen.getByRole("button", { name: "Close the sheet" }).click());
    expect(card()).toBeNull();
    await pass(4_000);
    expect(card()).toBeNull();
    home.unmount();

    resetSpeakingForTests();
    vi.setSystemTime(Date.now() + 8 * 86_400_000);
    render(<StayMount />);
    await pass(1_400);
    expect(card()).not.toBeNull();
  });

  it("goes with the page it is about when the reader goes back", async () => {
    const home = render(<StayMount />);
    await pass(1_400);
    expect(card()).not.toBeNull();
    path.now = "/vocabulary";
    home.rerender(<StayMount />);
    expect(card()).toBeNull();
  });

  it("is not made where it is installed already, or where the browser has nothing to offer", async () => {
    install.isStandalone = true;
    const first = render(<StayMount />);
    await pass(4_000);
    expect(card()).toBeNull();
    first.unmount();
    Object.assign(install, { platform: "desktop", isStandalone: false });
    render(<StayMount />);
    await pass(4_000);
    expect(card()).toBeNull();
  });
});

describe("one thing asked for in a visit", () => {
  const reminder = () => document.querySelector('[data-yumi-note="reminder-invite"]');
  const keepAWord = () => act(() => announceWordSaved({ id: "1", word: "umbrella" } as never));

  it("on an iPhone the sheet comes first, and the reminder that needs it not in the same visit", async () => {
    render(<StayMount />);
    keepAWord();
    await pass(1_400);
    expect(card()).not.toBeNull();
    act(() => screen.getByRole("button", { name: "Close the sheet" }).click());
    await pass(6_000);
    expect(reminder()).toBeNull();
    // Not counted as asked: the next visit may.
    expect(window.localStorage.getItem("exchange-notes:reminders-asked")).toBeNull();
  });

  it("where reminders can be turned on, that is asked first and the sheet waits for the next visit", async () => {
    Object.assign(install, { platform: "android", canPromptInstall: true });
    webPush.getWebPushStatus.mockResolvedValue({ code: "available", available: true, permission: "default", subscribed: false });
    familyForPreview({ companions: {} });
    const visit = render(<StayMount />);
    keepAWord();
    await pass(200);
    act(() => hatched("hatch-forest-fawn"));
    await pass(1_600);
    expect(reminder()).not.toBeNull();
    act(() => screen.getByRole("button", { name: "Close" }).click());
    await pass(8_000);
    expect(reminder()).toBeNull();
    expect(card()).toBeNull();
    visit.unmount();

    resetSpeakingForTests();
    render(<StayMount />);
    await pass(1_400);
    expect(card()).not.toBeNull();
  });
});
