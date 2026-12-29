-- Reviewing pays, and feeds the little ones
-- (supabase/migrations/*_review_pays.sql).
-- Synthetic readers and words only, and everything rolls back: safe on a
-- local database and on production.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/review_pays.sql
--
-- Any failed expectation raises, which aborts the transaction; the last
-- line printed is "review pays: all passed" only when every check held.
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

-- One word kept, as saving it in the app does (the trigger writes the ledger).
create function pg_temp.keep(p_user uuid, p_word text) returns uuid language sql as $$
 insert into public.vocabulary_items(user_id, word, translation, word_language, translation_language)
 values (p_user, p_word, '測試', 'en', 'zh-TW') returning id;
$$;

-- What reviewing has paid this reader, all told.
create function pg_temp.paid(p_user uuid) returns integer language sql as $$
 select coalesce(sum(amount), 0)::integer from public.yumi_energy_ledger where user_id = p_user and kind = 'review';
$$;

do $$
declare
 a uuid := pg_temp.reader();
 b uuid := pg_temp.reader();
 c uuid := pg_temp.reader();
 w uuid[];
 more uuid[];
 one uuid;
 r uuid := gen_random_uuid();
 r2 uuid := gen_random_uuid();
 r3 uuid := gen_random_uuid();
 s jsonb;
 last jsonb;
 v_refused boolean;
 i integer;
begin
 perform set_config('request.jwt.claim.sub', a::text, true);
 select array_agg(pg_temp.keep(a, 'audit' || n) order by n) into w from generate_series(1, 12) n;

 -- A word answered pays three, remembered or forgotten.
 s := public.save_review_result_atomic(w[1], 'good');
 perform pg_temp.check((s ->> 'energy')::int = 3, 'remembered: three');
 perform pg_temp.check(s ? 'status' and s ? 'next_review_at' and s ? 'last_reviewed_at' and s ? 'review_interval' and s ? 'review_ease'
  and s ? 'review_count' and s ? 'correct_count' and s ? 'review_repetitions' and s ? 'review_lapses' and s ? 'retention_score', 'the schedule comes back as before');
 perform pg_temp.check((s ->> 'review_count')::int = 1 and (s ->> 'review_interval')::numeric = 1, 'and is as it was');
 s := public.save_review_result_atomic(w[2], 'again');
 perform pg_temp.check((s ->> 'energy')::int = 3, 'forgotten: three as well');
 perform pg_temp.check((select count(*) from public.yumi_energy_ledger where user_id = a and kind = 'review' and amount = 3 and notified_at is null
  and source_key in ('word:' || public.ai_quota_local_day(a) || ':' || w[1], 'word:' || public.ai_quota_local_day(a) || ':' || w[2])) = 2, 'both wait to be told');

 -- Once a day a word, however often it is answered.
 s := public.save_review_result_atomic(w[2], 'good');
 perform pg_temp.check(s -> 'energy' = 'null'::jsonb and (s ->> 'review_count')::int = 2, 'again the same day: saved, and nothing more');
 perform pg_temp.check(pg_temp.paid(a) = 6, 'six so far');

 -- And again the next day.
 update public.yumi_energy_ledger set created_at = created_at - interval '1 day',
  source_key = replace(source_key, public.ai_quota_local_day(a)::text, (public.ai_quota_local_day(a) - 1)::text)
 where user_id = a and kind = 'review' and source_key like '%' || w[1];
 s := public.save_review_result_atomic(w[1], 'good');
 perform pg_temp.check((s ->> 'energy')::int = 3 and pg_temp.paid(a) = 9, 'a new day pays again');

 -- A round of seven, one forgotten: twenty-one, and six for the two threes.
 perform public.begin_yumi_review_round(r, w[3:9]);
 for i in 3..9 loop
  last := public.grade_yumi_review_round(r, w[i], case when i = 5 then 'again' else 'good' end);
  perform pg_temp.check((last ->> 'energy')::int = 3, 'each card pays');
  perform pg_temp.check((last ? 'bonus') = (i = 9), 'the bonus comes with the last card');
 end loop;
 perform pg_temp.check((last ->> 'bonus')::int = 6, 'seven words: six more, whatever was forgotten');
 perform pg_temp.check(pg_temp.paid(a) = 9 + 21 + 6, 'thirty-six');
 perform pg_temp.check((select amount from public.yumi_energy_ledger where user_id = a and source_key = 'round:' || public.ai_quota_local_day(a) || ':' || r) = 6, 'one entry for the round');

 -- A card sent again (the answer was lost on the way) says the same, and pays nothing.
 perform pg_temp.check(public.grade_yumi_review_round(r, w[9], 'good') = last, 'the last card again: the same words');
 perform pg_temp.check(pg_temp.paid(a) = 36, 'and nothing more');

 -- Two words are no round to speak of; words answered already today pay nothing.
 perform public.begin_yumi_review_round(r2, w[10:11]);
 perform public.grade_yumi_review_round(r2, w[10], 'good');
 s := public.grade_yumi_review_round(r2, w[11], 'good');
 perform pg_temp.check((s ->> 'bonus')::int = 0 and (s ->> 'energy')::int = 3, 'a round of two: no more than its words');
 perform public.begin_yumi_review_round(r3, w[3:5]);
 for i in 3..5 loop s := public.grade_yumi_review_round(r3, w[i], 'good'); end loop;
 perform pg_temp.check((s ->> 'bonus')::int = 0 and s -> 'energy' = 'null'::jsonb and pg_temp.paid(a) = 42, 'the same words again the same day: nothing');
 perform pg_temp.check(not exists (select 1 from public.yumi_energy_ledger where user_id = a and source_key like 'round:%' and source_key not like '%' || r), 'and no entry for either');

 -- The balance and the shop's own sum hold it.
 s := private.get_yumi_wardrobe();
 perform pg_temp.check((s ->> 'balance')::int = (select sum(amount) from public.yumi_energy_ledger where user_id = a), 'it can be spent');

 -- Three hundred and thirty-three a day, and an answer past it still counts.
 insert into public.yumi_energy_ledger(user_id, kind, amount, source_key, notified_at)
 values (a, 'review', 333 - 3 - private.review_earned(a, public.ai_quota_local_day(a)), 'word:' || public.ai_quota_local_day(a) || ':audit', now());
 s := public.save_review_result_atomic(w[12], 'good');
 perform pg_temp.check((s ->> 'energy')::int = 3, 'up to the last three');
 one := pg_temp.keep(a, 'audit13');
 s := public.save_review_result_atomic(one, 'good');
 perform pg_temp.check((s ->> 'energy')::int = 0 and (s ->> 'review_count')::int = 1, 'then none, and the review is saved');
 perform pg_temp.check((select amount = 0 and notified_at is not null from public.yumi_energy_ledger where user_id = a and source_key = 'word:' || public.ai_quota_local_day(a) || ':' || one), 'kept as an answer that paid nothing');

 -- The little ones: words answered since each came, once a day each.
 perform set_config('request.jwt.claim.sub', b::text, true);
 insert into public.yumi_energy_ledger(user_id, kind, amount, source_key, notified_at) values (b, 'paid', 5000, 'audit', now());
 select array_agg(pg_temp.keep(b, 'audit' || n) order by n) into more from generate_series(1, 6) n;
 perform public.save_review_result_atomic(more[1], 'good');
 perform private.buy_yumi_item('pal-fox');
 s := private.get_yumi_wardrobe();
 perform pg_temp.check((s -> 'companions' -> 'pal-fox' ->> 'reviewed')::int = 0, 'nothing answered before it came is its own');
 r := gen_random_uuid();
 perform public.begin_yumi_review_round(r, more[2:4]);
 for i in 2..4 loop perform public.grade_yumi_review_round(r, more[i], 'again'); end loop;
 perform public.save_review_result_atomic(more[2], 'good');
 s := private.get_yumi_wardrobe();
 perform pg_temp.check((s -> 'companions' -> 'pal-fox' ->> 'reviewed')::int = 3, 'three words, forgotten or not, and neither the round nor the second time');
 perform pg_temp.check((s -> 'companions' -> 'pal-fox' ->> 'words')::int = 0, 'words kept are counted apart');
 insert into public.yumi_energy_ledger(user_id, kind, amount, source_key, notified_at)
 values (b, 'review', 333, 'word:' || public.ai_quota_local_day(b) || ':audit', now());
 perform public.save_review_result_atomic(more[5], 'good');
 s := private.get_yumi_wardrobe();
 perform pg_temp.check((s -> 'companions' -> 'pal-fox' ->> 'reviewed')::int = 5, 'an answer past the day''s 333 still feeds it');

 -- Another reader's word is as if it were not there, and pays nobody.
 v_refused := false;
 begin perform public.save_review_result_atomic(w[1], 'good'); exception when no_data_found then v_refused := true; end;
 perform pg_temp.check(v_refused and not exists (select 1 from public.yumi_energy_ledger where user_id = b and source_key like '%' || w[1]), 'only one''s own words');

 -- The day is the reader's own: it is already tomorrow on Kiritimati.
 perform set_config('request.jwt.claim.sub', c::text, true);
 insert into public.notification_preferences(user_id, time_zone) values (c, 'Pacific/Kiritimati')
  on conflict (user_id) do update set time_zone = excluded.time_zone;
 one := pg_temp.keep(c, 'audit');
 perform public.save_review_result_atomic(one, 'good');
 perform pg_temp.check(exists (select 1 from public.yumi_energy_ledger where user_id = c
  and source_key = 'word:' || (timezone('Pacific/Kiritimati', now()))::date || ':' || one), 'the reader''s day');

 -- Nobody writes it themself, and only the server's functions pay.
 perform pg_temp.check(not has_function_privilege('authenticated', 'private.credit_review_answer(uuid, uuid)', 'execute'), 'a reader cannot ask for it');
 perform pg_temp.check(not has_function_privilege('authenticated', 'private.review_earned(uuid, date)', 'execute'), 'nor what another earned');
 perform pg_temp.check(not has_table_privilege('authenticated', 'public.yumi_energy_ledger', 'insert'), 'nor write the ledger');
end $$;

-- A review is never lost for what it pays. (Last on purpose: paying stays
-- broken until the rollback, so nothing that pays can be tested after this in
-- the same transaction.)
create or replace function private.credit_review_answer(p_user_id uuid, p_item_id uuid) returns integer
 language plpgsql volatile security definer set search_path = '' as $$ begin raise exception 'broken'; end $$;
do $$
declare
 d uuid := pg_temp.reader();
 s jsonb;
begin
 perform set_config('request.jwt.claim.sub', d::text, true);
 s := public.save_review_result_atomic(pg_temp.keep(d, 'audit'), 'good');
 perform pg_temp.check(s -> 'energy' = 'null'::jsonb and (s ->> 'review_count')::int = 1, 'saved, though nothing could be paid');
 perform pg_temp.check((select count(*) from public.review_events where user_id = d) = 1, 'and written down');
end $$;

rollback;
select 'review pays: all passed' as result;
