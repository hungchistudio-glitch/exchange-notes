import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   Reminders to someone who stays away slow down, and stop
   (Chi, 2026-12-28)

   Someone gone for weeks still had one every evening.
   ========================================================= */

type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = {};
const sent = vi.fn(async (...args: unknown[]) => { void args; return { total: 1, delivered: 1 }; });

/** Answers any chain of filters with the rows put in `tables`. */
function from(table: string) {
  const answer = { data: tables[table] ?? [], error: null };
  const chain: Record<string, unknown> = {
    maybeSingle: async () => ({ data: (tables[table] ?? [])[0] ?? null, error: null }),
    then: (done: (value: typeof answer) => unknown) => Promise.resolve(answer).then(done),
  };
  for (const step of ["select", "eq", "in", "order", "limit", "update", "delete", "upsert"]) chain[step] = () => chain;
  return chain;
}

vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from }) }));
vi.mock("@/lib/push/sendToUser", () => ({ sendWebPushToUser: (...args: unknown[]) => sent(...args) }));
vi.mock("@/lib/push/readerLanguages", () => ({
  readerLanguages: async () => [{ userId: "reader", interfaceLanguage: "english", learningLanguage: "es" }],
}));
vi.mock("@/lib/push/dueWord", () => ({ dueWordFor: async () => null, reminderUrl: () => "/home" }));

import { GET } from "@/app/api/cron/yumi-reminders/route";
import { daysAway, latestOf, reminderRhythm } from "@/lib/push/reminderRhythm";
import { yumiLastReminderCopy } from "@/lib/push/yumiReminderCopy";

const DAY = 86_400_000;
/** Nine in the evening in New York. */
const NOW = Date.parse("2026-12-29T02:00:00Z");

async function run() {
  const answer = await GET(new NextRequest("https://exchange-notes-app.vercel.app/api/cron/yumi-reminders", {
    headers: { authorization: "Bearer secret" },
  }));
  return (await answer.json()) as Record<string, number>;
}

describe("how often someone away is reminded", () => {
  it("is every evening for a week, then four times a week apart, then never", () => {
    const evenings = Array.from({ length: 90 }, (_, away) => reminderRhythm(away));
    expect(evenings.slice(0, 8)).toEqual(Array(8).fill("send"));
    expect(evenings.flatMap((rhythm, away) => (away > 7 && rhythm === "send" ? [away] : []))).toEqual([14, 21, 28]);
    expect(evenings.indexOf("last")).toBe(35);
    expect(evenings.slice(36).every((rhythm) => rhythm === "stopped")).toBe(true);
  });

  it("counts by the calendar, and never less than none", () => {
    expect(daysAway("2026-12-21", "2026-12-28")).toBe(7);
    expect(daysAway("2026-10-31", "2026-11-02")).toBe(2);
    // Travelled west: it is still yesterday there.
    expect(daysAway("2026-12-29", "2026-12-28")).toBe(0);
    expect(daysAway(null, "2026-12-28")).toBe(0);
  });

  it("takes the latest moment there is", () => {
    expect(latestOf("2026-12-01T00:00:00Z", null, "2026-12-03T00:00:00Z", "not a date")).toBe("2026-12-03T00:00:00Z");
    expect(latestOf(null, undefined)).toBeNull();
  });
});

describe("the evening run", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    vi.stubEnv("CRON_SECRET", "secret");
    sent.mockClear();
    for (const table of Object.keys(tables)) delete tables[table];
    tables.notification_preferences = [{
      user_id: "reader", notification_level: "all", sound_enabled: true, quiet_hours_enabled: false,
      quiet_hours_start: null, quiet_hours_end: null, time_zone: "America/New_York", updated_at: new Date(NOW - 200 * DAY).toISOString(),
    }];
    tables.yumi_reminder_deliveries = [{ user_id: "reader" }];
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  const lastOpened = (days: number) => { tables.yumi_pet_state = [{ last_fed_at: null, last_opened_at: new Date(NOW - days * DAY).toISOString() }]; };

  it("reminds someone who was here three days ago", async () => {
    lastOpened(3);
    expect(await run()).toMatchObject({ delivered: 1, stoppedLongAway: 0 });
  });

  it("leaves someone alone who has been gone for months", async () => {
    lastOpened(85);
    expect(await run()).toMatchObject({ delivered: 0, stoppedLongAway: 1 });
    expect(sent).not.toHaveBeenCalled();
  });

  it("waits for the week's day in between", async () => {
    lastOpened(10);
    expect(await run()).toMatchObject({ delivered: 0, skippedBetweenWeeks: 1 });
  });

  it("says the last one is the last", async () => {
    lastOpened(35);
    expect(await run()).toMatchObject({ delivered: 1, lastOne: 1 });
    const copy = await yumiLastReminderCopy("english", "es");
    expect(sent.mock.calls[0][2]).toMatchObject({ title: copy.title, body: copy.body });
    expect(copy.body).toContain("last reminder");
    expect(copy.body).toContain("último recordatorio");
  });

  it("knows someone is here by what they do, whatever the stamp says", async () => {
    lastOpened(60);
    tables.yumi_energy_ledger = [{ created_at: new Date(NOW - 2 * DAY).toISOString() }];
    expect(await run()).toMatchObject({ delivered: 1, stoppedLongAway: 0 });
  });

  it("goes by when the reminders were turned on for someone never seen", async () => {
    expect(await run()).toMatchObject({ delivered: 0, stoppedLongAway: 1 });
  });
});
