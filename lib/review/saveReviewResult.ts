import { createClient } from "@/lib/supabase/client";
import type { ReviewGrade, ReviewUpdate } from "@/lib/review/sm2";
import { noteFirstAnswer } from "@/lib/review/today";
import { refreshEnergyRewards } from "@/lib/shop/energy";

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0;
}

function isReviewUpdate(value: unknown): value is ReviewUpdate {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const update = value as Record<string, unknown>;
  const nextReviewAt = update.next_review_at;
  const lastReviewedAt = update.last_reviewed_at;

  return (
    (update.status === "learning" || update.status === "mastered")
    && typeof nextReviewAt === "string"
    && Number.isFinite(Date.parse(nextReviewAt))
    && typeof lastReviewedAt === "string"
    && Number.isFinite(Date.parse(lastReviewedAt))
    && isFiniteNumber(update.review_interval)
    && update.review_interval >= 0
    && isFiniteNumber(update.review_ease)
    && update.review_ease >= 1.3
    && update.review_ease <= 3.2
    && isNonNegativeInteger(update.review_count)
    && isNonNegativeInteger(update.correct_count)
    && update.correct_count <= update.review_count
    && isNonNegativeInteger(update.review_repetitions)
    && isNonNegativeInteger(update.review_lapses)
    && isNonNegativeInteger(update.retention_score)
    && update.retention_score <= 100
  );
}

/** A card answered: its new schedule, and what the answer paid (Chi, 2026-12-28: 每答一個字都有能量，忘記也有). */
export type GradedCard = {
  update: ReviewUpdate;
  /** Three, or fewer; 0 once the day's 333 are full; null for a word answered already today. Undefined if the database did not say. */
  energy?: number | null;
  /** On a round's last card: what the whole of it adds. */
  bonus?: number;
};

export async function saveReviewResult(
  id: string,
  grade: ReviewGrade,
  roundId?: string,
): Promise<ReviewUpdate> {
  return (await gradeCard(id, grade, roundId)).update;
}

export async function gradeCard(
  id: string,
  grade: ReviewGrade,
  roundId?: string,
): Promise<GradedCard> {
  const supabase = createClient();

  /*
   * Reading the row, calculating SM-2, updating it, and recording the event
   * happen behind this one call. The database locks the owned vocabulary row
   * first, so concurrent tabs calculate in sequence instead of overwriting
   * each other, and an event failure rolls the schedule update back too.
   */
  const { data, error } = roundId
    // Inside a review round, the same save, recorded against the round: the
    // round adds its own once every card in it has been answered.
    ? await supabase.rpc("grade_yumi_review_round", {
      p_round_id: roundId,
      p_item_id: id,
      p_grade: grade,
    })
    : await supabase.rpc("save_review_result_atomic", {
      p_vocabulary_item_id: id,
      p_grade: grade,
    });

  if (error) throw error;

  if (!isReviewUpdate(data)) {
    throw new Error("Review save returned an invalid result.");
  }

  // A new word met: it counts towards the day's new ones (lib/review/today.ts).
  if (data.review_count === 1) noteFirstAnswer(id);
  refreshEnergyRewards();
  // The schedule alone goes into the library's rows, without what it paid.
  const { energy, bonus, ...update } = data as ReviewUpdate & { energy?: unknown; bonus?: unknown };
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
 * Retrying with the same id is harmless.
 */
export async function beginReviewRound(ids: string[], roundId: string): Promise<void> {
  const { error } = await createClient().rpc("begin_yumi_review_round", {
    p_round_id: roundId,
    p_item_ids: ids,
  });
  if (error) throw error;
}
