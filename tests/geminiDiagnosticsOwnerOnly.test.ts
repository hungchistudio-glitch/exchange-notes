import { afterEach, describe, expect, it, vi } from "vitest";

/*
 * /api/diagnostics/gemini spends up to three requests of the one shared
 * Gemini key on every call. It is the owner's alone (2026-12-18 audit):
 * anyone else, signed in or not, must never reach a model.
 */
const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
const models = vi.hoisted(() => ({ calls: 0 }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: auth.user } }) } }),
}));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    constructor() { models.calls += 1; }
  },
}));
vi.mock("@/lib/ai/modelRequest", () => ({
  generateJson: async () => { models.calls += 1; return {}; },
  getErrorStatus: () => 500,
}));

const OWNER = "00000000-0000-4000-8000-000000000001";

describe("the Gemini diagnostics", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    models.calls = 0;
    auth.user = null;
  });

  it("asks a stranger to sign in", async () => {
    vi.stubEnv("NEWS_OWNER_USER_ID", OWNER);
    const { GET } = await import("@/app/api/diagnostics/gemini/route");
    const response = await GET(new Request("http://localhost/api/diagnostics/gemini"));
    expect(response.status).toBe(401);
    expect(models.calls).toBe(0);
  });

  it("is not there for a signed-in reader who is not the owner", async () => {
    vi.stubEnv("NEWS_OWNER_USER_ID", OWNER);
    auth.user = { id: "00000000-0000-4000-8000-000000000002" };
    const { GET } = await import("@/app/api/diagnostics/gemini/route");
    const response = await GET(new Request("http://localhost/api/diagnostics/gemini?models=a,b,c"));
    expect(response.status).toBe(404);
    expect(models.calls).toBe(0);
  });

  it("is not there for anyone when no owner is set", async () => {
    vi.stubEnv("NEWS_OWNER_USER_ID", "");
    auth.user = { id: OWNER };
    const { GET } = await import("@/app/api/diagnostics/gemini/route");
    const response = await GET(new Request("http://localhost/api/diagnostics/gemini"));
    expect(response.status).toBe(404);
    expect(models.calls).toBe(0);
  });
});
