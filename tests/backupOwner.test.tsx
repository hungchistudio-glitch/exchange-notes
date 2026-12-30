import { gzipSync } from "node:zlib";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { generateX25519Identity } from "age-encryption";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { copyLines } from "@/lib/backup/copy";
import { PUBLIC_KEY, type NightAbout } from "@/lib/backup/nightly";
import { isRecipient, recipientOf, sealFor } from "@/lib/backup/seal";
import type { BackupStore } from "@/lib/backup/store";
import en from "@/lib/i18n/en";

import { heldStore } from "./helpers/heldStore";
import { heldTables } from "./helpers/heldTables";

/* =========================================================
   The owner's side of the backups, and who may knock (Chi, 2026-12-29)

   Above all: the half of the key that opens never leaves the browser.
   ========================================================= */

const words = en.reports.backup;
const NIGHT = "2026-12-28T18-10-04Z";
const OWNER = "0a0a0a0a-0000-4000-8000-000000000001";

const mocks = vi.hoisted(() => ({
  user: null as { id: string } | null,
  store: null as BackupStore | null,
  run: vi.fn(),
  db: null as unknown,
}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => mocks.db }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mocks.user } }) } }),
}));
vi.mock("@/lib/backup/store", () => ({ connectedStore: () => mocks.store }));
vi.mock("@/lib/backup/source", () => ({ supabaseSource: () => ({}) }));
vi.mock("@/lib/backup/nightly", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/backup/nightly")>()),
  runBackup: mocks.run,
}));

import { GET as knock } from "@/app/api/cron/backup/route";
import { GET, POST } from "@/app/api/backup/route";
import BackupPanel from "@/components/reports/BackupPanel";

const about: NightAbout = {
  takenAt: "2026-12-28T18:10:04.000Z", app: "3f2a", tables: 1, rows: 1200, accounts: 3, files: 2, lost: 0,
  bytes: 2_300_000, sha256: "", fell: false, holds: [],
};
let held = heldStore();
/** What the owner's watch keeps (lib/owner/watch.ts). */
let watched: Record<string, unknown>[] = [];
const post = (body: object) => POST(new Request("https://app.test/api/backup", { method: "POST", body: JSON.stringify(body) }));
const get = (query = "") => GET(new Request(`https://app.test/api/backup${query}`));

/** The page asks these very routes. */
const asked: string[] = [];
beforeEach(() => {
  vi.stubEnv("NEWS_OWNER_USER_ID", OWNER);
  vi.stubEnv("CRON_SECRET", "knock-knock");
  mocks.user = { id: OWNER };
  held = heldStore();
  mocks.store = held.store;
  mocks.run.mockReset();
  const tables = { owner_watch: [] as Record<string, unknown>[] };
  watched = tables.owner_watch;
  mocks.db = heldTables(tables, { owner_watch: "name" });
  asked.length = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    asked.push(String(init.body ?? ""));
    const request = new Request(new URL(url, "https://app.test"), { method: init.method, body: init.body });
    return init.method === "POST" ? POST(request) : GET(request);
  });
  URL.createObjectURL = vi.fn(() => "blob:key");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the nightly knock", () => {
  const from = (bearer?: string) =>
    knock(new Request("https://app.test/api/cron/backup", { headers: bearer ? { authorization: `Bearer ${bearer}` } : {} }) as Parameters<typeof knock>[0]);

  it("is answered only to the scheduler, and does nothing without a store", async () => {
    expect((await from()).status).toBe(401);
    expect((await from("someone")).status).toBe(401);
    mocks.store = null;
    expect(await (await from("knock-knock")).json()).toEqual({ ok: true, outcome: "no-store" });
    expect(mocks.run).not.toHaveBeenCalled();
  });

  it("says what came of it, in totals", async () => {
    mocks.run.mockResolvedValueOnce({ outcome: "copied", night: NIGHT, about, seconds: 12 });
    const said = await (await from("knock-knock")).json();
    expect(said).toMatchObject({ ok: true, outcome: "copied", rows: 1200, files: 2, fell: false });
    // So that a night without one is noticed (lib/owner/watch.ts).
    expect(watched.map((row) => row.name)).toEqual(["done:backup"]);
    expect(said).not.toHaveProperty("about");

    mocks.run.mockResolvedValueOnce({ outcome: "unfinished", filesLeft: 4 });
    expect((await from("knock-knock")).status).toBe(503);
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.run.mockRejectedValueOnce(new Error("the store is full"));
    const failed = await from("knock-knock");
    expect(failed.status).toBe(500);
    expect(await failed.json()).toEqual({ ok: false, error: "the store is full" });
  });
});

describe("/api/backup", () => {
  it("is the owner's alone", async () => {
    mocks.user = null;
    expect((await get()).status).toBe(401);
    mocks.user = { id: "someone-else" };
    expect((await get()).status).toBe(403);
    expect((await get(`?night=${NIGHT}`)).status).toBe(403);
    expect((await post({ now: true })).status).toBe(403);
    expect(mocks.run).not.toHaveBeenCalled();
  });

  it("keeps the half that closes, and refuses the half that opens", async () => {
    const key = await generateX25519Identity();
    const refused = await post({ seal: await recipientOf(key), note: key });
    expect(refused.status).toBe(400);
    expect(held.things.size).toBe(0);
    expect((await post({ seal: "age1nonsense" })).status).toBe(400);

    expect((await post({ seal: await recipientOf(key) })).status).toBe(200);
    expect(new TextDecoder().decode(held.things.get(PUBLIC_KEY))).toBe(await recipientOf(key));
  });

  it("hands over a night by its name and nothing else in the store", async () => {
    held.things.set(`nights/${NIGHT}/copy.age`, new Uint8Array([9]));
    expect(new Uint8Array(await (await get(`?night=${NIGHT}`)).arrayBuffer())).toEqual(new Uint8Array([9]));
    expect((await get("?night=../../key/public.txt")).status).toBe(400);
    expect((await get("?night=2026-12-27T18-10-04Z")).status).toBe(404);
  });

  it("passes on what the store says when it will not", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    held.store.get = async () => Promise.reject(new Error("Vercel Blob: Cannot use private access on a public store"));
    const said = await get();
    expect(said.status).toBe(502);
    expect(await said.json()).toMatchObject({ says: expect.stringContaining("public store") });
  });
});

describe("the backups' page", () => {
  it("says how to open a store while there is none", async () => {
    mocks.store = null;
    render(<BackupPanel />);
    await screen.findByText(words.storeTitle);
    expect(screen.getAllByRole("listitem")).toHaveLength(words.storeSteps.length);
    expect(screen.queryByText(words.keyTitle)).toBeNull();

    mocks.store = held.store;
    fireEvent.click(screen.getByText(words.storeAgain));
    await screen.findByText(words.keyTitle);
    expect(screen.queryByText(words.storeTitle)).toBeNull();
  });

  it("makes the key here, waits for it to be put away, and sends only its other half", async () => {
    render(<BackupPanel />);
    fireEvent.click(await screen.findByText(words.keyMake));
    await screen.findByText(words.keyShown);
    const key = document.querySelector("[data-restore-key]")!.textContent!;
    expect(key).toMatch(/^AGE-SECRET-KEY-1/);
    expect(screen.getByText(words.keySave).getAttribute("href")).toBe("blob:key");
    // The saved file is one `age -i` reads: the key, and comments.
    const saved = await vi.mocked(URL.createObjectURL).mock.lastCall![0] as Blob;
    expect((await saved.text()).split("\n").filter((line) => line && !line.startsWith("#"))).toEqual([key]);

    const use = screen.getByText<HTMLButtonElement>(words.keyUse);
    expect(use.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(use.disabled).toBe(false);
    fireEvent.click(use);
    await screen.findByText(words.keyDone);

    expect(new TextDecoder().decode(held.things.get(PUBLIC_KEY))).toBe(await recipientOf(key));
    expect(asked.join("\n")).not.toContain("SECRET");
    expect(JSON.parse(asked.find(Boolean)!)).toEqual({ seal: expect.toSatisfy(isRecipient) });
    // It is off the screen once it is in use.
    expect(document.body.textContent).not.toContain(key);
    expect(screen.getByText(words.none)).toBeTruthy();
  });

  it("lists the nights, and tries a key on the newest without sending it", async () => {
    const key = await generateX25519Identity();
    const recipient = await recipientOf(key);
    const whole = copyLines.open(about.takenAt, "3f2a", "https://was.test") + copyLines.table("public.notes") + '{"id":1}\n' + copyLines.tableEnd(1) + copyLines.close(1, 1);
    held.things.set(PUBLIC_KEY, new TextEncoder().encode(recipient));
    held.things.set(`nights/${NIGHT}/copy.age`, await sealFor(recipient, gzipSync(whole)));
    held.things.set(`nights/${NIGHT}/about.json`, new TextEncoder().encode(JSON.stringify({ ...about, fell: true })));
    render(<BackupPanel />);
    await screen.findByText(/1,200 rows · 2 files · 2.2 MB/);
    expect(screen.getByText(words.fell)).toBeTruthy();

    const field = screen.getByLabelText<HTMLInputElement>(words.tryField);
    const attempt = async (text: string) => {
      fireEvent.change(field, { target: { value: text } });
      fireEvent.click(screen.getByText(words.tryKey));
      await waitFor(() => expect(screen.getByText(words.tryKey)).toBeTruthy());
    };
    await attempt("my password");
    await screen.findByText(words.tryNoKey);
    await attempt(await generateX25519Identity());
    await screen.findByText(words.tryWrong);
    await attempt(`Exchange Notes\n${key}\n`);
    await screen.findByText(/^It opens\. The copy of .* is whole: 1 tables, 1 rows\.$/);
    expect(field.value).toBe("");
    expect(asked.join("")).toBe("");
  });

  it("copies now when asked, and says if there is more to do", async () => {
    held.things.set(PUBLIC_KEY, new TextEncoder().encode(await recipientOf(await generateX25519Identity())));
    render(<BackupPanel />);
    mocks.run.mockResolvedValueOnce({ outcome: "unfinished", filesLeft: 4 }).mockResolvedValueOnce({ outcome: "copied", night: NIGHT, about, seconds: 3 });
    fireEvent.click(await screen.findByText(words.now));
    await screen.findByText(words.nowMore);
    fireEvent.click(await screen.findByText(words.now));
    await screen.findByText(words.nowDone);
    expect(mocks.run.mock.lastCall![0]).toMatchObject({ again: true });
  });
});
