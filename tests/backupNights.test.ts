import { generateX25519Identity } from "age-encryption";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { childrenFirst } from "@/lib/backup/copy";
import { forgottenIn, noteForgotten } from "@/lib/backup/forgotten";
import { nightName, nightsIn, PUBLIC_KEY, runBackup } from "@/lib/backup/nightly";
import { findRestoreKey, isRecipient, recipientOf } from "@/lib/backup/seal";
import type { BackupSource } from "@/lib/backup/source";

import { heldStore } from "./helpers/heldStore";

/* =========================================================
   The nights, one after another (Chi, 2026-12-29: 每晚, 保留 14 天)
   ========================================================= */

const DAY = 86_400_000;
let key: string;
let recipient: string;
let clock = new Date("2026-12-01T18:10:00Z");
let held = heldStore(() => clock);
let rows = 100;
let pictures: string[] = [];
const file = vi.fn<BackupSource["file"]>();

const source: BackupSource = {
  address: "https://old.supabase.test",
  tables: async () => [
    { name: "auth.users", key: ["id"], parents: [] },
    { name: "public.notes", key: ["id"], parents: ["auth.users"] },
    { name: "storage.objects", key: ["id"], parents: [] },
  ],
  async page(table) {
    const of = {
      "auth.users": Array.from({ length: 4 }, (_, id) => ({ id })),
      "public.notes": Array.from({ length: rows }, (_, id) => ({ id })),
      "storage.objects": pictures.map((name) => ({ bucket_id: "avatars", name, updated_at: null, metadata: { eTag: name } })),
    }[table]!;
    return { rows: of.length, lines: of.map((row) => JSON.stringify(row)).join("\n"), last: null };
  },
  structure: async () => [],
  file,
};

const knock = (over: Partial<Parameters<typeof runBackup>[0]> = {}) => runBackup({ store: held.store, source, now: () => clock, ...over });
const nights = async () => (await nightsIn(held.store)).map((night) => night.night.slice(0, 10));
const filesHeld = () => [...held.things.keys()].filter((path) => path.startsWith("files/")).length;

beforeAll(async () => {
  key = await generateX25519Identity();
  recipient = await recipientOf(key);
});

beforeEach(() => {
  clock = new Date("2026-12-01T18:10:00Z");
  held = heldStore(() => clock);
  held.things.set(PUBLIC_KEY, new TextEncoder().encode(`${recipient}\n`));
  rows = 100;
  pictures = [];
  file.mockReset().mockImplementation(async (_, name) => new TextEncoder().encode(name));
});

describe("a night's knocks", () => {
  it("make one copy, and find it made", async () => {
    expect(await knock()).toMatchObject({ outcome: "copied", about: { rows: 104, accounts: 4, tables: 3, fell: false, lost: 0 } });
    clock = new Date(clock.getTime() + 30 * 60_000);
    expect(await knock()).toMatchObject({ outcome: "made" });
    expect(await nights()).toEqual(["2026-12-01"]);

    // Asked for by the owner, it is made again.
    expect(await knock({ again: true })).toMatchObject({ outcome: "copied" });
    clock = new Date(clock.getTime() + DAY - 40 * 60_000);
    expect(await knock()).toMatchObject({ outcome: "copied" });
  });

  it("read nothing until there is a key to close with", async () => {
    held.things.delete(PUBLIC_KEY);
    const tables = vi.spyOn(source, "tables");
    expect(await knock()).toEqual({ outcome: "no-key" });
    expect(tables).not.toHaveBeenCalled();
  });

  it("copy a file once, and a file that is gone not at all", async () => {
    pictures = ["a", "b", "gone"];
    file.mockImplementation(async (_, name) => (name === "gone" ? null : new Uint8Array([1])));
    expect(await knock()).toMatchObject({ about: { files: 2, lost: 1 } });
    file.mockClear();
    clock = new Date(clock.getTime() + DAY);
    pictures = ["a", "b", "c"];
    expect(await knock()).toMatchObject({ about: { files: 3, lost: 0 } });
    expect(file.mock.calls.map((call) => call[1])).toEqual(["c"]);
  });

  it("go on where the clock stopped the one before", async () => {
    pictures = Array.from({ length: 9 }, (_, n) => `p${n}`);
    const start = clock.getTime();
    file.mockImplementation(async (_, name) => {
      if (name === "p5") clock = new Date(start + 250_000);
      return new Uint8Array([1]);
    });
    expect(await knock()).toMatchObject({ outcome: "unfinished" });
    expect(await nights()).toEqual([]);
    const already = filesHeld();
    expect(already).toBeGreaterThan(0);

    clock = new Date(start + 30 * 60_000);
    file.mockClear().mockResolvedValue(new Uint8Array([1]));
    expect(await knock()).toMatchObject({ outcome: "copied", about: { files: 9 } });
    expect(file).toHaveBeenCalledTimes(9 - already);
  });

  it("keep what there is when the new one does not come back as written", async () => {
    await knock();
    clock = new Date(clock.getTime() + 20 * DAY);
    const get = held.store.get;
    held.store.get = async (path) => (path.endsWith("copy.age") ? new Uint8Array([0]) : get(path));
    await expect(knock()).rejects.toThrow(/did not come back/);
    held.store.get = get;
    const whole = (await nightsIn(held.store)).filter((night) => night.about);
    expect(whole.map((night) => night.night.slice(0, 10))).toEqual(["2026-12-01"]);
  });
});

describe("what is let go", () => {
  const after = async (days: number) => {
    for (let day = 0; day < days; day += 1) {
      await knock();
      clock = new Date(clock.getTime() + DAY);
    }
  };

  it("is a night past its fourteen days, with the files only it held", async () => {
    pictures = ["old"];
    await after(1);
    pictures = ["new"];
    await after(14);
    // The fifteenth night: the first is fourteen days old and stays a day more.
    expect(await nights()).toHaveLength(15);
    expect(filesHeld()).toBe(2);
    await after(1);
    expect(await nights()).toHaveLength(15);
    expect((await nights()).at(-1)).toBe("2026-12-02");
    expect(filesHeld()).toBe(1);
  });

  it("is kept twice as long once a night was far smaller than the one before", async () => {
    await after(5);
    rows = 20;
    expect(await knock()).toMatchObject({ about: { fell: true } });
    clock = new Date(clock.getTime() + DAY);
    expect(await knock()).toMatchObject({ about: { fell: false } });
    clock = new Date(clock.getTime() + DAY);
    await after(12);
    // The last good ones are still there, eighteen days on.
    expect((await nights()).at(-1)).toBe("2026-12-01");
    await after(12);
    expect((await nights()).at(-1)! > "2026-12-01").toBe(true);
  });

  it("is a note of an account gone, once no copy can have it", async () => {
    await noteForgotten(held.store, "someone");
    expect((await forgottenIn(held.store))("someone")).toBe(true);
    expect((await forgottenIn(held.store))("someone else")).toBe(false);
    expect([...held.things.keys()].join()).not.toContain("someone");
    await after(32);
    expect((await forgottenIn(held.store))("someone")).toBe(false);
  });
});

describe("small things", () => {
  it("reads whatever points at a table before the table", () => {
    const order = childrenFirst([
      { name: "accounts", parents: [] },
      { name: "talks", parents: [] },
      { name: "messages", parents: ["accounts", "talks"] },
      { name: "receipts", parents: ["messages", "accounts"] },
      { name: "hen", parents: ["egg"] },
      { name: "egg", parents: ["hen"] },
    ]).map((table) => table.name);
    const before = (a: string, b: string) => expect(order.indexOf(a)).toBeLessThan(order.indexOf(b));
    before("receipts", "messages");
    before("messages", "talks");
    before("messages", "accounts");
    expect(order).toHaveLength(6);
  });

  it("names a night by its time, and finds the key in what was pasted", () => {
    expect(nightName(new Date("2026-12-29T18:10:04.123Z"))).toBe("2026-12-29T18-10-04Z");
    expect(findRestoreKey(`  Exchange Notes\n${key.toLowerCase()}\n`)).toBe(key);
    expect(findRestoreKey(recipient)).toBeNull();
    expect(isRecipient(recipient)).toBe(true);
    expect([key, "age1", null, `${recipient} `].some(isRecipient)).toBe(false);
  });
});
