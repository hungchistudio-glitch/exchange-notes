-- Words sorted before they are ever asked
-- (supabase/migrations/*_quick_sort.sql).
-- Synthetic readers and words only, and everything rolls back: safe on a
-- local database and on production.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/quick_sort.sql
--
-- Any failed expectation raises, which aborts the transaction; the last
-- line printed is "quick sort: all passed" only when every check held.
begin;

create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
 if ok is distinct from true then raise exception 'FAILED: %', what; end if;
end $$;

create function pg_temp.reader() returns uuid language plpgsql as $$
declare u uuid := gen_random_uuid();
begin
 insert into auth.users(id, email, raw_user_meta_data) values (u, u::text || '@audit.invalid', '{}'::jsonb);
 return u;
end $$;

-- Kept so many days ago, and due since.
create function pg_temp.keep(p_user uuid, p_word text, p_days integer default 3) returns uuid language sql as $$
 insert into public.vocabulary_items(user_id, word, translation, word_language, translation_language, texts, created_at, next_review_at)
 values (p_user, p_word, '測試', 'en', 'zh-TW', jsonb_build_object('en', p_word, 'zh-TW', '測試'), now() - p_days * interval '1 day', now() - p_days * interval '1 day') returning id;
$$;

create function pg_temp.sort(p_id uuid, p_as text, p_at timestamptz, p_tomorrow timestamptz default null) returns jsonb language sql as $$
 select public.sort_words(jsonb_build_array(jsonb_build_object('id', p_id, 'as', p_as, 'at', p_at, 'tomorrow', p_tomorrow))) -> 0;
$$;

create function pg_temp.row(p_id uuid) returns public.vocabulary_items language sql as $$
 select i from public.vocabulary_items i where i.id = p_id;
$$;

do $$
declare
 a uuid := pg_temp.reader();
 b uuid := pg_temp.reader();
 w uuid[];
 mine uuid;
 given timestamptz := date_trunc('second', now()) - interval '2 hours';
 -- The reader's next day begins nine hours after they sorted.
 tomorrow timestamptz := date_trunc('second', now()) + interval '7 hours';
 s jsonb;
 v public.vocabulary_items;
 before public.vocabulary_items;
 v_refused boolean;
 i integer;
 paid integer;
begin
 perform set_config('request.jwt.claim.sub', a::text, true);
 select array_agg(pg_temp.keep(a, 'audit' || n) order by n) into w from generate_series(1, 40) n;

 -- Known: seen now, checked at the start of the thirtieth day on, one step short of mastered.
 s := pg_temp.sort(w[1], 'known', given, tomorrow);
 v := pg_temp.row(w[1]);
 perform pg_temp.check(v.sorted_as = 'known' and v.sorted_at = given and v.last_reviewed_at = given, 'known, and when');
 perform pg_temp.check(v.next_review_at = tomorrow + interval '29 days', 'checked a month on');
 perform pg_temp.check(v.review_interval = 29.375 and v.review_repetitions = 4 and v.review_count = 0 and v.correct_count = 0 and v.status = 'learning', 'its place, though nobody has asked it');
 perform pg_temp.check((s ->> 'id')::uuid = w[1] and s ->> 'sorted_as' = 'known' and (s ->> 'next_review_at')::timestamptz = v.next_review_at and (s ->> 'review_count')::int = 0, 'and it is told');

 -- To learn: still new, from the reader's next day.
 perform pg_temp.sort(w[2], 'learn', given, tomorrow);
 v := pg_temp.row(w[2]);
 perform pg_temp.check(v.sorted_as = 'learn' and v.next_review_at = tomorrow and v.last_reviewed_at is null and v.review_count = 0 and v.review_repetitions = 0 and v.status = 'new', 'to learn: new, and tomorrow');

 -- Not now.
 perform pg_temp.sort(w[3], 'later', given, tomorrow);
 v := pg_temp.row(w[3]);
 perform pg_temp.check(v.sorted_as = 'later' and v.next_review_at = given + interval '3650 days' and v.last_reviewed_at is null and v.status = 'new', 'put aside');

 -- Taken back, each of them: as it was before.
 before := pg_temp.row(w[4]);
 for i in 1..3 loop
  s := pg_temp.sort(w[i], null, given + interval '1 minute', tomorrow);
  v := pg_temp.row(w[i]);
  perform pg_temp.check(v.sorted_as is null and v.sorted_at = given + interval '1 minute' and s -> 'sorted_as' = 'null'::jsonb, 'not sorted');
  perform pg_temp.check((v.next_review_at, v.review_interval, v.review_repetitions, v.review_count, v.status) = (before.next_review_at, before.review_interval, before.review_repetitions, before.review_count, before.status)
   and v.last_reviewed_at is null, 'as it was before');
 end loop;

 -- The latest wins, whichever arrives first; the same one again changes nothing.
 perform pg_temp.sort(w[1], 'later', given, tomorrow);
 perform pg_temp.check((pg_temp.row(w[1])).sorted_as is null, 'an older one is too late');
 perform pg_temp.sort(w[1], 'learn', given + interval '2 minutes', tomorrow);
 perform pg_temp.sort(w[1], 'learn', given + interval '2 minutes', tomorrow);
 perform pg_temp.check((pg_temp.row(w[1])).sorted_as = 'learn' and (pg_temp.row(w[1])).next_review_at = tomorrow, 'the same twice');

 -- Several in one request, in the order they were made: sorted, taken back, sorted again.
 s := public.sort_words(jsonb_build_array(
  jsonb_build_object('id', w[4], 'as', 'known', 'at', given, 'tomorrow', tomorrow),
  jsonb_build_object('id', w[4], 'as', null, 'at', given + interval '1 second', 'tomorrow', tomorrow),
  jsonb_build_object('id', gen_random_uuid(), 'as', 'known', 'at', given, 'tomorrow', tomorrow),
  jsonb_build_object('id', w[4], 'as', 'later', 'at', given + interval '2 seconds', 'tomorrow', tomorrow),
  jsonb_build_object('id', w[5], 'as', 'learn', 'at', given + interval '3 seconds', 'tomorrow', tomorrow)));
 perform pg_temp.check((pg_temp.row(w[4])).sorted_as = 'later' and (pg_temp.row(w[5])).sorted_as = 'learn' and jsonb_array_length(s) = 2, 'in order, and a word that is gone is passed over');

 -- A phone whose clock is ahead: of now, and its next day a day on. The one after it still counts.
 perform public.sort_words(jsonb_build_array(
  jsonb_build_object('id', w[6], 'as', 'known', 'at', now() + interval '3 days', 'tomorrow', now() + interval '4 days'),
  jsonb_build_object('id', w[6], 'as', 'learn', 'at', now() + interval '3 days 1 minute', 'tomorrow', now() + interval '4 days')));
 v := pg_temp.row(w[6]);
 perform pg_temp.check(v.sorted_as = 'learn' and v.sorted_at <= clock_timestamp() and v.next_review_at between clock_timestamp() + interval '23 hours' and clock_timestamp() + interval '25 hours', 'a clock that is wrong');

 -- Never more than ten checks on a day: the eleventh goes to the next, the twenty-first to the one after.
 perform public.sort_words((select jsonb_agg(jsonb_build_object('id', w[n], 'as', 'known', 'at', given + n * interval '1 second', 'tomorrow', tomorrow) order by n) from generate_series(11, 33) n));
 perform pg_temp.check((select array_agg(n order by due) from (select next_review_at due, count(*)::int n from public.vocabulary_items where user_id = a and sorted_as = 'known' group by 1) d) = array[10, 10, 3], 'ten a day');
 perform pg_temp.check((pg_temp.row(w[11])).next_review_at = tomorrow + interval '29 days' and (pg_temp.row(w[33])).next_review_at = tomorrow + interval '31 days'
  and (pg_temp.row(w[33])).review_interval > 31, 'the first first, and its interval is its own');
 -- One more later on goes where there is room; one taken back leaves room.
 perform pg_temp.sort(w[34], 'known', given + interval '10 minutes', tomorrow);
 perform pg_temp.check((pg_temp.row(w[34])).next_review_at = tomorrow + interval '31 days', 'where there is room');
 perform pg_temp.sort(w[12], null, given + interval '11 minutes', tomorrow);
 perform pg_temp.sort(w[35], 'known', given + interval '12 minutes', tomorrow);
 perform pg_temp.check((pg_temp.row(w[35])).next_review_at = tomorrow + interval '29 days', 'or where some was made');

 -- Asked since: the answer says more, and is told.
 perform public.save_review_answer(w[7], 'good', gen_random_uuid());
 s := pg_temp.sort(w[7], 'later', now(), tomorrow);
 v := pg_temp.row(w[7]);
 perform pg_temp.check(v.sorted_as is null and v.review_count = 1 and (s ->> 'review_count')::int = 1 and (s ->> 'last_review_grade') = 'good', 'one that has been asked stays');

 -- The check, a month on: right is mastered, forgotten is learned from the start, and either is paid.
 update public.vocabulary_items set sorted_at = now() - interval '30 days', last_reviewed_at = now() - interval '30 days', next_review_at = now() - interval '1 minute', review_interval = 30 where id in (w[11], w[13]);
 select coalesce(sum(amount), 0) into paid from public.yumi_energy_ledger where user_id = a and kind = 'review';
 s := public.save_review_answer(w[11], 'good', gen_random_uuid());
 perform pg_temp.check(s ->> 'status' = 'mastered' and (s ->> 'review_interval')::numeric = 75 and (s ->> 'review_count')::int = 1 and (s ->> 'energy')::int = 3, 'still known: mastered, and paid as any answer is');
 s := public.save_review_answer(w[13], 'again', gen_random_uuid());
 perform pg_temp.check(s ->> 'status' = 'learning' and (s ->> 'review_repetitions')::int = 0 and (s ->> 'review_interval')::numeric < 0.01, 'not after all: from the start');
 -- Asked in free practice before its day: only what that time has earned.
 s := public.save_review_answer(w[14], 'good', gen_random_uuid());
 perform pg_temp.check((s ->> 'review_interval')::numeric < 31 and (s ->> 'review_repetitions')::int = 4 and s ->> 'status' = 'learning', 'asked the same day: a month still, and not mastered');

 -- Sorting itself pays nothing and is nobody's answer.
 perform pg_temp.check(not exists (select 1 from public.yumi_energy_ledger where user_id = a and source_key like '%' || w[20]::text || '%' and kind = 'review')
  and not exists (select 1 from public.review_events where vocabulary_item_id = w[20]), 'a sort is not an answer');

 -- What the reader set by hand is kept.
 update public.vocabulary_items set status = 'mastered' where id = w[36];
 perform pg_temp.sort(w[36], 'known', now(), tomorrow);
 perform pg_temp.check((pg_temp.row(w[36])).status = 'mastered', 'mastered by hand');
 perform pg_temp.sort(w[36], null, now(), tomorrow);
 perform pg_temp.check((pg_temp.row(w[36])).status = 'mastered', 'and still, taken back');

 -- Only one's own.
 perform set_config('request.jwt.claim.sub', b::text, true);
 mine := pg_temp.keep(b, 'audit');
 perform pg_temp.check(public.sort_words(jsonb_build_array(jsonb_build_object('id', w[8], 'as', 'later', 'at', now(), 'tomorrow', tomorrow))) = '[]'::jsonb
  and (pg_temp.row(w[8])).sorted_as is null, 'somebody else''s: as if it were not there');

 -- What it will not take.
 foreach s in array array['{"id":"x"}'::jsonb, '[{"as":"maybe"}]'::jsonb, 'null'::jsonb, (select jsonb_agg(jsonb_build_object('id', mine, 'as', 'learn')) from generate_series(1, 201))] loop
  v_refused := false;
  begin perform public.sort_words(s); exception when invalid_parameter_value then v_refused := true; end;
  perform pg_temp.check(v_refused, 'refused: ' || left(s::text, 30));
 end loop;
 perform pg_temp.check(public.sort_words('[]'::jsonb) = '[]'::jsonb and public.sort_words(jsonb_build_array(jsonb_build_object('id', mine, 'as', 'learn'))) #>> '{0,sorted_as}' = 'learn', 'nothing is nothing, and with no time it is now');
 perform set_config('request.jwt.claim.sub', '', true);
 v_refused := false;
 begin perform public.sort_words('[]'::jsonb); exception when insufficient_privilege then v_refused := true; end;
 perform pg_temp.check(v_refused, 'nor anyone signed out');
 perform pg_temp.check(has_function_privilege('authenticated', 'public.sort_words(jsonb)', 'execute') and has_function_privilege('authenticated', 'private.sort_words(jsonb)', 'execute'), 'a reader may');
 perform pg_temp.check(not has_function_privilege('anon', 'public.sort_words(jsonb)', 'execute') and not has_function_privilege('anon', 'private.sort_words(jsonb)', 'execute'), 'nobody else');
end $$;

-- The games deal them as the review page asks them (lib/review/today.ts).
do $$
declare
 c uuid := pg_temp.reader();
 newest uuid; wanted uuid; second uuid; aside uuid; known uuid;
 r uuid;
 i integer;
begin
 perform set_config('request.jwt.claim.sub', c::text, true);
 wanted := pg_temp.keep(c, 'orange', 9);
 second := pg_temp.keep(c, 'violet', 8);
 aside := pg_temp.keep(c, 'yellow', 7);
 known := pg_temp.keep(c, 'purple', 6);
 newest := pg_temp.keep(c, 'silver', 1);
 perform pg_temp.sort(aside, 'later', now() - interval '2 days');
 perform pg_temp.sort(wanted, 'learn', now() - interval '2 days');
 perform pg_temp.sort(second, 'learn', now() - interval '47 hours');
 perform pg_temp.sort(known, 'known', now() - interval '2 days');

 foreach i in array array[1, 2, 3, 4] loop
  r := gen_random_uuid();
  perform public.hangyumi_start(r, 'en', 'B1', 'zh-TW', 'hangyumi', true);
  perform pg_temp.check((select item_id from public.hangyumi_rounds where id = r) is not distinct from (array[wanted, second, newest, null]::uuid[])[i],
   (array['the first to be learned', 'the second', 'then the newest kept', 'not one put aside, nor one that is known'])[i]);
  if i < 4 then
   perform public.save_review_answer((select item_id from public.hangyumi_rounds where id = r), 'good', gen_random_uuid());
  end if;
  delete from public.hangyumi_rounds where id = r;
 end loop;

 -- A check of a word that is known is no new word met: ten new ones still fit in the day.
 update public.vocabulary_items set next_review_at = now() - interval '1 minute' where id = known;
 perform public.save_review_answer(known, 'good', gen_random_uuid());
 for i in 1..6 loop
  perform public.save_review_answer(pg_temp.keep(c, 'fresh' || i), 'good', gen_random_uuid());
 end loop;
 newest := pg_temp.keep(c, 'tenth');
 r := gen_random_uuid();
 perform public.hangyumi_start(r, 'en', 'B1', 'zh-TW', 'hangyumi', true);
 perform pg_temp.check((select item_id from public.hangyumi_rounds where id = r) = newest, 'the tenth new word, though eleven were answered');
end $$;

rollback;
select 'quick sort: all passed' as result;
