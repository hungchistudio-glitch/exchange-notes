import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* The owner's page: what broke, and where newcomers stop (Chi, 2026-12-21). */

vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));

import CrashList from "@/components/reports/CrashList";
import FunnelView from "@/components/reports/FunnelView";
import { FUNNEL_EVENTS } from "@/lib/analytics/funnel";
import copy from "@/lib/i18n/en";

const crash = { id: "c1", message: "x is not a function", stack: "at y", page: "/home", browser: "Safari 18", version: "abcdef1234", count: 3, firstSeen: "2026-12-20T00:00:00Z", lastSeen: "2026-12-21T00:00:00Z" };
const fetchMock = vi.fn();
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });

describe("what broke", () => {
  it("shows each crash once, and puts it back when it could not be marked done", async () => {
    fetchMock.mockImplementation(async (_url: string, options?: RequestInit) => (options?.method === "PATCH" ? { ok: false } : { ok: true, json: async () => ({ crashes: [crash] }) }));
    render(<CrashList />);
    await screen.findByText("x is not a function");
    fireEvent.click(screen.getByRole("button", { name: copy.reports.resolve }));
    expect(screen.queryByText("x is not a function")).toBeNull();
    await screen.findByText("x is not a function");
  });

  it("says when there is nothing", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ crashes: [] }) });
    render(<CrashList />);
    await screen.findByText(copy.reports.crashesEmpty);
  });
});

describe("the numbers", () => {
  const numbers = {
    days: 30,
    steps: Object.fromEntries(FUNNEL_EVENTS.map((event, at) => [event, 100 - at])),
    accounts: { created: 9, onboarded: 8, keptWord: 6, cameBack: 4, stayedWeek: 2, oldEnoughForWeek: 5 },
    languages: [{ language: "ja", count: 7 }],
    sources: [{ source: "instagram", visits: 31, signIns: 4 }, { source: "direct", visits: 12, signIns: 1 }],
  };

  it("shows every step, and asks again for another stretch of days", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => numbers });
    render(<FunnelView />);
    for (const event of FUNNEL_EVENTS) await screen.findByText(copy.reports.steps[event]);
    expect(screen.getByText("Japanese")).toBeInTheDocument();
    expect(screen.getByText("Instagram")).toBeInTheDocument();
    expect(screen.getByText("31 · 4 pressed sign-in")).toBeInTheDocument();
    expect(screen.getByText(copy.reports.sources.direct)).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/counts?days=30");
    fireEvent.click(screen.getByRole("radio", { name: copy.reports.numbersDays.replace("{count}", "7") }));
    await waitFor(() => expect(fetchMock.mock.calls.at(-1)![0]).toBe("/api/counts?days=7"));
  });

  it("says when they cannot be read", async () => {
    fetchMock.mockResolvedValue({ ok: false });
    render(<FunnelView />);
    await screen.findByText(copy.reports.failed);
  });
});
