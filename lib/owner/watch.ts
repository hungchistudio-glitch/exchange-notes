import type { SupabaseClient } from "@supabase/supabase-js";

import { MADE_HOURS } from "@/lib/backup/nightly";
import { loadTranslations } from "@/lib/i18n";
import { INTERFACE_LANGUAGE_CODE } from "@/lib/languages";
import { NIGHT_HOURS, nightStart, THIN_DAY } from "@/lib/news/night";
import { matterLines, MATTERS, type MatterKind, type Matters, type OwnerWatch } from "@/lib/owner/matters";
import { getLocalSnapshot, isQuietTime, validTimeZone, type QuietHours } from "@/lib/push/localClock";
import { readerLanguages } from "@/lib/push/readerLanguages";
import { sendWebPushToUser } from "@/lib/push/sendToUser";

/* =========================================================
   Telling the owner when something is wrong, and only then (Chi,
   2026-12-29: 有事才推播通知我, 一天最多一則)

   A reader's report could lie on /reports for weeks, and a night's news or
   copy that failed was in a log nobody reads. So the hourly run that sends
   the readers' reminders ends with a look round (app/api/cron/yumi-reminders):

     a crash on a reader's screen, a report from a reader   still open
     the news                    a night that ended thin (THIN_DAY)
     the nightly copy            not made, or made with half the rows gone;
                                 and, once a month, that there has never been one
     the reminders               not going out, or no longer every hour

   What it finds is told once: public.owner_watch keeps what has been said,
   by name, and one row a day that says a notice went. By day only, never in
   the owner's quiet hours, one notice a day at most; what turns up after it
   waits for the next. Nothing found, nothing sent, and nothing about anyone
   in it: the notice is numbers.

   A job is known by what it leaves behind, not by the scheduler's word: a
   job counts as run there when it only knocked (see REMINDER_LOCAL_HOUR in
   the reminders' route). Vercel's own daily run of the same route is what
   notices that the database's scheduler has gone quiet.
   ========================================================= */

const HOUR = 3_600_000;
/** The owner's day, in minutes from midnight. */
const FROM = 8 * 60;
const UNTIL = 22 * 60;
/** Reminders go out every hour. Only Vercel's one a day leaves a gap like this. */
const SILENT = 20 * HOUR;
/** What was told of a night is of no use after this. */
const REMEMBERED = 40 * 24 * HOUR;

type Job = "backup" | "reminders";

/** What public.owner_watch holds: a name, and when. */
type Marks = Map<string, number>;

/** Something wrong, under the name it is told by. */
type Found = { kind: MatterKind; name: string; count?: number };

export type Told = "no-owner" | "not-now" | "told-today" | "quiet" | "told" | "unreachable";

const iso = (at: number) => new Date(at).toISOString();

async function readMarks(supabase: SupabaseClient): Promise<Marks> {
  const { data, error } = await supabase.from("owner_watch").select("name, at").limit(1000);
  if (error) throw new Error(`The owner's watch could not be read: ${error.code}`);
  return new Map((data ?? []).map((row) => [row.name as string, Date.parse(row.at as string)]));
}

/**
 * A job has run, and well. `odd`: it did, but something about it needs a look;
 * that holds until it next runs without.
 */
export async function noteRun(supabase: SupabaseClient, job: Job, at: number, odd: boolean): Promise<void> {
  const rows = [{ name: `done:${job}`, at: iso(at) }];
  if (odd) rows.push({ name: `odd:${job}`, at: iso(at) });
  const { error } = await supabase.from("owner_watch").upsert(rows, { onConflict: "name" });
  if (error) console.warn("The owner's watch was not told of a run:", { job, code: error.code });
}

async function lookRound(supabase: SupabaseClient, now: number, marks: Marks): Promise<Found[]> {
  // The last night that is over: a night still at work is not short yet.
  const night = nightStart(now - NIGHT_HOURS * HOUR);
  const date = iso(night).slice(0, 10);

  const [crashes, reports, news] = await Promise.all([
    supabase.from("client_crashes").select("fingerprint").is("resolved_at", null).order("last_seen", { ascending: false }).limit(200),
    supabase.from("content_reports").select("id").is("resolved_at", null).order("created_at", { ascending: false }).limit(200),
    supabase.from("daily_news_items").select("id", { count: "exact", head: true }).gte("created_at", iso(night)).lt("created_at", iso(night + 24 * HOUR)),
  ]);
  const error = crashes.error ?? reports.error ?? news.error;
  if (error) throw new Error(`The owner's watch could not look round: ${error.code}`);

  const found: Found[] = [];
  const copied = marks.get("done:backup");
  // Never copied: the restore key is still to be made, and only the owner can. Said once a month, not each night (Chi, 2027-01-01: 從沒備份過就提醒你).
  if (copied === undefined) found.push({ kind: "uncopied", name: `uncopied:${date.slice(0, 7)}` });
  // A copy made by hand that day counts for the night, as it does to the night's own run.
  if (copied !== undefined && copied < night - MADE_HOURS * HOUR) found.push({ kind: "backup", name: `backup:${date}` });
  if (copied !== undefined && marks.get("odd:backup") === copied) found.push({ kind: "fell", name: `fell:${iso(copied)}` });
  const reminded = marks.get("done:reminders");
  if (reminded !== undefined && (now - reminded > SILENT || marks.get("odd:reminders") === reminded)) {
    found.push({ kind: "reminders", name: `reminders:${date}` });
  }
  if ((news.count ?? 0) < THIN_DAY) found.push({ kind: "news", name: `news:${date}`, count: news.count ?? 0 });
  for (const { id } of reports.data ?? []) found.push({ kind: "report", name: `report:${id}` });
  for (const { fingerprint } of crashes.data ?? []) found.push({ kind: "crash", name: `crash:${fingerprint}` });
  return found;
}

function counted(found: readonly Found[]): Matters {
  const matters: Matters = {};
  for (const { kind, count } of found) matters[kind] = count ?? (matters[kind] ?? 0) + 1;
  return matters;
}

/** Names nobody will ask about again. A crash marked done is forgotten, so that it is news if it comes back. */
function stale(marks: Marks, found: readonly Found[], now: number): string[] {
  const open = new Set(found.map(({ name }) => name));
  return [...marks].flatMap(([name, at]) => {
    if (/^(done|odd):/.test(name)) return [];
    const gone = /^(crash|report):/.test(name) ? !open.has(name) : now - at > REMEMBERED;
    return gone ? [name] : [];
  });
}

/** Where a notice leads: the tab that has the first thing it says. */
const TAB: Partial<Record<MatterKind, string>> = { backup: "backup", uncopied: "backup", fell: "backup", crash: "crashes" };

async function tell(supabase: SupabaseClient, owner: string, matters: Matters, silent: boolean): Promise<boolean> {
  const [{ interfaceLanguage }] = await readerLanguages(supabase, [owner]);
  const { reports } = await loadTranslations(interfaceLanguage);
  const tab = TAB[MATTERS.find((kind) => matters[kind] !== undefined)!];
  const { delivered } = await sendWebPushToUser(
    supabase,
    owner,
    {
      title: reports.watch.title,
      body: matterLines(matters, reports, INTERFACE_LANGUAGE_CODE[interfaceLanguage]).join(" · "),
      url: tab ? `/reports?tab=${tab}` : "/reports",
      tag: "owner-notice",
      renotify: true,
      silent,
      data: { kind: "owner-notice" },
    },
    { ttlSeconds: 12 * 60 * 60 },
  );
  return delivered > 0;
}

/** The end of the hourly run: notes that the reminders went, looks round, and tells the owner if there is something to tell. */
export async function watchForOwner(supabase: SupabaseClient, now: number, remindersRan: boolean): Promise<Told> {
  const owner = process.env.NEWS_OWNER_USER_ID?.trim();
  if (!owner) return "no-owner";

  const [marks, asked] = await Promise.all([
    readMarks(supabase),
    supabase
      .from("notification_preferences")
      .select("notification_level, sound_enabled, quiet_hours_enabled, quiet_hours_start, quiet_hours_end, time_zone")
      .eq("user_id", owner)
      .maybeSingle(),
  ]);
  if (remindersRan) {
    const before = marks.get("done:reminders");
    const odd = before !== undefined && now - before > SILENT;
    await noteRun(supabase, "reminders", now, odd);
    marks.set("done:reminders", now);
    if (odd) marks.set("odd:reminders", now);
  }

  const wishes = asked.data as (QuietHours & { notification_level: string; sound_enabled: boolean; time_zone: string }) | null;
  const local = getLocalSnapshot(new Date(now), validTimeZone(wishes?.time_zone));
  if (local.minutes < FROM || local.minutes >= UNTIL || (wishes && isQuietTime(wishes, local.minutes))) return "not-now";
  const today = `day:${local.date}`;
  if (marks.has(today)) return "told-today";

  const found = await lookRound(supabase, now, marks);
  const old = stale(marks, found, now);
  if (old.length) await supabase.from("owner_watch").delete().in("name", old);
  const fresh = found.filter(({ name }) => !marks.has(name));
  if (!fresh.length) return "quiet";
  if (!wants(wishes?.notification_level)) return "unreachable";

  // The day is taken first: two knocks in one hour are one notice.
  const { data: taken, error } = await supabase
    .from("owner_watch")
    .upsert({ name: today, at: iso(now) }, { onConflict: "name", ignoreDuplicates: true })
    .select("name");
  if (error) throw new Error(`The owner's notice could not be claimed: ${error.code}`);
  if (!taken?.length) return "told-today";

  const reached = await tell(supabase, owner, counted(fresh), wishes?.sound_enabled === false).catch((problem) => {
    console.error("The owner's notice was not sent:", problem);
    return false;
  });
  if (!reached) {
    await supabase.from("owner_watch").delete().eq("name", today);
    return "unreachable";
  }
  await supabase
    .from("owner_watch")
    .upsert(fresh.map(({ name }) => ({ name, at: iso(now) })), { onConflict: "name", ignoreDuplicates: true });
  return "told";
}

/** "Badges only" and "none" are answers too, for the owner as for anyone. */
const wants = (level: string | undefined) => level !== "none" && level !== "badge_only";

/** How things stand now, whether told or not, for the top of the owner's page. */
export async function howThingsStand(supabase: SupabaseClient, owner: string, now = Date.now()): Promise<OwnerWatch> {
  const [marks, level, devices] = await Promise.all([
    readMarks(supabase),
    supabase.from("notification_preferences").select("notification_level").eq("user_id", owner).maybeSingle(),
    supabase.from("web_push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", owner).eq("enabled", true),
  ]);
  return {
    matters: counted(await lookRound(supabase, now, marks)),
    devices: wants(level.data?.notification_level as string | undefined) ? devices.count ?? 0 : 0,
  };
}
