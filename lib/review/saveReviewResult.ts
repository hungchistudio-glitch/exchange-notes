import { createClient } from "@/lib/supabase/client";
import { isOnline, isWeakSignal, reportNetworkFailure, reportNetworkSuccess, reportSlowNetwork, SLOW_NETWORK_MS } from "@/hooks/useOnline";
import { flushOutbox, hasSession, isTerminal } from "@/lib/offline/sync";
import { isUnreachable, mirrorReview, queueMutation, readOutbox, wordOf } from "@/lib/offline/vocabulary";
import { nextReview, type Scheduled } from "@/lib/review/schedule";
import { isNonNegativeInteger, isReviewUpdate, scheduleIn, type ReviewGrade, type ReviewUpdate } from "@/lib/review/sm2";
import { noteFirstAnswer } from "@/lib/review/today";
import { refreshEnergyRewards } from "@/lib/shop/energy";

/* =========================================================
   Saving an answer, with or without a signal (Chi, 2026-12-29: 沒訊號也能複習)

   The database works out when the word comes back, and answers. Where nobody
   answers, or not within five seconds, or answers given before this one are
   still waiting, this one is kept on the phone with the time it was given,
   its new place worked out here (lib/review/schedule.ts), and the reader goes
   on to the next card; it is sent as soon as there is a signal
   (lib/offline/sync.ts).

   Giving up on a request that may yet land is safe because an answer has an
   id of its own, made here, and the database counts an id once
   (supabase/migrations/*_late_reviews.sql).

   What it pays is the database's to say, so a kept answer says nothing of
   it: the reward card tells it once it has been sent.
   ========================================================= */

/** A card answered: its new schedule, and what the answer paid (Chi, 2026-12-28: 每答一個字都有能量，忘記也有). */
export type GradedCard = {
  update: ReviewUpdate;
  /** Three, or fewer; 0 once the day's 333 are full; null for a word answered already today. Undefined if the database did not say. */
  energy?: number | null;
  /** On a round's last card: what the whole of it adds. */
  bonus?: number;
};

/** The word answered, with its place in the schedule as the reader has it. */
export type AnsweredWord = { id: string } & Scheduled;

type Reply = { data: unknown; error: { code?: string; message?: string } | null; status?: number };

/** What the database says, or null where nobody answered: no signal, too slow a one, or a server in trouble. */
async function ask(name: string, given: Record<string, unknown>): Promise<Reply | null> {
  const supabase = createClient();
  // Without a session (its token would not refresh) the question goes out as nobody's, and is refused.
  const request = hasSession(supabase).then((known): PromiseLike<Reply> | Reply =>
    known ? supabase.rpc(name, given) : { data: null, error: {} });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"late">((resolve) => { timer = setTimeout(() => resolve("late"), SLOW_NETWORK_MS); });
  let reply: Reply | "late";
  try {
    reply = await Promise.race([request, late]);
  } catch {
    reply = { data: null, error: {} };
  } finally {
    clearTimeout(timer);
  }
  if (reply === "late") {
    reportSlowNetwork();
    return null;
  }
  if (reply.error && isUnreachable(reply.error)) {
    reportNetworkFailure();
    return null;
  }
  reportNetworkSuccess();
  // Asked and heard, by a database that is down or overrun: that is not a "no" either.
  return reply.error && !isTerminal(reply.error) && (reply.status ?? 0) >= 500 ? null : reply;
}

/** Whether to keep it without asking: no signal worth waiting on, or something about these words is waiting to go first. */
async function goesInLine(ids: readonly string[]): Promise<boolean> {
  if (!isOnline() || isWeakSignal()) return true;
  const waiting = await readOutbox().catch(() => []);
  return waiting.some((owed) => owed.kind === "review" || owed.kind === "round" || ids.includes(wordOf(owed) ?? ""));
}

/** Tries the queue again, in its own time. The browser's word that it is offline is taken; the app's own guess is not. */
function sendWaiting() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  void flushOutbox().catch(() => undefined);
}

export async function saveReviewResult(
  word: AnsweredWord,
  grade: ReviewGrade,
  roundId?: string,
): Promise<ReviewUpdate> {
  return (await gradeCard(word, grade, roundId)).update;
}

export async function gradeCard(
  word: AnsweredWord,
  grade: ReviewGrade,
  roundId?: string,
): Promise<GradedCard> {
  const at = new Date().toISOString();
  const answerId = crypto.randomUUID();

  /*
   * Reading the row, calculating SM-2, updating it, and recording the event
   * happen behind this one call. The database locks the owned vocabulary row
   * first, so concurrent tabs calculate in sequence instead of overwriting
   * each other, and an event failure rolls the schedule update back too.
   * Inside a round it is recorded against the round, which adds its own once
   * every card in it has been answered.
   */
  const reply = (await goesInLine([word.id]))
    ? null
    : await ask("save_review_answer", {
        p_item_id: word.id,
        p_grade: grade,
        p_answer_id: answerId,
        p_round_id: roundId ?? null,
      });

  if (!reply) {
    await queueMutation({ kind: "review", itemId: word.id, grade, answerId, ...(roundId ? { roundId } : {}) }, at);
    sendWaiting();
    const update = nextReview(word, grade, Date.parse(at));
    if (update.review_count === 1) noteFirstAnswer(word.id);
    return { update };
  }

  if (reply.error) throw reply.error;

  const { data } = reply;
  if (!isReviewUpdate(data)) {
    throw new Error("Review save returned an invalid result.");
  }

  // A new word met: it counts towards the day's new ones (lib/review/today.ts).
  if (data.review_count === 1) noteFirstAnswer(word.id);
  refreshEnergyRewards();
  const update = scheduleIn(data);
  void mirrorReview(word.id, update).catch(() => undefined);
  const { energy, bonus } = data as { energy?: unknown; bonus?: unknown };
  return {
    update,
    ...(energy === null || isNonNegativeInteger(energy) ? { energy } : {}),
    ...(isNonNegativeInteger(bonus) ? { bonus } : {}),
  };
}

/**
 * Opens a review round on the server: the cards it holds are fixed here,
 * and once every one of them has been answered, whatever was forgotten, the
 * round adds three energy cookies for every three words it paid for (Chi,
 * 2026-12-28; until then it paid three, and only with no card forgotten).
 * Retrying with the same id is harmless, and so is opening it late: with no
 * signal it waits in line, ahead of its answers.
 */
export async function beginReviewRound(ids: string[], roundId: string): Promise<void> {
  const reply = (await goesInLine(ids))
    ? null
    : await ask("begin_yumi_review_round", { p_round_id: roundId, p_item_ids: ids });
  if (!reply) {
    await queueMutation({ kind: "round", roundId, itemIds: ids });
    sendWaiting();
    return;
  }
  if (reply.error) throw reply.error;
}
