import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let country: string | null = null;
vi.mock("next/headers", () => ({
  headers: async () => new Headers(country ? { "x-vercel-ip-country": country } : {}),
}));
const rpc = vi.fn(async () => ({ data: true, error: null }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ rpc }) }));

import { consumeDailyQuota } from "@/lib/ai/dailyQuota";
import { generateJson } from "@/lib/ai/modelRequest";
import { aiOffHere, isPaidTierOnly } from "@/lib/ai/region";

/* Chi, 2026-12-21: 先對這些地區關閉 AI. */
describe("where the AI may not be offered", () => {
  beforeEach(() => { country = null; rpc.mockClear(); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test"); });
  afterEach(() => vi.unstubAllEnvs());

  it("is the EEA, the UK and Switzerland", () => {
    for (const code of ["DE", "FR", "IT", "ES", "GB", "CH", "NO", "IS", "LI", "fr"]) expect(isPaidTierOnly(code)).toBe(true);
    for (const code of ["TW", "US", "JP", "KR", "CA", "UA", "", null]) expect(isPaidTierOnly(code)).toBe(false);
  });

  it("stops a request before it is spent or sent", async () => {
    country = "FR";
    expect(await consumeDailyQuota("u", "lookup" as never, 10)).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
    const generateContent = vi.fn();
    await expect(
      generateJson({ models: { generateContent } } as never, { model: "m", input: "x", schema: {} } as never),
    ).rejects.toThrow(/region/);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("opens again when the paid tier is on", async () => {
    country = "FR";
    vi.stubEnv("GEMINI_PAID_TIER", "1");
    expect(await aiOffHere()).toBe(false);
  });

  it("answers everywhere else", async () => {
    country = "TW";
    expect(await aiOffHere()).toBe(false);
  });
});
