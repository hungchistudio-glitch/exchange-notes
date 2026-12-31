"use client";

import {
  STORES,
  appendRecord,
  clearStore,
  deleteRecord,
  readAll,
  readRecord,
  replaceAll,
  writeRecord,
} from "@/lib/offline/db";
import type { ByLanguage, LanguageCode } from "@/lib/languages";
import { sortedRow, type SortedReply } from "@/lib/review/quickSort";
import { nextReview } from "@/lib/review/schedule";
import type { SortedAs, VocabularyItem } from "@/lib/types/app";
import type { LanguageMetadataSource } from "@/lib/vocabulary/languageIdentity";
import type { VocabularyEditFields } from "@/lib/vocabulary/editFields";
import type { ReviewGrade, ReviewUpdate } from "@/lib/review/sm2";

/* =========================================================
   The reader's words, on the device

   Two jobs, and they are separate on purpose.

   The mirror is what the app *reads* when there is no network — a copy of
   what the server last said, kept whole rather than merged, because a
   partial copy that looks complete is worse than an old one that admits
   its date.

   The outbox is what the app *owes* the server — changes made while
   offline, in the order they were made, replayed when there is a
   connection again. Nothing is lost by closing the app: it is on disk.
   ========================================================= */

type MirrorRecord = { key: string; item: VocabularyItem };

const SYNCED_AT_KEY = "vocabulary:syncedAt";
const OWNER_KEY = "vocabulary:owner";

/**
 * Whose copy this is.
 *
 * A shared or handed-on phone is the ordinary case, not the exotic one,
 * and a mirror is read *before* anything has been authenticated — that is
 * the whole point of it. Without an owner recorded alongside, signing out
 * and signing in as somebody else showed the previous person's words on
 * the way in, from disk, before any check could run.
 *
 * The mirror is cleared on sign-out as well. This is the second lock,
 * for the sign-out that never completed.
 */
async function mirrorOwner(): Promise<string | null> {
  const record = await readRecord<{ userId: string }>(STORES.kv, OWNER_KEY);
  return record?.userId ?? null;
}

/** Rows the server has confirmed, as of the last sync, for this reader. */
export async function readMirror(userId: string): Promise<VocabularyItem[]> {
  if (!userId || (await mirrorOwner()) !== userId) return [];

  const records = await readAll<MirrorRecord>(STORES.vocabulary);

  return records
    .map((record) => record.item)
    .filter(Boolean)
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
}

let mirrorWrites: Promise<void> = Promise.resolve();
function serializeMirror(action: () => Promise<void>): Promise<void> {
  const pending = mirrorWrites.then(action, action);
  mirrorWrites = pending.catch(() => undefined);
  return pending;
}

export function writeMirror(
  items: VocabularyItem[],
  userId: string,
): Promise<void> {
  return serializeMirror(async () => {
    await replaceAll(
      STORES.vocabulary,
      items.map((item) => ({ key: item.id, item })),
    );

    await writeRecord(STORES.kv, { key: OWNER_KEY, userId });

    await writeRecord(STORES.kv, {
      key: SYNCED_AT_KEY,
      at: new Date().toISOString(),
    });
  });
}

/**
 * Where the server has just said a word stands, in the copy as well.
 *
 * The copy is otherwise written only when the library is read, as the app
 * opens: a round done on the platform was dealt again in the tunnel.
 */
export function mirrorReview(id: string, update: ReviewUpdate): Promise<void> {
  return mirrorRows([{ id, ...update }]);
}

/** The same for several words at once: sorted ones are answered for together. */
export function mirrorRows(rows: readonly ({ id: string } & (ReviewUpdate | SortedReply))[]): Promise<void> {
  return serializeMirror(async () => {
    for (const row of rows) {
      const record = await readRecord<MirrorRecord>(STORES.vocabulary, row.id);
      if (record?.item) await writeRecord(STORES.vocabulary, { ...record, item: { ...record.item, ...row } });
    }
  });
}

/**
 * Removes every trace of this device's copy.
 *
 * Called on sign-out. The outbox goes too: a change made by someone who
 * has now left is not a change the next person's session should be made
 * to send, and the server would refuse it anyway under their own row
 * security — quietly, in the background, on a screen belonging to someone
 * who never made it.
 */
export function forgetMirror(): Promise<void> {
  return serializeMirror(async () => {
    await clearStore(STORES.vocabulary);
    await clearStore(STORES.outbox);
    await deleteRecord(STORES.kv, OWNER_KEY);
    await deleteRecord(STORES.kv, SYNCED_AT_KEY);

    announceOutboxChange();
  });
}
/* ---------- the outbox ---------- */

/**
 * The language half of a row, on its own.
 *
 * Separate from the content fields because correcting a language must not
 * touch the word: the two travel through different mutations, and a queued
 * correction replayed after a queued edit must not undo the edit.
 */
export type VocabularyLanguageFields = {
  word_language: LanguageCode;
  translation_language: LanguageCode;
  language_source: LanguageMetadataSource;
  language_confidence: number | null;
  needs_language_review: boolean;
  /**
   * The map, re-keyed to match. A correction that moved the headword from
   * `es` to `it` has to move the text with it, or the row goes on claiming
   * the word is the Spanish for itself. See relabelLanguage.
   */
  texts: ByLanguage;
  examples: ByLanguage;
};

export type PendingMutation =
  | { id?: number; kind: "insert"; at: string; item: VocabularyItem }
  | {
      id?: number;
      kind: "language";
      at: string;
      itemId: string;
      fields: VocabularyLanguageFields;
    }
  | {
      id?: number;
      kind: "status";
      at: string;
      itemId: string;
      status: VocabularyItem["status"];
    }
  | {
      id?: number;
      kind: "fields";
      at: string;
      itemId: string;
      fields: VocabularyEditFields;
    }
  | { id?: number; kind: "delete"; at: string; itemId: string }
  /**
   * A word sorted before it was ever asked, or taken back (`as` null). Always
   * put here first and sent a moment later, several together
   * (lib/review/saveSort.ts); `tomorrow` is when the reader's next day began.
   */
  | { id?: number; kind: "sort"; at: string; itemId: string; as: SortedAs | null; tomorrow: string }
  /**
   * A card answered with nobody to tell (Chi, 2026-12-29: 沒訊號也能複習).
   * `at` is when it was answered, and the word is scheduled from then however
   * late it is sent; `answerId` makes it one answer however often it is.
   */
  | {
      id?: number;
      kind: "review";
      at: string;
      itemId: string;
      grade: ReviewGrade;
      answerId: string;
      roundId?: string;
    }
  /** The round those answers belong to, opened on the server before them. */
  | { id?: number; kind: "round"; at: string; roundId: string; itemIds: string[] };

/** The word a change is about. A round is about several, and none of them changes. */
export function wordOf(mutation: NewMutation): string | null {
  switch (mutation.kind) {
    case "insert":
      return mutation.item.id;
    case "round":
      return null;
    default:
      return mutation.itemId;
  }
}

/*
 * Distributive, unlike a bare Omit.
 *
 * PendingMutation is a union, and Omit collapses a union to the properties
 * its members have in common — which here is `kind` and nothing else, so
 * every caller would be told `itemId` does not exist. Mapping over the
 * union one member at a time keeps each variant's own fields.
 */
type NewMutation<T = PendingMutation> = T extends PendingMutation
  ? Omit<T, "id" | "at">
  : never;

/* ---------- knowing when the queue changes ---------- */

const outboxListeners = new Set<() => void>();

/**
 * Told whenever something is added to or taken off the queue.
 *
 * The alternative was a four-second poll, which is a timer running for as
 * long as a reader is offline — the exact situation where a phone is also
 * short of battery — and a count that is up to four seconds out of date on
 * a screen the reader is watching while they save something.
 */
export function subscribeToOutbox(listener: () => void): () => void {
  outboxListeners.add(listener);
  return () => {
    outboxListeners.delete(listener);
  };
}

function announceOutboxChange() {
  for (const listener of outboxListeners) listener();
}

/** Whether it is kept: false where the browser gives the app nowhere to keep it. */
export async function queueMutation(
  mutation: NewMutation,
  at: string = new Date().toISOString(),
): Promise<boolean> {
  const kept = await appendRecord(STORES.outbox, { ...mutation, at });

  announceOutboxChange();
  return kept;
}

export async function readOutbox(): Promise<PendingMutation[]> {
  const queued = await readAll<PendingMutation>(STORES.outbox);

  // In the order they were made. Two edits to the same word have to land
  // the same way round on the server as they did on screen.
  return queued.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
}

export async function forgetMutation(...ids: number[]): Promise<void> {
  for (const id of ids) await deleteRecord(STORES.outbox, id);
  announceOutboxChange();
}

/**
 * Whether this failure means "nobody heard you" rather than "no".
 *
 * A Supabase error object carries a code and came from the server; a
 * thrown TypeError from fetch did not reach one. The second is the only
 * kind worth keeping for later.
 */
export function isUnreachable(error: unknown): boolean {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    // PostgREST surfaces its own transport failures under this code.
    return code === undefined || code === null || code === "";
  }

  return true;
}

/**
 * The mirror with everything the outbox has not delivered applied on top.
 *
 * This is what a screen should render offline. A word saved on a train is
 * in the list on the next screen, in the right place, with no hint that it
 * is waiting — because from the reader's side it is simply saved, and it
 * will be.
 */
export function applyPending(
  items: VocabularyItem[],
  pending: PendingMutation[],
): VocabularyItem[] {
  const byId = new Map(items.map((item) => [item.id, item]));

  for (const mutation of pending) {
    switch (mutation.kind) {
      case "insert":
        byId.set(mutation.item.id, mutation.item);
        break;

      case "status": {
        const item = byId.get(mutation.itemId);
        if (item) byId.set(item.id, { ...item, status: mutation.status });
        break;
      }

      case "fields": {
        const item = byId.get(mutation.itemId);
        if (item) byId.set(item.id, { ...item, ...mutation.fields });
        break;
      }

      case "language": {
        const item = byId.get(mutation.itemId);
        if (item) byId.set(item.id, { ...item, ...mutation.fields });
        break;
      }

      case "delete":
        byId.delete(mutation.itemId);
        break;

      case "review": {
        const item = byId.get(mutation.itemId);
        const at = Date.parse(mutation.at);
        // A row read while the answer was on its way has it already.
        if (item && !(Date.parse(item.last_reviewed_at ?? "") >= at)) {
          byId.set(item.id, { ...item, ...nextReview(item, mutation.grade, at) });
        }
        break;
      }

      case "sort": {
        const item = byId.get(mutation.itemId);
        if (item) byId.set(item.id, sortedRow(item, mutation.as, Date.parse(mutation.at), Date.parse(mutation.tomorrow)));
        break;
      }

      case "round":
        break;
    }
  }

  return [...byId.values()].sort((a, b) =>
    (b.created_at ?? "").localeCompare(a.created_at ?? ""),
  );
}

/**
 * A word saved with no connection, as a row that can stand in for a real one.
 *
 * The id is a real uuid rather than a placeholder to be swapped later:
 * everything that references a word — a collection, a review, an edit made
 * a minute afterwards — references it by id, and an id that changes when
 * the network returns is an id that was wrong everywhere it was written
 * down. The server accepts it as the primary key when the insert replays.
 */
export function draftVocabularyItem(
  payload: Partial<VocabularyItem> & { user_id: string },
): VocabularyItem {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    word: "",
    translation: "",
    texts: {},
    examples: {},
    category: "other",
    favorite: false,
    part_of_speech: null,
    example_sentence: null,
    translated_example: null,
    image_url: null,
    confidence: null,
    status: "new",
    created_at: now,
    updated_at: now,
    next_review_at: now,
    ...payload,
  } as VocabularyItem;
}

/* ---------- searching what is already here ---------- */

function normalise(text: string): string {
  return text.trim().toLowerCase();
}

/**
 * Finds a word among the ones already saved, in any language they are held in.
 *
 * The offline answer to "what does this mean". It cannot look up something
 * new — that needs a model, and a model needs a connection — but a reader
 * standing in front of a menu abroad is usually reaching for a word they
 * have met before, and this finds it without asking anyone.
 *
 * Exact matches first, then words that start with the query, then words
 * that contain it. A prefix match is almost always what was meant; a
 * contains match is a fallback that stops a long word from being
 * unfindable by its middle.
 */
export function searchLocal(
  items: VocabularyItem[],
  query: string,
): VocabularyItem[] {
  const needle = normalise(query);
  if (!needle) return [];

  const exact: VocabularyItem[] = [];
  const prefix: VocabularyItem[] = [];
  const contains: VocabularyItem[] = [];

  for (const item of items) {
    const texts = Object.values(item.texts ?? {}).map((value) =>
      normalise(String(value ?? "")),
    );

    const candidates = [
      ...texts,
      normalise(item.word ?? ""),
      normalise(item.translation ?? ""),
    ].filter(Boolean);

    if (candidates.some((text) => text === needle)) exact.push(item);
    else if (candidates.some((text) => text.startsWith(needle))) prefix.push(item);
    else if (candidates.some((text) => text.includes(needle))) contains.push(item);
  }

  return [...exact, ...prefix, ...contains];
}
