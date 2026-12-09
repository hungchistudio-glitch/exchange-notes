import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * The night's news run has five minutes (2026-12-09). Sixty seconds cut each
 * batch's answer at twenty, and batches in seven languages ran past it: the
 * night of 2026-12-08 ended on eight cards of twelve. The routes, the batch
 * deadlines and the database's knock must agree on the time.
 */
const seconds = (source: string, name: string) => {
  const match = source.match(new RegExp(`const ${name} = ([\\d_]+);`));
  if (!match) throw new Error(`${name} not found`);
  return Number(match[1].replace(/_/g, "")) / 1000;
};

describe("the daily news run's time", () => {
  const routes = ["app/api/cron/daily-news/route.ts", "app/api/daily-news/route.ts"];

  it("both routes that build cards allow five minutes", () => {
    for (const route of routes) {
      expect(readFileSync(route, "utf8")).toMatch(/export const maxDuration = 300;/);
    }
  });

  it("finishes the batches inside the route's five minutes, with room to write the pool", () => {
    const source = readFileSync("lib/dailyNews.ts", "utf8");
    const finishBy = seconds(source, "RUN_FINISH_BY_MS");
    expect(seconds(source, "BATCH_DEADLINE_MS")).toBeLessThan(finishBy);
    expect(finishBy).toBeLessThanOrEqual(300 - 30);
    expect(source).toMatch(/maxAttemptMs: 55_000/);
  });

  it("the database's knock waits longer than the run", () => {
    const latest = readdirSync("supabase/migrations")
      .filter((name) => name.endsWith(".sql"))
      .sort()
      .filter((name) => readFileSync(`supabase/migrations/${name}`, "utf8").includes("function private.dispatch_daily_news()"))
      .pop();
    const sql = readFileSync(`supabase/migrations/${latest}`, "utf8");
    const timeout = Number(sql.match(/timeout_milliseconds := (\d+)/)?.[1]);
    expect(timeout).toBeGreaterThan(300_000);
  });
});
