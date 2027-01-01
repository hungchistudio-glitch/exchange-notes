import { cleanup, render, screen } from "@testing-library/react";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { heldTables } from "./helpers/heldTables";

/* =========================================================
   The owner is told when something is wrong, and only then (Chi,
   2026-12-29: 有事才推播通知我, 一天最多一則)
   ========================================================= */

type Row = Record<string, unknown>;
type Payload = { title: string; body: string; url: string; silent: boolean };

const OWNER = "0a0a0a0a-0000-4000-8000-000000000001";
const mocks = vi.hoisted(() => ({
  db: null as unknown,
  send: vi.fn(),
  language: "english",
}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => mocks.db }));
vi.mock("@/lib/push/sendToUser", () => ({ sendWebPushToUser: mocks.send }));
vi.mock("@/lib/push/readerLanguages", () => ({
  readerLanguages: async (_: unknown, ids: string[]) => ids.map((userId) => ({ userId, interfaceLanguage: mocks.language, learningLanguage: "it" })),
}));
vi.mock("@/components/reports/CrashList", () => ({ default: () => <p>the crashes</p> }));
vi.mock("@/components/reports/BackupPanel", () => ({ default: () => <p>the copies</p> }));

import { GET } from "@/app/api/cron/yumi-reminders/route";
import ReportsReview from "@/components/reports/ReportsReview";
import en from "@/lib/i18n/en";
import { howThingsStand, noteRun, watchForOwner } from "@/lib/owner/watch";

let tables: Record<string, Row[]>;
const at = (time: string) => Date.parse(`2026-12-${time}:00Z`);
/** The run at this time, whatever came before it. */
const alone = (time: string, ran = true) => watchForOwner(mocks.db as never, at(time), ran);
/** The hourly run at this time, the one an hour earlier having gone well too. */
async function run(time: string) {
  await noteRun(mocks.db as never, "reminders", at(time) - 3_600_000, false);
  return alone(time);
}
const notices = () => mocks.send.mock.calls.map((call) => call[2] as Payload);
const names = () => tables.owner_watch.map((row) => row.name);

/** A whole night of news, made from 20:01 UTC on that day. */
const news = (day: number, count = 12) =>
  Array.from({ length: count }, (_, i) => ({ id: `${day}-${i}`, created_at: `2026-12-${day}T20:${String(i + 1).padStart(2, "0")}:00.000Z` }));
const crash = (fingerprint: string) => ({ fingerprint, resolved_at: null, last_seen: "2026-12-29T01:00:00Z" });
const report = (id: string) => ({ id, resolved_at: null, created_at: "2026-12-29T01:00:00Z", quoted: "bella", note: "the reading is wrong" });

beforeEach(() => {
  vi.stubEnv("NEWS_OWNER_USER_ID", OWNER);
  mocks.language = "english";
  mocks.send.mockReset().mockResolvedValue({ total: 1, delivered: 1 });
  tables = {
    // Taipei: UTC+8, no summer time.
    notification_preferences: [{
      user_id: OWNER, notification_level: "all", sound_enabled: true, time_zone: "Asia/Taipei",
      quiet_hours_enabled: false, quiet_hours_start: null, quiet_hours_end: null,
    }],
    daily_news_items: [25, 26, 27, 28, 29, 30].flatMap((day) => news(day)),
    client_crashes: [],
    content_reports: [],
    // There are no copies yet, and that has been said this month.
    owner_watch: [{ name: "uncopied:2026-12", at: "2026-12-26T02:00:00Z" }],
    web_push_subscriptions: [{ id: "phone", user_id: OWNER, enabled: true }, { id: "old", user_id: OWNER, enabled: false }],
  };
  mocks.db = heldTables(tables, { owner_watch: "name" });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("when the owner is told", () => {
  it("is never, while nothing is wrong", async () => {
    for (let hour = 0; hour < 24; hour += 1) {
      expect(await run(`29T${String(hour).padStart(2, "0")}:00`)).not.toBe("told");
    }
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("is once for each thing, once a day, with everything in one notice", async () => {
    tables.client_crashes.push(crash("a"), crash("b"));
    tables.content_reports.push(report("r1"));
    expect(await run("29T02:00")).toBe("told");
    expect(notices()).toEqual([expect.objectContaining({
      title: en.reports.watch.title,
      body: "1 report from a reader · 2 crashes on readers’ screens",
      url: "/reports",
      silent: false,
    })]);

    // Later that day another crash, and it waits.
    tables.client_crashes.push(crash("c"));
    expect(await run("29T03:00")).toBe("told-today");
    expect(await run("30T02:00")).toBe("told");
    expect(notices()[1]).toMatchObject({ body: "1 crash on readers’ screens", url: "/reports?tab=crashes" });
    // All of it still open, none of it new.
    expect(await run("31T02:00")).toBe("quiet");
    expect(mocks.send).toHaveBeenCalledTimes(2);
  });

  it("says nothing a reader wrote", async () => {
    tables.content_reports.push(report("r1"));
    await run("29T02:00");
    expect(JSON.stringify(mocks.send.mock.calls[0].slice(2))).not.toMatch(/bella|reading/);
  });

  it("is by day, and never in the hours asked to be quiet", async () => {
    tables.client_crashes.push(crash("a"));
    expect(await run("28T23:00")).toBe("not-now"); // seven in the morning
    expect(await run("28T14:00")).toBe("not-now"); // ten at night
    Object.assign(tables.notification_preferences[0], { quiet_hours_enabled: true, quiet_hours_start: "21:00", quiet_hours_end: "10:30" });
    expect(await run("29T00:00")).toBe("not-now"); // eight
    expect(await run("29T03:00")).toBe("told"); // eleven
  });

  it("is once when two runs meet", async () => {
    tables.client_crashes.push(crash("a"));
    expect((await Promise.all([run("29T02:00"), run("29T02:00")])).sort()).toEqual(["told", "told-today"]);
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });

  it("is tried again within the hour when no device could be reached", async () => {
    tables.client_crashes.push(crash("a"));
    mocks.send.mockResolvedValueOnce({ total: 0, delivered: 0 });
    expect(await run("29T02:00")).toBe("unreachable");
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.send.mockRejectedValueOnce(new Error("no keys"));
    expect(await run("29T03:00")).toBe("unreachable");
    expect(await run("29T04:00")).toBe("told");
  });

  it("is not at all for an owner who asked for none, and nobody's when there is no owner", async () => {
    tables.client_crashes.push(crash("a"));
    tables.notification_preferences[0].notification_level = "badge_only";
    expect(await run("29T02:00")).toBe("unreachable");
    vi.stubEnv("NEWS_OWNER_USER_ID", "");
    mocks.db = null;
    expect(await alone("29T02:00")).toBe("no-owner");
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("is in the owner's language, and quiet when their sounds are off", async () => {
    mocks.language = "traditional-chinese";
    tables.notification_preferences[0].sound_enabled = false;
    tables.content_reports.push(report("r1"), report("r2"));
    await run("29T02:00");
    expect(notices()[0]).toMatchObject({ title: "有事需要你看一下", body: "2 則讀者回報", silent: true });
  });
});

describe("what is wrong", () => {
  it("is a crash that comes back after it was marked done", async () => {
    tables.client_crashes.push(crash("a"));
    expect(await run("28T02:00")).toBe("told");
    tables.client_crashes[0].resolved_at = "2026-12-28T05:00:00Z";
    expect(await run("29T02:00")).toBe("quiet");
    tables.client_crashes[0].resolved_at = null;
    expect(await run("30T02:00")).toBe("told");
  });

  it("is a night that ended with too little news, once it has ended", async () => {
    tables.daily_news_items = [...news(27), ...news(28, 5), ...news(29, 3)];
    // The 28th's night is still at work at 22:00 UTC, six in the morning there; so is the 29th's.
    expect(await run("29T00:00")).toBe("told");
    expect(notices()[0].body).toBe("News stories last night: only 5");
    expect(await run("29T13:59")).toBe("told-today");
    expect(await run("30T00:00")).toBe("told");
    expect(notices()[1].body).toBe("News stories last night: only 3");
  });

  it("is that there has never been a copy, once a month, until there is one", async () => {
    tables.owner_watch = [];
    expect(await run("27T01:00")).toBe("told");
    expect(notices()[0]).toMatchObject({ body: "No copy has ever been made: make your restore key under Backups", url: "/reports?tab=backup" });
    expect((await howThingsStand(mocks.db as never, OWNER, at("27T05:00"))).matters).toEqual({ uncopied: 1 });
    expect(await run("28T01:00")).toBe("quiet");
    tables.daily_news_items.push(...Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, created_at: `2027-01-01T20:${String(i + 10)}:00.000Z` })));
    const january = Date.parse("2027-01-02T09:00:00Z");
    await noteRun(mocks.db as never, "reminders", january - 3_600_000, false);
    expect(await watchForOwner(mocks.db as never, january, true)).toBe("told");
    await noteRun(mocks.db as never, "backup", january, false);
    expect((await howThingsStand(mocks.db as never, OWNER, january)).matters).toEqual({});
  });

  it("is a night without a copy, every night until there is one", async () => {
    await noteRun(mocks.db as never, "backup", at("27T18:12"), false);
    expect(await run("28T01:00")).toBe("quiet");
    expect(await run("29T01:00")).toBe("told");
    expect(notices()[0]).toMatchObject({ body: "No copy was made last night", url: "/reports?tab=backup" });
    expect(await run("30T01:00")).toBe("told");
    await noteRun(mocks.db as never, "backup", at("30T18:12"), false);
    expect(await run("31T01:00")).toBe("quiet");
  });

  it("is not a night whose copy was made by hand that morning", async () => {
    await noteRun(mocks.db as never, "backup", at("28T09:00"), false);
    // The night's own run finds it made and stops.
    expect(await run("29T01:00")).toBe("quiet");
    expect(await run("30T01:00")).toBe("told");
  });

  it("is a copy with half the rows gone, until the next is whole", async () => {
    await noteRun(mocks.db as never, "backup", at("28T18:12"), true);
    expect(await run("29T01:00")).toBe("told");
    expect(notices()[0].body).toBe(en.reports.watch.fell);
    expect((await howThingsStand(mocks.db as never, OWNER, at("29T05:00"))).matters).toEqual({ fell: 1 });
    await noteRun(mocks.db as never, "backup", at("29T18:12"), false);
    expect(await run("30T01:00")).toBe("quiet");
    expect((await howThingsStand(mocks.db as never, OWNER, at("30T05:00"))).matters).toEqual({});
  });

  it("is an hourly run that has become a daily one", async () => {
    await noteRun(mocks.db as never, "backup", at("28T18:12"), false);
    await run("28T00:00");
    // Only Vercel's own: a day later, and it says so while it is there to.
    expect(await alone("29T00:20")).toBe("told");
    expect(notices()[0].body).toBe(en.reports.watch.reminders);
    expect((await howThingsStand(mocks.db as never, OWNER, at("29T01:00"))).matters).toEqual({ reminders: 1 });
    // Every hour again.
    await alone("29T01:20");
    expect((await howThingsStand(mocks.db as never, OWNER, at("29T05:00"))).matters).toEqual({});
  });

  it("is reminders that have not gone out all day", async () => {
    await run("28T04:00");
    for (let hour = 5; hour < 24; hour += 1) await alone(`28T${String(hour).padStart(2, "0")}:00`, false);
    expect(mocks.send).not.toHaveBeenCalled();
    expect(await alone("29T01:00", false)).toBe("told");
  });

  it("is forgotten after a while, and the jobs' own marks are not", async () => {
    tables.owner_watch.push({ name: "news:2026-11-10", at: "2026-11-11T01:00:00Z" }, { name: "day:2026-11-11", at: "2026-11-11T01:00:00Z" });
    tables.owner_watch.push({ name: "done:backup", at: "2026-12-28T18:12:00Z" }, { name: "report:closed", at: "2026-12-27T01:00:00Z" });
    await run("29T02:00");
    expect(names().sort()).toEqual(["done:backup", "done:reminders", "uncopied:2026-12"]);
  });
});

describe("the hourly run", () => {
  const knock = () => GET(new NextRequest("https://app.test/api/cron/yumi-reminders", { headers: { authorization: "Bearer knock-knock" } }));
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "knock-knock");
    vi.useFakeTimers({ toFake: ["Date"], now: at("29T02:00") });
  });
  afterEach(() => vi.useRealTimers());

  it("ends with a look round, and says what came of it", async () => {
    tables.client_crashes.push(crash("a"));
    const answer = await knock();
    expect(answer.status).toBe(200);
    expect(await answer.json()).toMatchObject({ ok: true, owner: "told" });
    expect(tables.owner_watch).toContainEqual({ name: "done:reminders", at: new Date(at("29T02:00")).toISOString() });
  });

  it("goes on whichever half fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const whole = heldTables(tables, { owner_watch: "name" });
    const without = (table: string) => ({
      from: (name: string) => {
        if (name === table) throw new Error("away");
        return whole.from(name);
      },
    });
    tables.client_crashes.push(crash("a"));
    mocks.db = without("client_crashes");
    expect(await (await knock()).json()).toMatchObject({ ok: true, owner: "failed" });

    // The reminders read the same table of wishes; it is their own list that is away.
    let asked = 0;
    mocks.db = { from: (name: string) => {
      if (name === "notification_preferences" && (asked += 1) === 1) throw new Error("away");
      return whole.from(name);
    } };
    const answer = await knock();
    expect(answer.status).toBe(500);
    expect(await answer.json()).toMatchObject({ ok: false, owner: "told" });
  });
});

describe("the owner's page", () => {
  beforeEach(() => vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ reports: [] }))));
  afterEach(() => vi.unstubAllGlobals());

  it("says the same thing at the top, whether it was told or not, and opens where the notice leads", async () => {
    await noteRun(mocks.db as never, "backup", at("26T18:12"), false);
    tables.client_crashes.push(crash("a"));
    await run("29T01:00");
    render(<ReportsReview start={new URL(notices()[0].url, "https://app.test").searchParams.get("tab")} watch={await howThingsStand(mocks.db as never, OWNER, at("29T05:00"))} />);
    expect(screen.getByText(en.reports.watch.backup)).toBeInTheDocument();
    expect(screen.getByText("1 crash on readers’ screens")).toBeInTheDocument();
    expect(screen.getByText("When something is wrong you are told on 1 device, once a day at most.")).toBeInTheDocument();
    expect(screen.getByText("the copies")).toBeInTheDocument();
  });

  it("says that all is well, and when no device can be told, where to change that", async () => {
    tables.web_push_subscriptions = [];
    await noteRun(mocks.db as never, "backup", at("28T18:12"), false);
    render(<ReportsReview start="nowhere" watch={await howThingsStand(mocks.db as never, OWNER, at("29T05:00"))} />);
    expect(screen.getByText(en.reports.watch.fine)).toBeInTheDocument();
    expect(screen.getByText(/Turn notifications on in Settings/)).toBeInTheDocument();
    expect(await screen.findByText(en.reports.reviewEmpty)).toBeInTheDocument();
  });
});
