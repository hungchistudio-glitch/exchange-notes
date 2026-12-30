-- The first seven days (supabase/migrations/*_first_seven_days.sql), run in a
-- transaction that is rolled back:
--   docker exec -i <db> psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/first_seven_days.sql
begin;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', what; end if; end $$;
create function pg_temp.as_reader(who uuid) returns void language sql as $$
 select set_config('request.jwt.claims', jsonb_build_object('sub', who, 'role', 'authenticated')::text, true); $$;

-- Ids that differ from the start: an Exchange ID nobody chose is an id's first letters.
insert into auth.users (id, email, created_at) values
 ('bbbbbbbb-0000-4000-8000-000000000001', 'new@x.test', '2026-12-20'),
 ('cccccccc-0000-4000-8000-000000000002', 'old@x.test', '2026-09-01');

-- A word to play, for a database that has no bank yet.
insert into public.hangyumi_words (language, level, answer, part_of_speech, clues, source, status)
values ('en', 'B1', 'auditword', 'noun', '{"en":"audit","zh-TW":"測試","es":"prueba","fr":"essai","it":"prova","ja":"試し","ko":"시험"}', 'audit', 'approved');

do $$
declare
 a uuid := 'bbbbbbbb-0000-4000-8000-000000000001';
 old uuid := 'cccccccc-0000-4000-8000-000000000002';
 out jsonb;
 v_item uuid;
 v_refused boolean := false;
 i integer;
 v_steps text[] := private.yumi_journey_steps();
begin
 perform pg_temp.as_reader(old);
 perform pg_temp.check(not (public.yumi_journey() ->> 'eligible')::boolean, 'an old account has no journey');

 perform pg_temp.as_reader(a);
 out := public.yumi_journey();
 perform pg_temp.check(out ->> 'today' = 'save' and (out ->> 'done')::int = 0 and not (out ->> 'justDone')::boolean, 'starts with saving a word');
 begin perform public.open_yumi_journey_gift(); exception when no_data_found then v_refused := true; end;
 perform pg_temp.check(v_refused, 'no gift before the end');

 insert into public.vocabulary_items (user_id, word, translation, word_language, translation_language)
 values (a, 'umbrella', '雨傘', 'en', 'zh-TW') returning id into v_item;
 out := public.yumi_journey();
 perform pg_temp.check((out ->> 'justDone')::boolean and (out ->> 'done')::int = 1 and out -> 'today' = 'null'::jsonb, 'the word is the first step');
 -- One a day: tomorrow's thing done today does not count today.
 insert into public.review_events (user_id, vocabulary_item_id, grade, interval_days, ease_factor) values (a, v_item, 'good', 1, 2.5);
 out := public.yumi_journey();
 perform pg_temp.check((out ->> 'done')::int = 1 and not (out ->> 'justDone')::boolean, 'one step a day');

 -- Each later day in turn: not done, then done.
 for i in 2..7 loop
  update public.yumi_journeys set last_step_day = last_step_day - 1 where user_id = a;
  if v_steps[i] <> 'review' then
   out := public.yumi_journey(case when v_steps[i] = 'news' then 'egg' else 'news' end);
   perform pg_temp.check(out ->> 'today' = v_steps[i] and (out ->> 'done')::int = i - 1, 'waits for ' || v_steps[i]);
  end if;
  case v_steps[i]
   when 'game' then
    insert into public.hangyumi_rounds (id, user_id, word_id, hint_language, status, finished_at)
    select gen_random_uuid(), a, id, 'en', 'lost', now() from public.hangyumi_words limit 1;
   when 'note' then insert into public.notes (user_id, english, chinese, original_text, original_language) values (a, 'hello', '你好', 'hello', 'en');
   when 'feed' then insert into public.yumi_pet_state (user_id, last_fed_at) values (a, now())
     on conflict (user_id) do update set last_fed_at = now();
   else null;
  end case;
  out := public.yumi_journey(case when v_steps[i] in ('news', 'egg') then v_steps[i] end);
  perform pg_temp.check((out ->> 'justDone')::boolean and (out ->> 'done')::int = i, 'did ' || v_steps[i]);
 end loop;
 perform pg_temp.check((out ->> 'finished')::boolean and not (out ->> 'opened')::boolean, 'seven done, the gift waits');

 out := public.open_yumi_journey_gift();
 perform pg_temp.check(out ->> 'item' = 'journey-seven-lights' and out -> 'state' -> 'owned' ? 'journey-seven-lights', 'the gift is hers');
 out := public.open_yumi_journey_gift();
 perform pg_temp.check((select count(*) from public.yumi_wardrobe w, unnest(w.owned_item_ids) o where w.user_id = a and o = 'journey-seven-lights') = 1, 'given once');
 perform pg_temp.check((public.yumi_journey() ->> 'opened')::boolean, 'and known to be opened');

 -- Never sold, never in a chest.
 perform pg_temp.check(exists (select 1 from public.yumi_shop_items where id = 'journey-seven-lights' and not available and limited and not in_chest), 'not for sale');
end $$;

set local role authenticated;
do $$
declare v_refused boolean := false;
begin
 begin perform 1 from public.yumi_journeys; exception when insufficient_privilege then v_refused := true; end;
 perform pg_temp.check(v_refused, 'a client cannot read the table');
end $$;
reset role;
select 'first seven days: all passed' as result;
rollback;
