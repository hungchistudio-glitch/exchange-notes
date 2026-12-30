import { createHash } from "node:crypto";
import { once } from "node:events";
import { createGzip } from "node:zlib";

import { childrenFirst, copyLines, type CopiedFile } from "@/lib/backup/copy";
import { sealFor } from "@/lib/backup/seal";
import type { BackupSource } from "@/lib/backup/source";
import type { BackupStore } from "@/lib/backup/store";

/* =========================================================
   One night's copy (Chi, 2026-12-29: 每晚自動備份, 保留 14 天)

   The database is read page by page, packed as it comes and sealed; then the
   readers' files that are not in the store yet are sealed one by one (they
   never change, so each is copied once); then the night is written, read
   back, and only then marked whole. Nothing older goes before that.

   It is knocked on several times a night. A whole copy less than a day old
   answers "made"; one cut off by the clock goes on from the files it has.

   A copy far smaller than the one before it is what losing data looks like,
   and two quiet weeks later the good copies would be gone. So such a night
   says so (`fell`), the owner is told, and while one is about, copies are
   kept twice as long. Not longer: the privacy page promises that what a
   reader deletes is gone from every copy within about a month.
   ========================================================= */

export const KEPT_DAYS = 14;
export const KEPT_DAYS_AFTER_A_FALL = 28;
/** Less than this much of the night before is a fall, not a quiet day. */
const A_FALL = 0.5;
/** A night's own knocks, and a run started by hand the evening before, are one night. */
export const MADE_HOURS = 20;
const DAY = 86_400_000;
const FILES_AT_ONCE = 4;
/** What the route leaves for writing the night down once the files stop. */
const LAST_STEPS_MS = 45_000;

export const PUBLIC_KEY = "key/public.txt";

export type NightAbout = {
  takenAt: string;
  app: string;
  tables: number;
  rows: number;
  accounts: number;
  files: number;
  /** Files the database names and the storage no longer has. */
  lost: number;
  bytes: number;
  sha256: string;
  fell: boolean;
  /** The sealed files that belong to this night, by their names in the store. */
  holds: string[];
};

export type BackupOutcome =
  | { outcome: "copied"; night: string; about: NightAbout; seconds: number }
  | { outcome: "made"; night: string }
  | { outcome: "unfinished"; filesLeft: number }
  | { outcome: "no-key" };

export type Night = { night: string; at: Date; about: NightAbout | null };

const sha256 = (body: Uint8Array | string) => createHash("sha256").update(body).digest("hex");

/** A file's name in the store. A new key, or a new file under an old name, is another name. */
export function fileName(recipient: string, bucket: string, name: string, version: string): string {
  return `files/${sha256([recipient, bucket, name, version].join("\n"))}.age`;
}

const nightOf = (thing: { path: string }) => thing.path.split("/")[1];
const isWhole = (thing: { path: string }) => thing.path.endsWith("/about.json");

/** When the last whole copy was made; null when there is none. */
export async function lastWholeNight(store: BackupStore): Promise<{ night: string; at: Date } | null> {
  const night = (await store.list("nights/")).filter(isWhole).map(nightOf).sort().at(-1);
  return night ? { night, at: nightTime(night) } : null;
}

/** Every night in the store, the newest first; one without an `about` was cut off. */
export async function nightsIn(store: BackupStore): Promise<Night[]> {
  const things = await store.list("nights/");
  const whole = new Set(things.filter(isWhole).map(nightOf));
  return Promise.all(
    [...new Set(things.map(nightOf))].sort().reverse().map(async (night) => {
      const about = whole.has(night) ? await store.get(`nights/${night}/about.json`) : null;
      return { night, at: nightTime(night), about: about ? (JSON.parse(new TextDecoder().decode(about)) as NightAbout) : null };
    }),
  );
}

/** 2026-12-29T18-10-04Z: a time that may stand in a path. */
export const nightName = (at: Date) => at.toISOString().replace(/\.\d+Z$/, "Z").replaceAll(":", "-");
const nightTime = (night: string) => new Date(night.replace(/T(\d\d)-(\d\d)-(\d\d)Z$/, "T$1:$2:$3Z"));

export async function runBackup({
  store,
  source,
  app = "",
  again = false,
  now = () => new Date(),
  endBy = now().getTime() + 280_000,
}: {
  store: BackupStore;
  source: BackupSource;
  /** The deployed commit, whose migrations are the copy's structure. */
  app?: string;
  /** Asked for by the owner: a copy now, whenever the last was. */
  again?: boolean;
  now?: () => Date;
  endBy?: number;
}): Promise<BackupOutcome> {
  const started = now();
  const key = await store.get(PUBLIC_KEY);
  if (!key) return { outcome: "no-key" };
  const recipient = new TextDecoder().decode(key).trim();

  const made = again ? null : await lastWholeNight(store);
  if (made && started.getTime() - made.at.getTime() < MADE_HOURS * 3_600_000) {
    return { outcome: "made", night: made.night };
  }
  const nights = await nightsIn(store);
  const last = nights.find((night) => night.about);

  // ── The database, packed as it is read ──
  const gzip = createGzip({ level: 9 });
  const packed: Buffer[] = [];
  gzip.on("data", (piece: Buffer) => packed.push(piece));
  const write = async (text: string) => {
    if (!gzip.write(text)) await once(gzip, "drain");
  };

  const tables = childrenFirst(await source.tables());
  const objects: string[] = [];
  let rows = 0;
  let accounts = 0;
  await write(copyLines.open(started.toISOString(), app, source.address));
  for (const table of tables) {
    let count = 0;
    let after: string | null = null;
    await write(copyLines.table(table.name));
    do {
      const page = await source.page(table.name, after);
      if (page.rows) await write(`${page.lines}\n`);
      if (table.name === "storage.objects" && page.rows) objects.push(...page.lines.split("\n"));
      count += page.rows;
      after = page.last;
    } while (after);
    await write(copyLines.tableEnd(count));
    rows += count;
    if (table.name === "auth.users") accounts = count;
  }
  await write(copyLines.structure(await source.structure()));

  // ── The files, each once ──
  const files = objects.map((line) => {
    const row = JSON.parse(line) as { bucket_id: string; name: string; updated_at: string | null; metadata: { eTag?: string } | null };
    const version = row.metadata?.eTag ?? row.updated_at ?? "";
    return { at: fileName(recipient, row.bucket_id, row.name, version), bucket: row.bucket_id, name: row.name };
  });
  const have = new Set((await store.list("files/")).map((thing) => thing.path));
  const wanted = files.filter((file) => !have.has(file.at));
  const lost = new Set<CopiedFile>();
  let left = wanted.length;
  await Promise.all(
    Array.from({ length: FILES_AT_ONCE }, async () => {
      for (let file = wanted.shift(); file; file = wanted.shift()) {
        if (now().getTime() > endBy - LAST_STEPS_MS) return;
        const body = await source.file(file.bucket, file.name);
        if (body) await store.put(file.at, await sealFor(recipient, body));
        else lost.add(file);
        left -= 1;
      }
    }),
  );
  if (left > 0) return { outcome: "unfinished", filesLeft: left };
  const kept = files.filter((file) => !lost.has(file));

  // ── Written, read back, then whole ──
  await write(copyLines.files(kept));
  gzip.end(copyLines.close(tables.length, rows));
  await once(gzip, "end");
  const sealed = await sealFor(recipient, Buffer.concat(packed));

  const night = nightName(started);
  const digest = sha256(sealed);
  await store.put(`nights/${night}/copy.age`, sealed);
  const written = await store.get(`nights/${night}/copy.age`);
  if (!written || sha256(written) !== digest) throw new Error("The copy did not come back as it was written.");

  const about: NightAbout = {
    takenAt: started.toISOString(),
    app,
    tables: tables.length,
    rows,
    accounts,
    files: kept.length,
    lost: lost.size,
    bytes: sealed.length,
    sha256: digest,
    fell: Boolean(last?.about && (rows < last.about.rows * A_FALL || accounts < last.about.accounts * A_FALL)),
    holds: [...new Set(kept.map((file) => file.at))],
  };
  await store.put(`nights/${night}/about.json`, JSON.stringify(about));

  await tidy(store, [{ night, at: started, about }, ...nights], started);
  return { outcome: "copied", night, about, seconds: Math.round((now().getTime() - started.getTime()) / 1000) };
}

/** Lets go of what is past its days: old nights, the files only they held, and old notes of accounts gone. */
async function tidy(store: BackupStore, nights: readonly Night[], now: Date) {
  const days = nights.some((night) => night.about?.fell) ? KEPT_DAYS_AFTER_A_FALL : KEPT_DAYS;
  const old = (at: Date, limit: number) => now.getTime() - at.getTime() > limit * DAY;
  const kept = nights.filter((night) => !old(night.at, days));
  const held = new Set(kept.flatMap((night) => night.about?.holds ?? []));

  const [things, files, forgotten] = await Promise.all([store.list("nights/"), store.list("files/"), store.list("forgotten/")]);
  const stays = new Set(kept.map((night) => night.night));
  await store.remove([
    ...things.filter((thing) => !stays.has(nightOf(thing))).map((thing) => thing.path),
    // A file put here by a run that was cut off belongs to no night yet: it is given two days to.
    ...files.filter((file) => !held.has(file.path) && old(file.at, 2)).map((file) => file.path),
    ...forgotten.filter((thing) => old(thing.at, KEPT_DAYS_AFTER_A_FALL + 2)).map((thing) => thing.path),
  ]);
}
