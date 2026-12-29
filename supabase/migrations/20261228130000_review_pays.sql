-- Reviewing pays, and feeds the little ones (Chi, 2026-12-28: 每答一個字都有
-- 能量，忘記也有（同一個字一天算一次），做完整輪再加碼。複習也讓寵物長大).
--
-- Most of the words kept were never reviewed, and reviewing hardly ever paid:
-- three a round, and only when not one card in it had been forgotten.
--
--   - Every word answered pays three, remembered or forgotten, once a day a
--     word by the reader's own day (public.ai_quota_local_day), wherever it
--     is answered: apply_review_result_atomic is the one way in.
--   - A round finished adds three for every three words it paid for: twenty
--     words are 60 and 18 more. A round of one or two adds nothing.
--   - At most 333 a day from reviewing, as from the games. Past that an
--     answer still counts for the little ones, and pays nothing.
--   - yumi_companion_state says how many words were reviewed since each came
--     ('reviewed'); the page counts three of them as one word kept. Eggs
--     still want words kept.
--
-- An entry is 'word:<day>:<word>' or 'round:<day>:<round>'. A round's from
-- before this is its id alone, and stays.
--
-- Additive for the page before it: the answer has two more fields ('energy',
-- and 'bonus' on the round's last card) which that page leaves alone, so it
-- goes in BEFORE the merge. Written from production's own functions (md5 of
-- their sources): apply_review_result_atomic 53d63ea8f641584f2d724b7567c12c24,
-- grade_yumi_review_round 4aeaf3fcd1b7282bccbc5d34cf06a603,
-- yumi_companion_state 66995d23c3aa248e43e7018a84bd27a4.
-- Checked by supabase/tests/review_pays.sql, which rolls back.

-- What was earned lately, and what was done since someone came.
create index if not exists energy_by_kind_and_time on public.yumi_energy_ledger(user_id, kind, created_at);

-- What reviewing has paid on the reader's day so far.
create or replace function private.review_earned(p_user_id uuid, p_day date) returns integer
 language sql stable security definer set search_path = '' as $$
 select coalesce(sum(l.amount), 0)::integer from public.yumi_energy_ledger l
 where l.user_id = p_user_id and l.kind = 'review'
  and l.created_at > clock_timestamp() - interval '2 days'
  and split_part(l.source_key, ':', 2) = p_day::text;
$$;
revoke all on function private.review_earned(uuid, date) from public, anon, authenticated;

-- One word answered. Says what it paid: three, or 0 once the day's 333 are
-- full, or null for a word answered already today, which counts for nothing.
create or replace function private.credit_review_answer(p_user_id uuid, p_item_id uuid) returns integer
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_day date := public.ai_quota_local_day(p_user_id);
 v_amount integer;
begin
 v_amount := least(3, greatest(0, 333 - private.review_earned(p_user_id, v_day)));
 insert into public.yumi_energy_ledger(user_id, kind, amount, source_key, notified_at)
 values (p_user_id, 'review', v_amount, 'word:' || v_day || ':' || p_item_id, case when v_amount = 0 then now() end)
 on conflict (user_id, kind, source_key) do nothing;
 return case when found then v_amount end;
end;
$$;
revoke all on function private.credit_review_answer(uuid, uuid) from public, anon, authenticated;

-- As it was (20261219025024_early_review_scaled_interval.sql), with the
-- reader's wardrobe row locked before the word, as every other credit and the
-- games lock it, and the answer paid at the end.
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
    'energy', v_energy
  );
end;
$function$;

-- As it was (20261013160810_yumi_energy_ledger.sql), but for what a finished
-- round pays, whatever was forgotten in it, and that its last card says so.
create or replace function private.grade_yumi_review_round(p_round_id uuid,p_item_id uuid,p_grade text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); cached jsonb; v_result jsonb; v_words integer; v_bonus integer; v_day date;
begin
 if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 perform 1 from private.yumi_review_rounds where id=p_round_id and user_id=uid for update;
 if not found then raise exception 'Round unavailable' using errcode='42501'; end if;
 select c.result into cached from private.yumi_review_round_cards c where round_id=p_round_id and item_id=p_item_id;
 if not found then raise exception 'Word outside this round' using errcode='42501'; end if;
 if cached is not null then return cached; end if;
 v_result:=private.apply_review_result_atomic(p_item_id,p_grade);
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

-- 'reviewed' joins each companion's since, words and seen: the words
-- answered since it came, once a day each.
create or replace function private.yumi_companion_state(p_user_id uuid, p_owned text[])
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
 select coalesce(jsonb_object_agg(came.id, jsonb_build_object(
  'since', came.since,
  'words', (select count(*) from public.yumi_energy_ledger l
   where l.user_id = p_user_id and l.kind = 'save' and l.created_at > came.since),
  'reviewed', (select count(*) from public.yumi_energy_ledger l
   where l.user_id = p_user_id and l.kind = 'review' and l.created_at > came.since and l.source_key like 'word:%'),
  'seen', s.stage)), '{}'::jsonb)
 from (
  select p.source_key as id, p.created_at as since
  from public.yumi_energy_ledger p
  where p.user_id = p_user_id and p.kind = 'purchase' and p.source_key like 'pal-%'
  union all
  select e.item_id, e.hatched_at from private.yumi_eggs e
  where e.user_id = p_user_id and e.hatched_at is not null
 ) came
 left join private.yumi_forms_seen s on s.user_id = p_user_id and s.item_id = came.id
 where came.id = any(p_owned);
$function$;
