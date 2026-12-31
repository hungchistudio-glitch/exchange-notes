-- Quick sort: the words nobody has been asked yet, one card after another
-- (Chi, 2026-12-31: 「還沒看過的字，一張張滑過去。右邊「會了」：一個月後再確認。
-- 左邊「要學」：明天先出來」, and a third key, 「先不要」).
--
-- A library of a thousand words met ten a day takes three months to go
-- through once, most of it spent on words the reader knows already. Here they
-- say which is which, and the schedule follows:
--
--   known  is checked once, a month on. It is put where a review would have
--          left it (seen now, due then, one step short of mastered), so every
--          reader of a word's schedule already knows what to do with it: the
--          check is asked with the reviews, and "good" makes it mastered.
--          `review_count` stays 0, since nobody has asked it. At most ten of
--          these checks fall on one day; the eleventh goes to the day after.
--          Three hundred words sorted in an evening are not three hundred
--          reviews in one day.
--   learn  is still a new word. It comes out from the next day, before the new
--          words nobody has sorted (lib/review/today.ts).
--   later  is put aside: due in ten years, which every reader of a due date
--          reads as not now, the ones that have never heard of it as well.
--   null   takes any of them back: a new word again, due since it was kept.
--
-- Only a word that has never been asked. An answer says more than a sort does.
-- Sorting pays nothing.
--
-- Before the app that asks for it: until then nobody does, and the columns are
-- empty.

alter table public.vocabulary_items add column if not exists sorted_as text;
alter table public.vocabulary_items add column if not exists sorted_at timestamptz;
alter table public.vocabulary_items drop constraint if exists vocabulary_items_sorted_as_check;
alter table public.vocabulary_items add constraint vocabulary_items_sorted_as_check
  check (sorted_as in ('known', 'learn', 'later'));
comment on column public.vocabulary_items.sorted_as is
  'What the reader said of a word before it was ever asked: known, learn or later. Null for one not sorted, or taken back.';
comment on column public.vocabulary_items.sorted_at is
  'When it was last sorted or taken back, by the reader''s phone. The latest wins, however late it arrives.';

-- Sorts in the order they were made: [{"id", "as", "at", "tomorrow"}, ...].
-- `at` is when, `tomorrow` when the reader's next day begins, by their phone.
-- A word that is gone, or is somebody else's, is passed over: the rest of a
-- hundred are not lost for it. Answers with where each word now stands.
create or replace function private.sort_words(p_sorts jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 v_now timestamptz := pg_catalog.clock_timestamp();
 v_ids uuid[];
 v_sort jsonb;
 v_item public.vocabulary_items;
 v_as text;
 v_at timestamptz;
 v_tomorrow timestamptz;
 v_due timestamptz;
 -- The day the last check went to: the next one looks from there.
 v_day timestamptz;
 v_first timestamptz;
 v_checks integer;
begin
 if v_user is null then
  raise exception using errcode = '42501', message = 'Authentication is required to sort words.';
 end if;
 if pg_catalog.jsonb_typeof(p_sorts) is distinct from 'array' or pg_catalog.jsonb_array_length(p_sorts) > 200 then
  raise exception using errcode = '22023', message = 'Sorts come as a list of two hundred at most.';
 end if;
 if exists (select 1 from pg_catalog.jsonb_array_elements(p_sorts) s
  where coalesce(s.value ->> 'as', 'known') not in ('known', 'learn', 'later')) then
  raise exception using errcode = '22023', message = 'A word is known, to learn, or for later.';
 end if;

 -- All of them, in one order, so that two phones never wait for each other.
 select pg_catalog.array_agg(s.value ->> 'id')::uuid[] into v_ids from pg_catalog.jsonb_array_elements(p_sorts) s;
 perform 1 from public.vocabulary_items i where i.user_id = v_user and i.id = any(v_ids) order by i.id for update;

 for v_sort in select s.value from pg_catalog.jsonb_array_elements(p_sorts) with ordinality s(value, n) order by s.n loop
  v_as := v_sort ->> 'as';
  -- A phone's clock can be wrong: never later than now, and its next day
  -- begins within a day and a bit.
  v_at := least(v_now, coalesce((v_sort ->> 'at')::timestamptz, v_now));
  v_tomorrow := (v_sort ->> 'tomorrow')::timestamptz;
  if v_tomorrow is null or v_tomorrow <= v_at or v_tomorrow > v_at + interval '26 hours' then
   v_tomorrow := v_at + interval '1 day';
  end if;

  select i.* into v_item from public.vocabulary_items i where i.id = (v_sort ->> 'id')::uuid and i.user_id = v_user;
  -- Asked since, or sorted again since, on another phone.
  continue when not found or v_item.review_count > 0 or v_item.sorted_at > v_at;

  if v_as = 'known' then
   if v_first is distinct from v_tomorrow + interval '29 days' then
    v_first := v_tomorrow + interval '29 days';
    v_day := v_first;
   end if;
   loop
    select count(*) into v_checks from public.vocabulary_items i
    where i.user_id = v_user and i.next_review_at >= v_day and i.next_review_at < v_day + interval '1 day'
      and i.sorted_as = 'known' and i.review_count = 0 and i.id <> v_item.id;
    exit when v_checks < 10;
    v_day := v_day + interval '1 day';
   end loop;
   v_due := v_day;
  else
   v_due := case v_as
    when 'learn' then v_tomorrow
    when 'later' then v_at + interval '3650 days'
    else least(v_item.created_at, v_at)
   end;
  end if;

  update public.vocabulary_items i set
   sorted_as = v_as,
   sorted_at = v_at,
   next_review_at = v_due,
   last_reviewed_at = case when v_as = 'known' then v_at end,
   review_interval = case when v_as = 'known' then pg_catalog.round((extract(epoch from (v_due - v_at)) / 86400)::numeric, 3) else 0 end,
   review_repetitions = case when v_as = 'known' then 4 else 0 end,
   -- What the reader set by hand stays, unless it was this that moved it.
   status = case
    when v_as = 'known' and i.status = 'new' then 'learning'
    when v_as is distinct from 'known' and v_item.sorted_as = 'known' and i.status = 'learning' then 'new'
    else i.status
   end,
   updated_at = v_now
  where i.id = v_item.id;
 end loop;

 return (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
   'id', i.id,
   'sorted_as', i.sorted_as,
   'sorted_at', i.sorted_at,
   'status', i.status,
   'next_review_at', i.next_review_at,
   'last_reviewed_at', i.last_reviewed_at,
   'review_interval', i.review_interval,
   'review_ease', i.review_ease,
   'review_count', i.review_count,
   'correct_count', i.correct_count,
   'review_repetitions', i.review_repetitions,
   'review_lapses', i.review_lapses,
   'retention_score', i.retention_score,
   'last_review_grade', i.last_review_grade
  ) order by i.id), '[]'::jsonb)
  from public.vocabulary_items i where i.user_id = v_user and i.id = any(v_ids));
end;
$$;

create or replace function public.sort_words(p_sorts jsonb) returns jsonb
language sql volatile security invoker set search_path = '' as $$
 select private.sort_words(p_sorts);
$$;

revoke all on function private.sort_words(jsonb), public.sort_words(jsonb) from public, anon, authenticated;
grant execute on function private.sort_words(jsonb), public.sort_words(jsonb) to authenticated;

-- The games deal the same cards in the same order. As it was
-- (20261228140000_games_deal_own_words.sql), but for two things: of the new
-- words, those sorted to be learned come first; and a check of one the reader
-- knows is not one of the day's ten new words.
create or replace function private.hangyumi_start(p_round_id uuid, p_language text, p_level text, p_hint_language text, p_game text, p_own boolean)
 returns jsonb
 language plpgsql security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 r public.hangyumi_rounds;
 w public.hangyumi_words;
 v_keyboard text[];
 v_answer_chars text[];
 v_distractors text[];
 v_fallback text;
 v_streak integer;
 v_chest text;

 -- The reader's own words: the one to deal, as the round keeps it, and how
 -- many new ones they have met today.
 v_item public.vocabulary_items;
 v_own jsonb;
 v_new boolean;
 v_met integer;
 v_day date;
begin
 if v_user is null then
  raise exception using errcode = '42501', message = 'Authentication is required to play.';
 end if;
 if p_language not in ('en','zh-TW','es','fr','it','ja','ko') or p_hint_language not in ('en','zh-TW','es','fr','it','ja','ko') then
  raise exception using errcode = '22023', message = 'Unknown language.';
 end if;
 if p_level not in ('B1','B2','C1','C2') then
  raise exception using errcode = '22023', message = 'Unknown level.';
 end if;
 if p_game not in ('hangyumi','wordvault','starweaver') then
  raise exception using errcode = '22023', message = 'Unknown game.';
 end if;

 -- One of the reader's own words, dealt here but not begun, and since then
 -- answered somewhere else or no longer kept (or they would rather not be
 -- dealt their own): it makes way for another.
 delete from public.hangyumi_rounds hr
 where hr.user_id = v_user and hr.game = p_game and hr.status = 'playing' and cardinality(hr.guessed) = 0
   and hr.own ->> 'language' = p_language and hr.own ->> 'level' = p_level
   and (not p_own or hr.item_id is null or exists (
    select 1 from public.vocabulary_items i where i.id = hr.item_id and i.last_reviewed_at > hr.created_at));

 select * into r from public.hangyumi_rounds hr where hr.id = p_round_id;
 if found then
  if r.user_id <> v_user then
   raise exception using errcode = '42501', message = 'That round is not yours.';
  end if;
  -- Picked up again after the display language changed: the clue follows.
  if r.hint_language <> p_hint_language then
   update public.hangyumi_rounds set hint_language = p_hint_language where id = r.id returning * into r;
  end if;
  return private.hangyumi_round_state(r);
 end if;

 -- A word of this game, language and level still in play goes on: dealt
 -- on another device, whose round id this one has never seen, or before
 -- this one's storage was cleared. A new word would have left it half-
 -- guessed, and in Wordvault ended the streak (Chi, 2026-10-26: "接續同一
 -- 個字"). The page then keeps this round's id.
 select hr.* into r
 from public.hangyumi_rounds hr left join public.hangyumi_words hw on hw.id = hr.word_id
 where hr.user_id = v_user and hr.game = p_game and hr.status = 'playing'
   and coalesce(hw.language, hr.own ->> 'language') = p_language
   and coalesce(hw.level, hr.own ->> 'level') = p_level
 order by hr.created_at desc
 limit 1;
 if found then
  if r.hint_language <> p_hint_language then
   update public.hangyumi_rounds set hint_language = p_hint_language where id = r.id returning * into r;
  end if;
  return private.hangyumi_round_state(r);
 end if;

 -- The reader's own words first (Chi, 2026-12-28): today's cards, as the
 -- review page asks them (lib/review/today.ts). Words met before, the longest
 -- waiting first; then new ones, those sorted to be learned before the others
 -- and the others newest kept first, at most ten a day with those met in
 -- review. One already in play in another game, or at another level, is left
 -- to it for a day.
 if p_own then
  v_day := public.ai_quota_local_day(v_user);
  select count(*) into v_met
  from public.yumi_energy_ledger l
  where l.user_id = v_user and l.kind = 'review' and l.created_at > now() - interval '2 days'
    and l.source_key like 'word:' || v_day || ':%'
    -- Never answered before it: only its own answer stands behind it.
    and (select count(*) from public.review_events e
     where e.vocabulary_item_id = split_part(l.source_key, ':', 3)::uuid and e.created_at <= l.created_at) <= 1
    -- One the reader had said they know was only being checked.
    and not exists (select 1 from public.vocabulary_items k
     where k.id = split_part(l.source_key, ':', 3)::uuid and k.sorted_as = 'known');
  for v_item in
   select i.* from public.vocabulary_items i
   where i.user_id = v_user and i.next_review_at <= now()
     and not exists (
      select 1 from public.hangyumi_rounds o
      where o.item_id = i.id and o.status = 'playing' and o.created_at > now() - interval '1 day')
   order by (i.last_reviewed_at is null and i.review_count = 0),
    case when i.last_reviewed_at is null and i.review_count = 0 then null else i.next_review_at end,
    -- Of the new ones, those the reader wants to learn, the first said first.
    case when i.last_reviewed_at is null and i.review_count = 0 and i.sorted_as = 'learn' then i.sorted_at end,
    i.created_at desc, i.id
  loop
   v_new := v_item.last_reviewed_at is null and v_item.review_count = 0;
   exit when v_new and v_met >= 10;
   v_own := private.hangyumi_own_word(v_item, p_language, p_hint_language);
   exit when v_own is not null;
  end loop;
 end if;

 if v_own is not null then
  v_own := v_own || jsonb_build_object('level', p_level);
  r.own := v_own;
  w := private.hangyumi_round_word(r);
 else
  -- The word played longest ago, or never: a new word before a repeat.
  select hw.* into w
  from public.hangyumi_words hw
  left join lateral (
   select max(pr.created_at) as last_played from public.hangyumi_rounds pr
   where pr.user_id = v_user and pr.word_id = hw.id
  ) played on true
  where hw.language = p_language and hw.level = p_level and hw.status = 'approved'
  order by played.last_played nulls first, random()
  limit 1;

  if not found then
   return jsonb_build_object('status', 'missing', 'language', p_language, 'level', p_level);
  end if;
 end if;

 -- Chinese, Japanese and Korean are guessed from sixteen tiles: the
 -- answer's characters (kana, kanji, or Korean syllable blocks; Chi,
 -- 2026-11-16) and decoys from the language's other approved words, so a
 -- wrong key is a real word's character too, not noise.
 if w.language in ('zh-TW','ja','ko') then
  v_fallback := case w.language
   when 'ja' then 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもらりるれろ'
   when 'ko' then '가나다라마바사아자차카타파하고노도로모보소오조호구누두루무부수우주'
   else '山海光日月星雲風心學文天地時人路城夜雨花'
  end;
  select array_agg(distinct ch) into v_answer_chars
  from regexp_split_to_table(w.answer, '') ch where private.hangyumi_is_letter(ch);
  select array_agg(ch) into v_distractors from (
   select ch from (
    select distinct ch from public.hangyumi_words o, regexp_split_to_table(o.answer, '') ch
    where o.language = w.language and o.status = 'approved' and o.id is distinct from w.id
      and private.hangyumi_is_letter(ch) and ch <> all(v_answer_chars)
   ) pool order by random() limit greatest(0, 16 - cardinality(v_answer_chars))
  ) picked;
  v_distractors := coalesce(v_distractors, '{}');
  if cardinality(v_answer_chars) + cardinality(v_distractors) < 16 then
   select v_distractors || coalesce(array_agg(ch), '{}') into v_distractors from (
    select ch from regexp_split_to_table(v_fallback, '') ch
    where ch <> all(v_answer_chars) and ch <> all(v_distractors)
    order by random() limit 16 - cardinality(v_answer_chars) - cardinality(v_distractors)
   ) more;
  end if;
  select array_agg(ch order by random()) into v_keyboard from unnest(v_answer_chars || v_distractors) ch;
 end if;

 -- Wordvault: a word left half-guessed for another language or level ends
 -- the streak (Chi: "中途換語言／難度放棄都歸零"); then the chest this word
 -- holds follows from the streak: the fourth word in a row a medium one,
 -- the seventh a premium one.
 if p_game = 'wordvault' then
  insert into public.wordvault_streaks(user_id) values (v_user) on conflict do nothing;
  select streak into v_streak from public.wordvault_streaks where user_id = v_user for update;
  if (exists (
   select 1 from public.hangyumi_rounds o
   where o.user_id = v_user and o.game = 'wordvault' and o.status = 'playing'
     and cardinality(o.guessed) > 0 and o.abandoned_at is null and o.id <> p_round_id
  )) then
   update public.hangyumi_rounds hr set chest = 'normal', abandoned_at = now()
   where hr.user_id = v_user and hr.game = 'wordvault' and hr.status = 'playing'
     and cardinality(hr.guessed) > 0 and hr.abandoned_at is null and hr.id <> p_round_id;
   v_streak := 0;
   update public.wordvault_streaks set streak = 0, updated_at = now() where user_id = v_user;
  end if;
  v_chest := case v_streak when 3 then 'medium' when 6 then 'premium' else 'normal' end;
 end if;

 insert into public.hangyumi_rounds(id, user_id, word_id, hint_language, keyboard, game, chest, item_id, own)
 values (p_round_id, v_user, w.id, p_hint_language, v_keyboard, p_game, v_chest,
  case when v_own is not null then v_item.id end, v_own)
 on conflict (id) do nothing;

 select * into r from public.hangyumi_rounds hr where hr.id = p_round_id;
 if r.user_id <> v_user then
  raise exception using errcode = '42501', message = 'That round is not yours.';
 end if;
 return private.hangyumi_round_state(r);
end;
$$;
