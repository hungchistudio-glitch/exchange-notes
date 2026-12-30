-- An answer given with no signal, sent when there is one (Chi, 2026-12-29:
-- 沒訊號也能複習，答案先存在手機裡，有訊號再送出).
--
-- The review page opened with no signal and had no words, and an answer that
-- could not be sent was refused. The words are on the phone now, and so are
-- the answers until they can go (lib/offline/). What the database adds:
--
--   - Every answer has an id of its own, made on the phone; it is the id of
--     its row in review_events. Sent a second time, because the first reply
--     was lost on the way, it counts once.
--   - One sent late says when it was given, and the word's schedule and its
--     row are of that moment (never later than now, nor over 30 days ago).
--   - Given before the answer the word last had (the reader has two phones),
--     it is overtaken, and the word stands as it is.
--   - It is paid the day it arrives, as every answer is: three a word a day,
--     at most 333 a day.
--   - A round no one could open, because a word in it was deleted meanwhile,
--     is no round: its answers count without it.
--   - The word keeps what it was last answered with. The weak-spot radar has
--     read it from vocabulary_items.last_review_grade since it was made
--     (lib/review/weakSpots.ts), and nothing wrote it, so a word answered
--     "hard" never counted. *_last_answer_known.sql fills in the older ones.
--
-- Additive: a new function for the page, over two of the old ones given two
-- more arguments. The two as they were call those with nothing in them, and
-- answer as before, so the page live now and the games are untouched. It goes
-- in BEFORE the merge: the new page saves every answer through
-- save_review_answer. Written from production's own functions (md5 of their
-- sources): apply_review_result_atomic 17c182ec5d4b556fc62c3e4f96056b14,
-- grade_yumi_review_round a3318eac3741865293f82c1d9fbc3702.
-- Checked by supabase/tests/late_reviews.sql, which rolls back.

-- As it was (20261228130000_review_pays.sql), but for whose answer it is,
-- when it was given, and that the word keeps it.
create or replace function private.apply_review_result_atomic(
  p_vocabulary_item_id uuid,
  p_grade text,
  p_answer_id uuid,
  p_answered_at timestamptz
)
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
  v_energy integer;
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

  -- Every credit to this reader waits here for the one before it, so two
  -- answers cannot both read the same "left today"; and before the word, as
  -- a game's last guess takes the two, so neither waits for the other for ever.
  insert into public.yumi_wardrobe(user_id) values (v_user_id) on conflict (user_id) do nothing;
  perform 1 from public.yumi_wardrobe as wardrobe where wardrobe.user_id = v_user_id for update;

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
  -- Sent late: from when it was given. A phone's clock can be wrong, so never
  -- later than now, nor more than thirty days ago.
  if p_answered_at is not null then
    v_now := least(v_now, greatest(p_answered_at, v_now - interval '30 days'));
  end if;

  -- Counted already, its reply lost on the way; or given before the answer
  -- the word last had, on another phone: the word stands as it is.
  if exists (
      select 1 from public.review_events as event
      where event.id = p_answer_id and event.user_id = v_user_id
    ) or (p_answered_at is not null and v_item.last_reviewed_at >= v_now) then
    return pg_catalog.jsonb_build_object(
      'status', v_item.status,
      'next_review_at', v_item.next_review_at,
      'last_reviewed_at', v_item.last_reviewed_at,
      'review_interval', v_item.review_interval,
      'review_ease', v_item.review_ease,
      'review_count', v_item.review_count,
      'correct_count', v_item.correct_count,
      'review_repetitions', v_item.review_repetitions,
      'review_lapses', v_item.review_lapses,
      'retention_score', v_item.retention_score,
      'last_review_grade', v_item.last_review_grade,
      'energy', null
    );
  end if;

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
    last_review_grade = p_grade,
    updated_at = pg_catalog.clock_timestamp()
  where id = p_vocabulary_item_id
    and user_id = v_user_id;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'Vocabulary item not found.';
  end if;

  insert into public.review_events (
    id,
    user_id,
    vocabulary_item_id,
    grade,
    interval_days,
    ease_factor,
    response_time_ms,
    created_at
  ) values (
    coalesce(p_answer_id, pg_catalog.gen_random_uuid()),
    v_user_id,
    p_vocabulary_item_id,
    p_grade,
    v_interval_days,
    v_ease,
    null,
    v_now
  );

  -- A review is never lost for what it pays.
  begin
    v_energy := private.credit_review_answer(v_user_id, p_vocabulary_item_id);
  exception when others then
    raise warning 'No energy for a review: %', sqlerrm;
  end;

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
    'retention_score', v_retention_score,
    'last_review_grade', p_grade,
    'energy', v_energy
  );
end;
$function$;
revoke all on function private.apply_review_result_atomic(uuid, text, uuid, timestamptz) from public, anon, authenticated;

-- The games' way in, and the older page's: an answer given now.
create or replace function private.apply_review_result_atomic(p_vocabulary_item_id uuid, p_grade text)
 returns jsonb
 language sql
 volatile security definer
 set search_path to ''
as $$
 select private.apply_review_result_atomic(p_vocabulary_item_id, p_grade, null::uuid, null::timestamptz);
$$;

create or replace function private.grade_yumi_review_round(p_round_id uuid,p_item_id uuid,p_grade text,p_answer_id uuid,p_answered_at timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); cached jsonb; v_result jsonb; v_words integer; v_bonus integer; v_day date;
begin
 if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform 1 from private.yumi_review_rounds where id=p_round_id and user_id=uid for update;
 if not found then raise exception 'Round unavailable' using errcode='42501'; end if;
 select c.result into cached from private.yumi_review_round_cards c where round_id=p_round_id and item_id=p_item_id;
 if not found then raise exception 'Word outside this round' using errcode='42501'; end if;
 if cached is not null then return cached; end if;
 v_result:=private.apply_review_result_atomic(p_item_id,p_grade,p_answer_id,p_answered_at);
 update private.yumi_review_round_cards set grade=p_grade,result=v_result where round_id=p_round_id and item_id=p_item_id;
 if not exists(select 1 from private.yumi_review_round_cards where round_id=p_round_id and grade is null) then
  update private.yumi_review_rounds set completed_at=clock_timestamp() where id=p_round_id;
  -- Three more for every three words it paid for, within the day's 333. The
  -- wardrobe row is locked already, by the answer just saved.
  select count(*) into v_words from private.yumi_review_round_cards c
  where c.round_id=p_round_id and coalesce((c.result->>'energy')::integer,0)>0;
  v_day:=public.ai_quota_local_day(uid);
  v_bonus:=least(v_words/3*3,greatest(0,333-private.review_earned(uid,v_day)));
  if v_bonus>0 then
   insert into public.yumi_energy_ledger(user_id,kind,amount,source_key)
   values(uid,'review',v_bonus,'round:'||v_day||':'||p_round_id) on conflict do nothing;
  end if;
  v_result:=v_result||jsonb_build_object('bonus',v_bonus);
  update private.yumi_review_round_cards set result=v_result where round_id=p_round_id and item_id=p_item_id;
 end if;
 return v_result;
end;
$$;
revoke all on function private.grade_yumi_review_round(uuid,uuid,text,uuid,timestamptz) from public, anon, authenticated;

create or replace function private.grade_yumi_review_round(p_round_id uuid,p_item_id uuid,p_grade text) returns jsonb
language sql volatile security definer set search_path = '' as $$
 select private.grade_yumi_review_round(p_round_id,p_item_id,p_grade,null::uuid,null::timestamptz);
$$;

-- One answer: in its round when there is one, now or late.
create or replace function private.save_review_answer(
 p_item_id uuid, p_grade text, p_answer_id uuid, p_answered_at timestamptz, p_round_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
 if p_answer_id is null then
  raise exception using errcode = '22023', message = 'An answer needs an id of its own.';
 end if;
 if exists (
  select 1 from private.yumi_review_rounds r
  join private.yumi_review_round_cards c on c.round_id = r.id
  where r.id = p_round_id and r.user_id = auth.uid() and c.item_id = p_item_id) then
  return private.grade_yumi_review_round(p_round_id, p_item_id, p_grade, p_answer_id, p_answered_at);
 end if;
 return private.apply_review_result_atomic(p_item_id, p_grade, p_answer_id, p_answered_at);
end;
$$;

create or replace function public.save_review_answer(
 p_item_id uuid, p_grade text, p_answer_id uuid, p_answered_at timestamptz default null, p_round_id uuid default null) returns jsonb
language sql volatile security invoker set search_path = '' as $$
 select private.save_review_answer(p_item_id, p_grade, p_answer_id, p_answered_at, p_round_id);
$$;

revoke all on function private.save_review_answer(uuid, text, uuid, timestamptz, uuid),
 public.save_review_answer(uuid, text, uuid, timestamptz, uuid) from public, anon, authenticated;
grant execute on function private.save_review_answer(uuid, text, uuid, timestamptz, uuid),
 public.save_review_answer(uuid, text, uuid, timestamptz, uuid) to authenticated;
