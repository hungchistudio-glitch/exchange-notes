"use client";

import {
  forgetMutation,
  isUnreachable,
  mirrorReview,
  mirrorRows,
  readOutbox,
  type PendingMutation,
} from "@/lib/offline/vocabulary";
import { reportNetworkFailure, reportNetworkSuccess } from "@/hooks/useOnline";
import { sortedReplies } from "@/lib/review/quickSort";
import { isReviewUpdate, scheduleIn } from "@/lib/review/sm2";
import { refreshEnergyRewards } from "@/lib/shop/energy";
import { createClient } from "@/lib/supabase/client";

/* =========================================================
   Telling the server what happened while it was away

   The outbox is replayed in order, and each entry is dropped only once the
   server has taken it. Anything still there when the app closes is still
   there when it opens.

   Two kinds of failure, and they must not be treated the same. A request
   that never reached anyone — no signal, again — leaves the entry alone
   and stops the run; there is nothing wrong with it and it will go through
   later. A request the server actively rejected will be rejected the same
   way forever, and an outbox that retries it every thirty seconds for the
   rest of the reader's life is a queue that never drains and a battery
   that never rests. Those are dropped, loudly.
   ========================================================= */

/**
 * Errors that mean "the server heard you and said no".
 *
 * Postgres codes, not HTTP: PostgREST reports a duplicate key or a failed
 * check constraint through the body rather than the status. Replaying any
 * of these produces the same answer, so they are terminal.
 */
const TERMINAL_CODES = new Set([
  "23505", // unique violation — the row is already there, which is success
  "23514", // check violation
  "23503", // foreign key violation — the thing it referenced is gone
  "22P02", // invalid text representation
  "42501", // insufficient privilege
  "22023", // invalid parameter value — a round whose cards are not the same
  "P0002", // no data found — the word was deleted meanwhile
]);

type SupabaseError = { code?: string; message?: string } | null;

export function isTerminal(error: SupabaseError): boolean {
  return Boolean(error?.code && TERMINAL_CODES.has(error.code));
}

/**
 * Whether there is anyone to send as.
 *
 * On a signal that comes and goes the token can fail to refresh and the very
 * next request get through; the client then asks as nobody, and the database
 * refuses each change with 42501, which above is a "no" for good. A reader's
 * offline work was thrown away because of a refresh.
 */
export async function hasSession(supabase: ReturnType<typeof createClient>): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

type PendingSort = Extract<PendingMutation, { kind: "sort" }>;

/** As many sorted words as go in one request; the database takes two hundred. */
const SORTS_AT_ONCE = 100;

/** The sorts waiting one after another from here. A hundred words sorted in a tunnel are one request, not a hundred. */
function sortsFrom(pending: readonly PendingMutation[], index: number): PendingSort[] {
  const sorts: PendingSort[] = [];
  for (const each of pending.slice(index, index + SORTS_AT_ONCE)) {
    if (each.kind !== "sort") break;
    sorts.push(each);
  }
  return sorts;
}

async function sendSorts(
  supabase: ReturnType<typeof createClient>,
  sorts: readonly PendingSort[],
): Promise<SupabaseError> {
  const { data, error } = await supabase.rpc("sort_words", {
    p_sorts: sorts.map(({ itemId, as, at, tomorrow }) => ({ id: itemId, as, at, tomorrow })),
  });
  // Before they leave the queue, which until now has been saying so for them.
  if (!error) await mirrorRows(sortedReplies(data));

  return error;
}

async function send(
  supabase: ReturnType<typeof createClient>,
  mutation: PendingMutation,
): Promise<SupabaseError> {
  switch (mutation.kind) {
    case "insert": {
      const { item } = mutation;

      const { error } = await supabase.from("vocabulary_items").insert({
        // The id travels with it. Everything written while offline that
        // refers to this word refers to this id, so the server has to
        // accept the one the device already used rather than mint its own.
        id: item.id,
        user_id: item.user_id,
        word: item.word,
        translation: item.translation,
        texts: item.texts,
        examples: item.examples,
        word_language: item.word_language,
        translation_language: item.translation_language,
        language: item.word_language,
        /*
         * The provenance travels with the row. A word saved on a train was
         * decided about on the train — replaying it a day later must not
         * re-derive its languages from whatever the reader is studying by
         * then, which is the whole failure this metadata exists to prevent.
         */
        language_source: item.language_source,
        language_confidence: item.language_confidence,
        language_pair_at_creation: item.language_pair_at_creation,
        needs_language_review: item.needs_language_review,
        image_url: item.image_url,
        /*
         * The picture travels with the row for the same reason the
         * provenance does. A word captured on a plane, queued, and replayed
         * on landing must arrive with the card image it was saved with —
         * the assets were already uploaded before the insert was queued, so
         * the paths are real by the time this runs.
         */
        media: item.media ?? null,
        part_of_speech: item.part_of_speech,
        example_sentence: item.example_sentence,
        translated_example: item.translated_example,
        category: item.category,
        confidence: item.confidence,
        status: item.status,
        created_at: item.created_at,
        // Old outbox entries predate the review field. Their creation time is
        // the least surprising first due date; mutation.at is the fallback
        // for a very old partial draft.
        next_review_at:
          item.next_review_at ?? item.created_at ?? mutation.at,
      });

      return error;
    }

    case "status": {
      const { error } = await supabase
        .from("vocabulary_items")
        .update({ status: mutation.status, updated_at: mutation.at })
        .eq("id", mutation.itemId);

      return error;
    }

    case "fields": {
      const { error } = await supabase
        .from("vocabulary_items")
        .update({ ...mutation.fields, updated_at: mutation.at })
        .eq("id", mutation.itemId);

      return error;
    }

    case "language": {
      const { error } = await supabase
        .from("vocabulary_items")
        .update({
          ...mutation.fields,
          // Kept in step with word_language: the deprecated column is NOT
          // NULL and still means "the language of `word`".
          language: mutation.fields.word_language,
          updated_at: mutation.at,
        })
        .eq("id", mutation.itemId);

      return error;
    }

    case "delete": {
      const { error } = await supabase
        .from("vocabulary_items")
        .delete()
        .eq("id", mutation.itemId);

      return error;
    }

    case "sort":
      return sendSorts(supabase, [mutation]);

    case "round": {
      const { error } = await supabase.rpc("begin_yumi_review_round", {
        p_round_id: mutation.roundId,
        p_item_ids: mutation.itemIds,
      });

      return error;
    }

    case "review": {
      const { data, error } = await supabase.rpc("save_review_answer", {
        p_item_id: mutation.itemId,
        p_grade: mutation.grade,
        p_answer_id: mutation.answerId,
        // Scheduled from when it was given, not from when it got through.
        p_answered_at: mutation.at,
        p_round_id: mutation.roundId ?? null,
      });
      // Before it leaves the queue, which until now has been saying so for it.
      if (isReviewUpdate(data)) await mirrorReview(mutation.itemId, scheduleIn(data));

      return error;
    }
  }
}

export type FlushResult = {
  sent: number;
  dropped: number;
  remaining: number;
};

/**
 * Sends everything the outbox is holding, oldest first.
 *
 * Stops at the first entry that could not be delivered rather than
 * skipping past it: the queue is ordered because the changes were, and
 * sending the fourth edit to a word before the second is how a reader ends
 * up with a value they never chose.
 */
/*
 * The run in progress, if there is one.
 *
 * Two things start a flush — the app mounting, and the `online` event — and
 * the ordinary case is both at once: a reader opens the app as the signal
 * comes back. Nothing stopped them overlapping, so each held its own copy of
 * the outbox, read before the other had emptied it, and every queued change
 * was sent to the server twice. Duplicate inserts then came back as 23505,
 * which this module correctly treats as terminal — so a completely normal
 * reconnection logged "Dropped an offline change the server refused" and
 * counted work as discarded that had in fact been done. Both runs also
 * reported having sent everything, so the caller re-read the whole library
 * twice.
 *
 * Sharing the promise rather than dropping the second call: a caller that
 * asks for a flush is entitled to know when the outbox is empty, and the
 * answer to "is it flushed yet" is the same answer for both of them.
 */
let inFlight: Promise<FlushResult> | null = null;
/** Whether this run has sent anything that may have paid: a sorted word does not. */
let mayHavePaid = false;

/*
 * What did not go is tried again in a while, for as long as something is
 * waiting and the browser says there is a network. With none at all it says
 * when it is back (VocabularyContext); a network that is there and does not
 * answer never says anything.
 */
export const TRY_AGAIN_MS = 30_000;
let again: ReturnType<typeof setTimeout> | null = null;

function tryAgainLater() {
  if (again) return;
  again = setTimeout(() => {
    again = null;
    if (navigator.onLine !== false) void flushOutbox().catch(() => undefined);
  }, TRY_AGAIN_MS);
}

export function flushOutbox(): Promise<FlushResult> {
  inFlight ??= drainOutbox()
    .then(result => {
      // Words saved and cards answered offline earn their cookies as they reach the server.
      if (mayHavePaid) refreshEnergyRewards();
      mayHavePaid = false;
      if (result.remaining > 0) tryAgainLater();
      return result;
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

/*
 * Keeps going until there is nothing left, or nothing more will go.
 *
 * One pass reads the outbox once, so a word saved while that pass was in the
 * air is not in the copy it is working from — and with callers now sharing a
 * single run, that word would have waited for the next mount or the next
 * `online` event, which can be a long time on a device that is simply staying
 * online. The extra pass is free when there is nothing new: it is one indexed
 * read that comes back empty.
 *
 * Each pass either sends at least one entry or reports what it stopped on, so
 * this cannot spin.
 */
async function drainOutbox(): Promise<FlushResult> {
  let sent = 0;
  let dropped = 0;

  for (;;) {
    const pass = await runFlush();

    sent += pass.sent;
    dropped += pass.dropped;

    // Stopped on something undeliverable — no signal. Nothing behind it will
    // go through either, so report and leave the queue alone.
    if (pass.remaining > 0) return { sent, dropped, remaining: pass.remaining };

    const arrivedMeanwhile = await readOutbox();
    if (arrivedMeanwhile.length === 0) return { sent, dropped, remaining: 0 };
  }
}

async function runFlush(): Promise<FlushResult> {
  const pending = await readOutbox();

  if (pending.length === 0) {
    return { sent: 0, dropped: 0, remaining: 0 };
  }

  const supabase = createClient();

  let sent = 0;
  let dropped = 0;

  for (let index = 0; index < pending.length; ) {
    const mutation = pending[index];
    const sorts = sortsFrom(pending, index);
    const together: readonly PendingMutation[] = sorts.length > 0 ? sorts : [mutation];
    let error: SupabaseError;

    try {
      if (!(await hasSession(supabase))) {
        return { sent, dropped, remaining: pending.length - index };
      }
      error = sorts.length > 0 ? await sendSorts(supabase, sorts) : await send(supabase, mutation);
    } catch {
      error = {};
    }

    /* Never reached anyone. Leave it, and let the reader know why the screen
       still says there is something waiting. supabase-js does not throw for
       this: it answers with an error that has no code, which was taken for
       the server's until 2026-12-29 and counted as the network being back. */
    if (error && isUnreachable(error)) {
      reportNetworkFailure();
      return { sent, dropped, remaining: pending.length - index };
    }

    reportNetworkSuccess();

    if (error && !isTerminal(error)) {
      return { sent, dropped, remaining: pending.length - index };
    }

    if (error) {
      console.error(
        `Dropped an offline change the server refused (${error.code}):`,
        error.message,
      );
      dropped += together.length;
    } else {
      sent += together.length;
      if (mutation.kind !== "sort") mayHavePaid = true;
    }

    await forgetMutation(...together.flatMap(({ id }) => (typeof id === "number" ? [id] : [])));
    index += together.length;
  }

  return { sent, dropped, remaining: 0 };
}
