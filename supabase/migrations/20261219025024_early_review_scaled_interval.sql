-- Reviewing early no longer grows the interval in full (2026-12-18).
--
-- The 2026-12-17 audit (words #4, #3): the third and later "good" set the
-- next interval to the last one times the ease, however long ago the last
-- review was. The library's card book lets any card be graded at any time,
-- as do practice rounds and Word Yumi, so a word reviewed yesterday with a
-- six-day interval went to fifteen days on a second look today and to
-- thirty-seven on a third; two "good"s a minute apart took a new word from
-- one day to six. Chi chose to have early reviews count for how far along
-- the interval they come.
--
-- A pass before the word is due now grows the interval by that fraction of
-- what a review on time would add (none just after the last review, all of
-- it at the due date), never shrinking it, and counts as a step of the
-- schedule only from halfway along. A pass on time or late, a word's first
-- review and every "again" are as they were. Same signature: the page
-- calling it needs no change, and create or replace keeps its grants.

create or replace function private.early_review_interval(
  p_previous numeric,
  p_on_time numeric,
  p_progress numeric
)
returns numeric
language sql
immutable
set search_path to ''
as $$
  select greatest(
    p_previous,
    p_previous + (p_on_time - p_previous) * least(1, greatest(0, p_progress))
  );
$$;

revoke all on function private.early_review_interval(numeric, numeric, numeric) from public, anon;

create or replace function private.apply_review_result_atomic(p_vocabulary_item_id uuid, p_grade text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_user_id uuid;
  v_item public.vocabulary_items%rowtype;
  v_now timestamptz;
  v_quality integer;
  v_previous_ease numeric;
  v_previous_repetitions integer;
  v_previous_interval numeric;
  v_review_count integer;
  v_correct_count integer;
  v_lapses integer;
  v_ease numeric;
  v_repetitions integer;
  v_interval_days numeric;
  v_grade_multiplier numeric := 1;
  v_accuracy numeric;
  v_retention_score integer;
  v_status text;
  v_next_review_at timestamptz;
  v_early boolean;
  v_progress numeric := 1;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception using
      errcode = '42501',
      message = 'Authentication is required to save a review.';
  end if;

  if p_vocabulary_item_id is null then
    raise exception using
      errcode = '22023',
      message = 'A vocabulary item is required.';
  end if;

  v_quality := case p_grade
    when 'again' then 1
    when 'hard' then 3
    when 'good' then 4
    when 'easy' then 5
    else null
  end;

  if v_quality is null then
    raise exception using
      errcode = '22023',
      message = 'Review grade must be again, hard, good, or easy.';
  end if;

  -- SECURITY DEFINER is confined to the private schema and every access is
  -- still scoped to auth.uid(). A missing row and somebody else's row share
  -- the same response, so this check does not become an ownership oracle.
  select item.*
  into v_item
  from public.vocabulary_items as item
  where item.id = p_vocabulary_item_id
    and item.user_id = v_user_id
  for update;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'Vocabulary item not found.';
  end if;

  -- Take the timestamp after acquiring the row lock. If another review was
  -- ahead of this one, the second result cannot move last_reviewed_at back to
  -- the time at which it began waiting.
  v_now := pg_catalog.clock_timestamp();

  v_previous_ease := least(
    3.2,
    greatest(1.3, coalesce(v_item.review_ease, 2.5))
  );
  v_previous_repetitions := greatest(
    0,
    coalesce(v_item.review_repetitions, 0)
  );
  v_previous_interval := greatest(
    0,
    coalesce(v_item.review_interval, 0)
  );
  v_review_count := greatest(0, coalesce(v_item.review_count, 0)) + 1;
  v_correct_count := greatest(0, coalesce(v_item.correct_count, 0))
    + case when v_quality >= 3 then 1 else 0 end;
  v_lapses := greatest(0, coalesce(v_item.review_lapses, 0))
    + case when v_quality < 3 then 1 else 0 end;

  -- Before its due date, and how far along the interval it is.
  v_early := v_item.last_reviewed_at is not null
    and v_item.next_review_at is not null
    and v_now < v_item.next_review_at
    and v_previous_interval > 0;

  if v_early then
    v_progress := least(
      1,
      greatest(
        0,
        extract(epoch from (v_now - v_item.last_reviewed_at)) / 86400 / v_previous_interval
      )
    );
  end if;

  v_ease := v_previous_ease;
  v_repetitions := v_previous_repetitions;

  if v_quality < 3 then
    v_repetitions := 0;
    v_interval_days := 10::numeric / 1440;
    v_ease := greatest(1.3, v_previous_ease - 0.2);
  else
    v_repetitions := v_previous_repetitions + 1;
    v_ease := least(
      3.2,
      greatest(
        1.3,
        v_previous_ease
          + 0.1
          - (5 - v_quality) * (0.08 + (5 - v_quality) * 0.02)
      )
    );

    if v_repetitions = 1 then
      v_interval_days := case when p_grade = 'easy' then 4 else 1 end;
    elsif v_repetitions = 2 then
      v_interval_days := case when p_grade = 'hard' then 3 else 6 end;
    else
      v_grade_multiplier := case p_grade
        when 'hard' then 0.8
        when 'easy' then 1.3
        else 1
      end;
      v_interval_days := greatest(
        1,
        v_previous_interval * v_ease * v_grade_multiplier
      );
    end if;

    -- Early: only the part of the growth the time since the last review
    -- has earned, and not a step of the schedule before halfway.
    if v_early then
      v_interval_days := private.early_review_interval(
        v_previous_interval,
        v_interval_days,
        v_progress
      );
      if v_progress < 0.5 then
        v_repetitions := v_previous_repetitions;
      end if;
    end if;
  end if;

  -- Interval is persisted to three decimal places, ease to two, and
  -- retention is based on the rounded interval.
  v_interval_days := pg_catalog.round(v_interval_days, 3);
  v_ease := pg_catalog.round(v_ease, 2);
  v_accuracy := v_correct_count::numeric / v_review_count;
  v_retention_score := pg_catalog.round(
    greatest(
      0,
      least(
        100,
        v_accuracy * 75 + least(v_interval_days, 30) / 30 * 25
      )
    )
  )::integer;
  v_status := case
    when v_repetitions >= 5 and v_interval_days >= 21 then 'mastered'
    else 'learning'
  end;
  v_next_review_at := v_now + v_interval_days * interval '1 day';

  update public.vocabulary_items
  set
    status = v_status,
    next_review_at = v_next_review_at,
    last_reviewed_at = v_now,
    review_interval = v_interval_days,
    review_ease = v_ease,
    review_count = v_review_count,
    correct_count = v_correct_count,
    review_repetitions = v_repetitions,
    review_lapses = v_lapses,
    retention_score = v_retention_score,
    updated_at = v_now
  where id = p_vocabulary_item_id
    and user_id = v_user_id;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'Vocabulary item not found.';
  end if;

  insert into public.review_events (
    user_id,
    vocabulary_item_id,
    grade,
    interval_days,
    ease_factor,
    response_time_ms,
    created_at
  ) values (
    v_user_id,
    p_vocabulary_item_id,
    p_grade,
    v_interval_days,
    v_ease,
    null,
    v_now
  );

  return pg_catalog.jsonb_build_object(
    'status', v_status,
    'next_review_at', v_next_review_at,
    'last_reviewed_at', v_now,
    'review_interval', v_interval_days,
    'review_ease', v_ease,
    'review_count', v_review_count,
    'correct_count', v_correct_count,
    'review_repetitions', v_repetitions,
    'review_lapses', v_lapses,
    'retention_score', v_retention_score
  );
end;
$function$;
