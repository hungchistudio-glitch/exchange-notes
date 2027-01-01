import { lastDeviceUser } from "@/lib/supabase/deviceUser";
import { createClient } from "@/lib/supabase/client";

import { storyFromRow } from "./row";
import type { DailyStory } from "./types";

/* =========================================================
   The day's story, on this device

   Kept here as it arrives (lib/offline/forgetDevice.ts takes it away with
   the account), so one that has been opened is read again on a train. What is
   on the server comes first whenever it can be asked.
   ========================================================= */

const KEY = "exchange-notes:story";
type Kept = { owner: string | null; story: DailyStory };

const isToday = (story: DailyStory, now: number) => new Date(story.createdAt).toDateString() === new Date(now).toDateString();

/** Today's story as this device last had it, or null. */
export function keptStory(now = Date.now()): DailyStory | null {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Kept | null;
    return kept?.story?.sentences?.length && kept.owner === lastDeviceUser() && isToday(kept.story, now) ? kept.story : null;
  } catch {
    return null;
  }
}

export function keepStory(story: DailyStory): DailyStory {
  /* Read here with no signal, and the server has not heard: it was read. */
  const before = keptStory();
  const known = before?.day === story.day && before.readAt && !story.readAt ? { ...story, readAt: before.readAt } : story;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ owner: lastDeviceUser(), story: known } satisfies Kept));
  } catch {
    /* Nowhere to keep it: it is read from the server each time. */
  }
  return known;
}

/** Today's story from the server; null when it has not been written. Throws when nobody answers. */
export async function readStory(): Promise<DailyStory | null> {
  const { data, error } = await createClient().rpc("todays_story");
  if (error) throw error;
  const story = storyFromRow((data as unknown[] | null)?.[0]);
  if (!story) return null;
  const kept = keepStory(story);
  if (kept.readAt && !story.readAt) void sayRead(kept).catch(() => undefined);
  return kept;
}

export type WriteFailure = "words" | "region" | "limit" | "busy" | "offline";
export class StoryError extends Error {
  constructor(readonly why: WriteFailure) {
    super(`No story: ${why}`);
  }
}

/** Has it written, out of these words, unless it is already. */
export async function writeStory(ids: readonly string[], signal?: AbortSignal): Promise<DailyStory> {
  let response: Response;
  try {
    response = await fetch("/api/story", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }), signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new StoryError("offline");
  }
  const body = (await response.json().catch(() => null)) as { story?: DailyStory; error?: string } | null;
  if (response.ok && body?.story) return keepStory(body.story);
  throw new StoryError(body?.error === "words" || body?.error === "region" || body?.error === "limit" ? body.error : "busy");
}

/** It has been read to its end: here at once, and on the server when it can be told. */
export async function sayRead(story: DailyStory): Promise<void> {
  const readAt = story.readAt ?? new Date().toISOString();
  keepStory({ ...story, readAt });
  const { error } = await createClient().from("daily_stories").update({ read_at: readAt }).eq("day", story.day).is("read_at", null);
  if (error) throw error;
}
