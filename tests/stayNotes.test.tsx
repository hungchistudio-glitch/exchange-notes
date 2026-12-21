import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   What Yumi says to bring a reader back (components/stay; 2026-12-21):
   the reminder offered once as a word is kept, the easy start after days
   away, and the first seven days.
   ========================================================= */

const push = vi.hoisted(() => vi.fn());
const path = vi.hoisted(() => ({ now: "/home" }));
const openSearch = vi.hoisted(() => vi.fn());
const items = vi.hoisted(() => ({ list: [] as unknown[] }));
const webPush = vi.hoisted(() => ({ getWebPushStatus: vi.fn(), enableWebPush: vi.fn() }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => path.now }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => ({ items: items.list }) }));
vi.mock("@/contexts/LexiconSearchContext", () => ({ useLexiconSearchSheet: () => ({ openSearch }) }));
vi.mock("@/lib/push/client", () => webPush);
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc }) }));

import StayMount from "@/components/stay/StayMount";
import { setLaunching } from "@/lib/launchState";
import { resetSpeakingForTests } from "@/lib/home/speaking";
import { heardJourney, localDate, resetJourneyForTests } from "@/lib/journey/journey";
import { noteLastOpened, resetAwayForTests } from "@/lib/review/away";
import { announceWordSaved } from "@/lib/vocabulary/savedWords";

const saved = (word = "umbrella") => act(() => announceWordSaved({ id: "1", word } as never));
const note = (kind: string) => waitFor(() => {
  const found = document.querySelector<HTMLElement>(`[data-yumi-note="${kind}"]`);
  expect(found).not.toBeNull();
  return found!;
}, { timeout: 8_000 });
const noNote = async () => {
  await act(() => new Promise((resolve) => setTimeout(resolve, 1_700)));
  expect(document.querySelector("[data-yumi-note]")).toBeNull();
};

const fetchMock = vi.fn();
beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetSpeakingForTests(); resetJourneyForTests(); resetAwayForTests();
  setLaunching(false);
  path.now = "/home";
  items.list = [];
  push.mockReset(); openSearch.mockReset(); rpc.mockReset(); fetchMock.mockReset();
  rpc.mockResolvedValue({ data: { eligible: false }, error: null });
  webPush.getWebPushStatus.mockReset().mockResolvedValue({ code: "available", available: true, permission: "default", subscribed: false });
  webPush.enableWebPush.mockReset().mockResolvedValue({ ok: true, state: "subscribed", created: true });
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ok: true, enabled: false }) });
  vi.stubGlobal("fetch", fetchMock);
});

describe("the reminder, offered as a word is kept", () => {
  it("names the word, turns everything on with one press, and is never asked again", async () => {
    render(<StayMount />);
    saved();
    expect(await note("reminder-invite")).toHaveTextContent("Shall I bring “umbrella” back tomorrow?");
    fireEvent.click(screen.getByRole("button", { name: "Yes, remind me" }));
    expect(webPush.enableWebPush).toHaveBeenCalledTimes(1);
    await screen.findByText("It’s a promise. See you tomorrow.");
    const [url, options] = fetchMock.mock.calls.at(-1)!;
    expect(url).toBe("/api/push/yumi-preferences");
    expect(JSON.parse(options.body)).toMatchObject({ enabled: true, timeZone: expect.any(String) });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(document.querySelector("[data-yumi-note]")).toBeNull());
    saved("window");
    await noNote();
  });

  it("says where to allow it when the phone refuses, and does not turn the reminder on", async () => {
    webPush.enableWebPush.mockResolvedValue({ ok: false, code: "permission-denied", message: "" });
    render(<StayMount />);
    saved();
    await note("reminder-invite");
    fireEvent.click(screen.getByRole("button", { name: "Yes, remind me" }));
    await screen.findByText(/Your phone is blocking notifications/);
    expect(fetchMock.mock.calls.filter(([, options]) => options?.method === "PUT")).toHaveLength(0);
  });

  it("shows how to put the app on the Home Screen where an iPhone needs it", async () => {
    webPush.getWebPushStatus.mockResolvedValue({ code: "needs-home-screen", available: false, permission: "unavailable", subscribed: false });
    render(<StayMount />);
    saved();
    expect(await note("reminder-invite")).toHaveTextContent("once this app is on your Home Screen");
    expect(screen.queryByRole("button", { name: "Yes, remind me" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show me how" }));
    await screen.findByRole("dialog");
  });

  it("is not asked where there is no push, or where it is on already", async () => {
    webPush.getWebPushStatus.mockResolvedValue({ code: "unsupported", available: false, permission: "unavailable", subscribed: false });
    const first = render(<StayMount />);
    saved();
    await noNote();
    first.unmount();
    webPush.getWebPushStatus.mockResolvedValue({ code: "available", available: true, permission: "granted", subscribed: true });
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ok: true, enabled: true }) });
    render(<StayMount />);
    saved();
    await noNote();
  });
});

describe("after days away", () => {
  const due = (id: string) => ({ id, word: id, next_review_at: "2026-01-01T00:00:00Z" });

  it("starts with the three easiest", async () => {
    items.list = ["a", "b", "c", "d", "e"].map(due);
    noteLastOpened(new Date(Date.now() - 9 * 86_400_000).toISOString());
    render(<StayMount />);
    expect(await note("welcome")).toHaveTextContent("Start with the 3 easiest cards.");
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(push).toHaveBeenCalledWith("/review?scope=easy");
  });
});

describe("the first seven days", () => {
  const stands = (over: object) => heardJourney({ eligible: true, done: 1, today: "review", finished: false, opened: false, justDone: false, ...over }, localDate());

  it("says today's thing once a day, and goes there", async () => {
    stands({});
    rpc.mockResolvedValue({ data: { eligible: true, done: 1, today: "review", finished: false, opened: false, justDone: false }, error: null });
    const first = render(<StayMount />);
    expect(await note("journey-today")).toHaveTextContent("Day 2 · Review one card");
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(push).toHaveBeenCalledWith("/review");
    first.unmount();
    resetSpeakingForTests();
    render(<StayMount />);
    await act(() => new Promise((resolve) => setTimeout(resolve, 3_200)));
    expect(document.querySelector("[data-yumi-note]")).toBeNull();
  }, 15_000);

  it("waits until the review is over to say the day is done", async () => {
    path.now = "/review";
    const page = render(<StayMount />);
    act(() => stands({ done: 2, today: null, justDone: true }));
    await noNote();
    path.now = "/vocabulary";
    page.rerender(<StayMount />);
    expect(await note("journey-done")).toHaveTextContent("Day 2 is done");
  }, 15_000);

  it("offers the gift at the end, and keeps it when it cannot be opened", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
    path.now = "/notes";
    render(<StayMount />);
    act(() => stands({ done: 7, today: null, finished: true, justDone: true }));
    expect(await note("journey-gift")).toHaveTextContent("All seven days are done!");
    fireEvent.click(screen.getByRole("button", { name: "Open the gift" }));
    expect(await note("journey-gift-failed")).toHaveTextContent("It’s still here");
    // Asked again, it opens, and stays open although the journey is now over.
    rpc.mockResolvedValue({ data: { item: "journey-seven-lights" }, error: null });
    fireEvent.click(screen.getByRole("button", { name: "Open the gift" }));
    expect(await screen.findByRole("dialog", {}, { timeout: 5_000 })).toHaveTextContent("Seven-day lights");
    expect(rpc).toHaveBeenCalledWith("open_yumi_journey_gift");
  }, 20_000);
});
