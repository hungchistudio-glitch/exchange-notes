import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn(async (...args: unknown[]) => { void args; return { data: null, error: null }; });
let userId: string | null = null;
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ rpc }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: userId ? { id: userId } : null } }) } }),
}));

import * as counts from "@/app/api/counts/route";
import * as crashes from "@/app/api/crashes/route";

const SITE = "https://exchange-notes-app.vercel.app";
function post(path: string, body: unknown, origin: string | null = SITE) {
  const headers = new Headers({ "Content-Type": "application/json", host: new URL(SITE).host });
  if (origin) headers.set("origin", origin);
  return new Request(`${SITE}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
}

describe("the counting and crash routes", () => {
  beforeEach(() => {
    rpc.mockClear();
    userId = null;
    vi.stubEnv("NEWS_OWNER_USER_ID", "owner");
  });

  it("adds one to a known step, from this site only", async () => {
    expect((await counts.POST(post("/api/counts", { event: "landing_view", language: "ja" }))).status).toBe(204);
    expect(rpc).toHaveBeenCalledWith("count_funnel_event", { p_event: "landing_view", p_language: "ja" });
    expect((await counts.POST(post("/api/counts", { event: "notes.created" }))).status).toBe(400);
    expect((await counts.POST(post("/api/counts", { event: "landing_view" }, "https://elsewhere.test"))).status).toBe(403);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("gives the same crash of another build the same fingerprint", async () => {
    const body = { kind: "error", message: "TypeError: x is not a function", page: "/", browser: "Safari · iOS" };
    await crashes.POST(post("/api/crashes", { ...body, stack: "at draw (/_next/a1.js:12:34)", version: "aa" }));
    await crashes.POST(post("/api/crashes", { ...body, stack: "at draw (/_next/b2.js:15:9)", version: "bb" }));
    const [first, second] = rpc.mock.calls.map((call) => (call[1] as { p_fingerprint: string }).p_fingerprint);
    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(second).toBe(first);
  });

  it("answers nobody but the owner", async () => {
    for (const id of [null, "reader"]) {
      userId = id;
      expect((await counts.GET(new Request(`${SITE}/api/counts`))).status).toBe(403);
      expect((await crashes.GET()).status).toBe(403);
      expect((await crashes.PATCH(post("/api/crashes", { id: "a".repeat(32) }))).status).toBe(403);
    }
  });
});
