-- An answer given with no signal, sent when there is one
-- (supabase/migrations/*_late_reviews.sql).
-- Synthetic readers and words only, and everything rolls back: safe on a
-- local database and on production.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/late_reviews.sql
--
-- Any failed expectation raises, which aborts the transaction; the last
-- line printed is "late reviews: all passed" only when every check held.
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

create function pg_temp.keep(p_user uuid, p_word text) returns uuid language sql as $$
 insert into public.vocabulary_items(user_id, word, translation, word_language, translation_language)
 values (p_user, p_word, '測試', 'en', 'zh-TW') returning id;
$$;

create function pg_temp.paid(p_user uuid) returns integer language sql as $$
 select coalesce(sum(amount), 0)::integer from public.yumi_energy_ledger where user_id = p_user and kind = 'review';
$$;

create function pg_temp.answers(p_word uuid) returns bigint language sql as $$
 select count(*) from public.review_events where vocabulary_item_id = p_word;
$$;

-- The same words as tests/fixtures/reviewSchedule.json, line for line: the
-- schedule is written twice, here and in lib/review/schedule.ts, and each is
-- held to these answers (tests/reviewSchedule.test.ts holds the other, and
-- that the two lists are one).
do $$
declare
 u uuid := pg_temp.reader();
 given timestamptz := date_trunc('second', now()) - interval '2 days';
 c jsonb; w jsonb; a jsonb; s jsonb; v uuid;
begin
 perform set_config('request.jwt.claim.sub', u::text, true);
 for c in select * from jsonb_array_elements($words$[
 {"name": "a word never asked: again", "word": {"ease": 2.5, "repetitions": 0, "interval": 0, "count": 0, "correct": 0, "lapses": 0, "lastDaysAgo": null, "dueInDays": -1}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 1, "correct": 0, "repetitions": 0, "lapses": 1, "retention": 0}},
 {"name": "a word never asked: hard", "word": {"ease": 2.5, "repetitions": 0, "interval": 0, "count": 0, "correct": 0, "lapses": 0, "lastDaysAgo": null, "dueInDays": -1}, "grade": "hard", "after": {"status": "learning", "interval": 1, "ease": 2.36, "count": 1, "correct": 1, "repetitions": 1, "lapses": 0, "retention": 76}},
 {"name": "a word never asked: good", "word": {"ease": 2.5, "repetitions": 0, "interval": 0, "count": 0, "correct": 0, "lapses": 0, "lastDaysAgo": null, "dueInDays": -1}, "grade": "good", "after": {"status": "learning", "interval": 1, "ease": 2.5, "count": 1, "correct": 1, "repetitions": 1, "lapses": 0, "retention": 76}},
 {"name": "a word never asked: easy", "word": {"ease": 2.5, "repetitions": 0, "interval": 0, "count": 0, "correct": 0, "lapses": 0, "lastDaysAgo": null, "dueInDays": -1}, "grade": "easy", "after": {"status": "learning", "interval": 4, "ease": 2.6, "count": 1, "correct": 1, "repetitions": 1, "lapses": 0, "retention": 78}},
 {"name": "its second time, on the day: again", "word": {"ease": 2.5, "repetitions": 1, "interval": 1, "count": 1, "correct": 1, "lapses": 0, "lastDaysAgo": 1, "dueInDays": 0}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 2, "correct": 1, "repetitions": 0, "lapses": 1, "retention": 38}},
 {"name": "its second time, on the day: hard", "word": {"ease": 2.5, "repetitions": 1, "interval": 1, "count": 1, "correct": 1, "lapses": 0, "lastDaysAgo": 1, "dueInDays": 0}, "grade": "hard", "after": {"status": "learning", "interval": 3, "ease": 2.36, "count": 2, "correct": 2, "repetitions": 2, "lapses": 0, "retention": 78}},
 {"name": "its second time, on the day: good", "word": {"ease": 2.5, "repetitions": 1, "interval": 1, "count": 1, "correct": 1, "lapses": 0, "lastDaysAgo": 1, "dueInDays": 0}, "grade": "good", "after": {"status": "learning", "interval": 6, "ease": 2.5, "count": 2, "correct": 2, "repetitions": 2, "lapses": 0, "retention": 80}},
 {"name": "its second time, on the day: easy", "word": {"ease": 2.5, "repetitions": 1, "interval": 1, "count": 1, "correct": 1, "lapses": 0, "lastDaysAgo": 1, "dueInDays": 0}, "grade": "easy", "after": {"status": "learning", "interval": 6, "ease": 2.6, "count": 2, "correct": 2, "repetitions": 2, "lapses": 0, "retention": 80}},
 {"name": "its third, on the day: again", "word": {"ease": 2.5, "repetitions": 2, "interval": 6, "count": 2, "correct": 2, "lapses": 0, "lastDaysAgo": 6, "dueInDays": 0}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 3, "correct": 2, "repetitions": 0, "lapses": 1, "retention": 50}},
 {"name": "its third, on the day: hard", "word": {"ease": 2.5, "repetitions": 2, "interval": 6, "count": 2, "correct": 2, "lapses": 0, "lastDaysAgo": 6, "dueInDays": 0}, "grade": "hard", "after": {"status": "learning", "interval": 11.328, "ease": 2.36, "count": 3, "correct": 3, "repetitions": 3, "lapses": 0, "retention": 84}},
 {"name": "its third, on the day: good", "word": {"ease": 2.5, "repetitions": 2, "interval": 6, "count": 2, "correct": 2, "lapses": 0, "lastDaysAgo": 6, "dueInDays": 0}, "grade": "good", "after": {"status": "learning", "interval": 15, "ease": 2.5, "count": 3, "correct": 3, "repetitions": 3, "lapses": 0, "retention": 88}},
 {"name": "its third, on the day: easy", "word": {"ease": 2.5, "repetitions": 2, "interval": 6, "count": 2, "correct": 2, "lapses": 0, "lastDaysAgo": 6, "dueInDays": 0}, "grade": "easy", "after": {"status": "learning", "interval": 20.28, "ease": 2.6, "count": 3, "correct": 3, "repetitions": 3, "lapses": 0, "retention": 92}},
 {"name": "one that is hard, three days late: again", "word": {"ease": 1.3, "repetitions": 5, "interval": 12.345, "count": 9, "correct": 5, "lapses": 3, "lastDaysAgo": 15.345, "dueInDays": -3}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 1.3, "count": 10, "correct": 5, "repetitions": 0, "lapses": 4, "retention": 38}},
 {"name": "one that is hard, three days late: hard", "word": {"ease": 1.3, "repetitions": 5, "interval": 12.345, "count": 9, "correct": 5, "lapses": 3, "lastDaysAgo": 15.345, "dueInDays": -3}, "grade": "hard", "after": {"status": "learning", "interval": 12.839, "ease": 1.3, "count": 10, "correct": 6, "repetitions": 6, "lapses": 3, "retention": 56}},
 {"name": "one that is hard, three days late: good", "word": {"ease": 1.3, "repetitions": 5, "interval": 12.345, "count": 9, "correct": 5, "lapses": 3, "lastDaysAgo": 15.345, "dueInDays": -3}, "grade": "good", "after": {"status": "learning", "interval": 16.049, "ease": 1.3, "count": 10, "correct": 6, "repetitions": 6, "lapses": 3, "retention": 58}},
 {"name": "one that is hard, three days late: easy", "word": {"ease": 1.3, "repetitions": 5, "interval": 12.345, "count": 9, "correct": 5, "lapses": 3, "lastDaysAgo": 15.345, "dueInDays": -3}, "grade": "easy", "after": {"status": "mastered", "interval": 22.468, "ease": 1.4, "count": 10, "correct": 6, "repetitions": 6, "lapses": 3, "retention": 64}},
 {"name": "the easiest there is, on the day: again", "word": {"ease": 3.2, "repetitions": 3, "interval": 16, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 16, "dueInDays": 0}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 3, "count": 5, "correct": 4, "repetitions": 0, "lapses": 1, "retention": 60}},
 {"name": "the easiest there is, on the day: hard", "word": {"ease": 3.2, "repetitions": 3, "interval": 16, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 16, "dueInDays": 0}, "grade": "hard", "after": {"status": "learning", "interval": 39.168, "ease": 3.06, "count": 5, "correct": 5, "repetitions": 4, "lapses": 0, "retention": 100}},
 {"name": "the easiest there is, on the day: good", "word": {"ease": 3.2, "repetitions": 3, "interval": 16, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 16, "dueInDays": 0}, "grade": "good", "after": {"status": "learning", "interval": 51.2, "ease": 3.2, "count": 5, "correct": 5, "repetitions": 4, "lapses": 0, "retention": 100}},
 {"name": "the easiest there is, on the day: easy", "word": {"ease": 3.2, "repetitions": 3, "interval": 16, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 16, "dueInDays": 0}, "grade": "easy", "after": {"status": "learning", "interval": 66.56, "ease": 3.2, "count": 5, "correct": 5, "repetitions": 4, "lapses": 0, "retention": 100}},
 {"name": "forgotten ten minutes ago: again", "word": {"ease": 2.3, "repetitions": 0, "interval": 0.007, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 0.0078125, "dueInDays": -0.0008125}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.1, "count": 5, "correct": 3, "repetitions": 0, "lapses": 2, "retention": 45}},
 {"name": "forgotten ten minutes ago: hard", "word": {"ease": 2.3, "repetitions": 0, "interval": 0.007, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 0.0078125, "dueInDays": -0.0008125}, "grade": "hard", "after": {"status": "learning", "interval": 1, "ease": 2.16, "count": 5, "correct": 4, "repetitions": 1, "lapses": 1, "retention": 61}},
 {"name": "forgotten ten minutes ago: good", "word": {"ease": 2.3, "repetitions": 0, "interval": 0.007, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 0.0078125, "dueInDays": -0.0008125}, "grade": "good", "after": {"status": "learning", "interval": 1, "ease": 2.3, "count": 5, "correct": 4, "repetitions": 1, "lapses": 1, "retention": 61}},
 {"name": "forgotten ten minutes ago: easy", "word": {"ease": 2.3, "repetitions": 0, "interval": 0.007, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 0.0078125, "dueInDays": -0.0008125}, "grade": "easy", "after": {"status": "learning", "interval": 4, "ease": 2.4, "count": 5, "correct": 4, "repetitions": 1, "lapses": 1, "retention": 63}},
 {"name": "forgotten, asked again after five minutes: again", "word": {"ease": 2.3, "repetitions": 0, "interval": 0.007, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 0.0035, "dueInDays": 0.0035}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.1, "count": 5, "correct": 3, "repetitions": 0, "lapses": 2, "retention": 45}},
 {"name": "forgotten, asked again after five minutes: hard", "word": {"ease": 2.3, "repetitions": 0, "interval": 0.007, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 0.0035, "dueInDays": 0.0035}, "grade": "hard", "after": {"status": "learning", "interval": 0.504, "ease": 2.16, "count": 5, "correct": 4, "repetitions": 1, "lapses": 1, "retention": 60}},
 {"name": "forgotten, asked again after five minutes: good", "word": {"ease": 2.3, "repetitions": 0, "interval": 0.007, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 0.0035, "dueInDays": 0.0035}, "grade": "good", "after": {"status": "learning", "interval": 0.504, "ease": 2.3, "count": 5, "correct": 4, "repetitions": 1, "lapses": 1, "retention": 60}},
 {"name": "forgotten, asked again after five minutes: easy", "word": {"ease": 2.3, "repetitions": 0, "interval": 0.007, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 0.0035, "dueInDays": 0.0035}, "grade": "easy", "after": {"status": "learning", "interval": 2.004, "ease": 2.4, "count": 5, "correct": 4, "repetitions": 1, "lapses": 1, "retention": 62}},
 {"name": "asked a quarter of the way: again", "word": {"ease": 2.5, "repetitions": 3, "interval": 20, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 5, "dueInDays": 15}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 5, "correct": 3, "repetitions": 0, "lapses": 2, "retention": 45}},
 {"name": "asked a quarter of the way: hard", "word": {"ease": 2.5, "repetitions": 3, "interval": 20, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 5, "dueInDays": 15}, "grade": "hard", "after": {"status": "learning", "interval": 24.44, "ease": 2.36, "count": 5, "correct": 4, "repetitions": 3, "lapses": 1, "retention": 80}},
 {"name": "asked a quarter of the way: good", "word": {"ease": 2.5, "repetitions": 3, "interval": 20, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 5, "dueInDays": 15}, "grade": "good", "after": {"status": "learning", "interval": 27.5, "ease": 2.5, "count": 5, "correct": 4, "repetitions": 3, "lapses": 1, "retention": 83}},
 {"name": "asked a quarter of the way: easy", "word": {"ease": 2.5, "repetitions": 3, "interval": 20, "count": 4, "correct": 3, "lapses": 1, "lastDaysAgo": 5, "dueInDays": 15}, "grade": "easy", "after": {"status": "learning", "interval": 31.9, "ease": 2.6, "count": 5, "correct": 4, "repetitions": 3, "lapses": 1, "retention": 85}},
 {"name": "asked half way: again", "word": {"ease": 2.5, "repetitions": 3, "interval": 20, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 10, "dueInDays": 10}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 5, "correct": 4, "repetitions": 0, "lapses": 1, "retention": 60}},
 {"name": "asked half way: hard", "word": {"ease": 2.5, "repetitions": 3, "interval": 20, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 10, "dueInDays": 10}, "grade": "hard", "after": {"status": "learning", "interval": 28.88, "ease": 2.36, "count": 5, "correct": 5, "repetitions": 4, "lapses": 0, "retention": 99}},
 {"name": "asked half way: good", "word": {"ease": 2.5, "repetitions": 3, "interval": 20, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 10, "dueInDays": 10}, "grade": "good", "after": {"status": "learning", "interval": 35, "ease": 2.5, "count": 5, "correct": 5, "repetitions": 4, "lapses": 0, "retention": 100}},
 {"name": "asked half way: easy", "word": {"ease": 2.5, "repetitions": 3, "interval": 20, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 10, "dueInDays": 10}, "grade": "easy", "after": {"status": "learning", "interval": 43.8, "ease": 2.6, "count": 5, "correct": 5, "repetitions": 4, "lapses": 0, "retention": 100}},
 {"name": "asked three quarters of the way: again", "word": {"ease": 2.36, "repetitions": 4, "interval": 14.16, "count": 6, "correct": 5, "lapses": 1, "lastDaysAgo": 10.62, "dueInDays": 3.54}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.16, "count": 7, "correct": 5, "repetitions": 0, "lapses": 2, "retention": 54}},
 {"name": "asked three quarters of the way: hard", "word": {"ease": 2.36, "repetitions": 4, "interval": 14.16, "count": 6, "correct": 5, "lapses": 1, "lastDaysAgo": 10.62, "dueInDays": 3.54}, "grade": "hard", "after": {"status": "mastered", "interval": 22.401, "ease": 2.22, "count": 7, "correct": 6, "repetitions": 5, "lapses": 1, "retention": 83}},
 {"name": "asked three quarters of the way: good", "word": {"ease": 2.36, "repetitions": 4, "interval": 14.16, "count": 6, "correct": 5, "lapses": 1, "lastDaysAgo": 10.62, "dueInDays": 3.54}, "grade": "good", "after": {"status": "mastered", "interval": 28.603, "ease": 2.36, "count": 7, "correct": 6, "repetitions": 5, "lapses": 1, "retention": 88}},
 {"name": "asked three quarters of the way: easy", "word": {"ease": 2.36, "repetitions": 4, "interval": 14.16, "count": 6, "correct": 5, "lapses": 1, "lastDaysAgo": 10.62, "dueInDays": 3.54}, "grade": "easy", "after": {"status": "mastered", "interval": 37.503, "ease": 2.46, "count": 7, "correct": 6, "repetitions": 5, "lapses": 1, "retention": 89}},
 {"name": "asked again within minutes: again", "word": {"ease": 2.5, "repetitions": 4, "interval": 37.5, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 0.004, "dueInDays": 37.496}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 6, "correct": 5, "repetitions": 0, "lapses": 1, "retention": 63}},
 {"name": "asked again within minutes: hard", "word": {"ease": 2.5, "repetitions": 4, "interval": 37.5, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 0.004, "dueInDays": 37.496}, "grade": "hard", "after": {"status": "learning", "interval": 37.504, "ease": 2.36, "count": 6, "correct": 6, "repetitions": 4, "lapses": 0, "retention": 100}},
 {"name": "asked again within minutes: good", "word": {"ease": 2.5, "repetitions": 4, "interval": 37.5, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 0.004, "dueInDays": 37.496}, "grade": "good", "after": {"status": "learning", "interval": 37.506, "ease": 2.5, "count": 6, "correct": 6, "repetitions": 4, "lapses": 0, "retention": 100}},
 {"name": "asked again within minutes: easy", "word": {"ease": 2.5, "repetitions": 4, "interval": 37.5, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 0.004, "dueInDays": 37.496}, "grade": "easy", "after": {"status": "learning", "interval": 37.51, "ease": 2.6, "count": 6, "correct": 6, "repetitions": 4, "lapses": 0, "retention": 100}},
 {"name": "asked early on its first day: again", "word": {"ease": 2.5, "repetitions": 1, "interval": 1, "count": 1, "correct": 1, "lapses": 0, "lastDaysAgo": 0.25, "dueInDays": 0.75}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 2, "correct": 1, "repetitions": 0, "lapses": 1, "retention": 38}},
 {"name": "asked early on its first day: hard", "word": {"ease": 2.5, "repetitions": 1, "interval": 1, "count": 1, "correct": 1, "lapses": 0, "lastDaysAgo": 0.25, "dueInDays": 0.75}, "grade": "hard", "after": {"status": "learning", "interval": 1.5, "ease": 2.36, "count": 2, "correct": 2, "repetitions": 1, "lapses": 0, "retention": 76}},
 {"name": "asked early on its first day: good", "word": {"ease": 2.5, "repetitions": 1, "interval": 1, "count": 1, "correct": 1, "lapses": 0, "lastDaysAgo": 0.25, "dueInDays": 0.75}, "grade": "good", "after": {"status": "learning", "interval": 2.25, "ease": 2.5, "count": 2, "correct": 2, "repetitions": 1, "lapses": 0, "retention": 77}},
 {"name": "asked early on its first day: easy", "word": {"ease": 2.5, "repetitions": 1, "interval": 1, "count": 1, "correct": 1, "lapses": 0, "lastDaysAgo": 0.25, "dueInDays": 0.75}, "grade": "easy", "after": {"status": "learning", "interval": 2.25, "ease": 2.6, "count": 2, "correct": 2, "repetitions": 1, "lapses": 0, "retention": 77}},
 {"name": "a thousandth and a half: again", "word": {"ease": 2.5, "repetitions": 3, "interval": 1.001, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 1.001, "dueInDays": 0}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 5, "correct": 4, "repetitions": 0, "lapses": 1, "retention": 60}},
 {"name": "a thousandth and a half: hard", "word": {"ease": 2.5, "repetitions": 3, "interval": 1.001, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 1.001, "dueInDays": 0}, "grade": "hard", "after": {"status": "learning", "interval": 1.89, "ease": 2.36, "count": 5, "correct": 5, "repetitions": 4, "lapses": 0, "retention": 77}},
 {"name": "a thousandth and a half: good", "word": {"ease": 2.5, "repetitions": 3, "interval": 1.001, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 1.001, "dueInDays": 0}, "grade": "good", "after": {"status": "learning", "interval": 2.503, "ease": 2.5, "count": 5, "correct": 5, "repetitions": 4, "lapses": 0, "retention": 77}},
 {"name": "a thousandth and a half: easy", "word": {"ease": 2.5, "repetitions": 3, "interval": 1.001, "count": 4, "correct": 4, "lapses": 0, "lastDaysAgo": 1.001, "dueInDays": 0}, "grade": "easy", "after": {"status": "learning", "interval": 3.383, "ease": 2.6, "count": 5, "correct": 5, "repetitions": 4, "lapses": 0, "retention": 78}},
 {"name": "another half to round: again", "word": {"ease": 2.5, "repetitions": 3, "interval": 1.075, "count": 4, "correct": 2, "lapses": 2, "lastDaysAgo": 1.075, "dueInDays": 0}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 5, "correct": 2, "repetitions": 0, "lapses": 3, "retention": 30}},
 {"name": "another half to round: hard", "word": {"ease": 2.5, "repetitions": 3, "interval": 1.075, "count": 4, "correct": 2, "lapses": 2, "lastDaysAgo": 1.075, "dueInDays": 0}, "grade": "hard", "after": {"status": "learning", "interval": 2.03, "ease": 2.36, "count": 5, "correct": 3, "repetitions": 4, "lapses": 2, "retention": 47}},
 {"name": "another half to round: good", "word": {"ease": 2.5, "repetitions": 3, "interval": 1.075, "count": 4, "correct": 2, "lapses": 2, "lastDaysAgo": 1.075, "dueInDays": 0}, "grade": "good", "after": {"status": "learning", "interval": 2.688, "ease": 2.5, "count": 5, "correct": 3, "repetitions": 4, "lapses": 2, "retention": 47}},
 {"name": "another half to round: easy", "word": {"ease": 2.5, "repetitions": 3, "interval": 1.075, "count": 4, "correct": 2, "lapses": 2, "lastDaysAgo": 1.075, "dueInDays": 0}, "grade": "easy", "after": {"status": "learning", "interval": 3.634, "ease": 2.6, "count": 5, "correct": 3, "repetitions": 4, "lapses": 2, "retention": 48}},
 {"name": "on the edge of being mastered: again", "word": {"ease": 2.5, "repetitions": 4, "interval": 8.4, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 8.4, "dueInDays": 0}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 6, "correct": 5, "repetitions": 0, "lapses": 1, "retention": 63}},
 {"name": "on the edge of being mastered: hard", "word": {"ease": 2.5, "repetitions": 4, "interval": 8.4, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 8.4, "dueInDays": 0}, "grade": "hard", "after": {"status": "learning", "interval": 15.859, "ease": 2.36, "count": 6, "correct": 6, "repetitions": 5, "lapses": 0, "retention": 88}},
 {"name": "on the edge of being mastered: good", "word": {"ease": 2.5, "repetitions": 4, "interval": 8.4, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 8.4, "dueInDays": 0}, "grade": "good", "after": {"status": "mastered", "interval": 21, "ease": 2.5, "count": 6, "correct": 6, "repetitions": 5, "lapses": 0, "retention": 93}},
 {"name": "on the edge of being mastered: easy", "word": {"ease": 2.5, "repetitions": 4, "interval": 8.4, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 8.4, "dueInDays": 0}, "grade": "easy", "after": {"status": "mastered", "interval": 28.392, "ease": 2.6, "count": 6, "correct": 6, "repetitions": 5, "lapses": 0, "retention": 99}},
 {"name": "just short of it: again", "word": {"ease": 2.5, "repetitions": 4, "interval": 8.399, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 8.399, "dueInDays": 0}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 6, "correct": 5, "repetitions": 0, "lapses": 1, "retention": 63}},
 {"name": "just short of it: hard", "word": {"ease": 2.5, "repetitions": 4, "interval": 8.399, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 8.399, "dueInDays": 0}, "grade": "hard", "after": {"status": "learning", "interval": 15.857, "ease": 2.36, "count": 6, "correct": 6, "repetitions": 5, "lapses": 0, "retention": 88}},
 {"name": "just short of it: good", "word": {"ease": 2.5, "repetitions": 4, "interval": 8.399, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 8.399, "dueInDays": 0}, "grade": "good", "after": {"status": "learning", "interval": 20.998, "ease": 2.5, "count": 6, "correct": 6, "repetitions": 5, "lapses": 0, "retention": 92}},
 {"name": "just short of it: easy", "word": {"ease": 2.5, "repetitions": 4, "interval": 8.399, "count": 5, "correct": 5, "lapses": 0, "lastDaysAgo": 8.399, "dueInDays": 0}, "grade": "easy", "after": {"status": "mastered", "interval": 28.389, "ease": 2.6, "count": 6, "correct": 6, "repetitions": 5, "lapses": 0, "retention": 99}},
 {"name": "mastered, out for four months: again", "word": {"ease": 2.8, "repetitions": 8, "interval": 120.5, "count": 12, "correct": 11, "lapses": 1, "lastDaysAgo": 121.5, "dueInDays": -1}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.6, "count": 13, "correct": 11, "repetitions": 0, "lapses": 2, "retention": 63}},
 {"name": "mastered, out for four months: hard", "word": {"ease": 2.8, "repetitions": 8, "interval": 120.5, "count": 12, "correct": 11, "lapses": 1, "lastDaysAgo": 121.5, "dueInDays": -1}, "grade": "hard", "after": {"status": "mastered", "interval": 256.424, "ease": 2.66, "count": 13, "correct": 12, "repetitions": 9, "lapses": 1, "retention": 94}},
 {"name": "mastered, out for four months: good", "word": {"ease": 2.8, "repetitions": 8, "interval": 120.5, "count": 12, "correct": 11, "lapses": 1, "lastDaysAgo": 121.5, "dueInDays": -1}, "grade": "good", "after": {"status": "mastered", "interval": 337.4, "ease": 2.8, "count": 13, "correct": 12, "repetitions": 9, "lapses": 1, "retention": 94}},
 {"name": "mastered, out for four months: easy", "word": {"ease": 2.8, "repetitions": 8, "interval": 120.5, "count": 12, "correct": 11, "lapses": 1, "lastDaysAgo": 121.5, "dueInDays": -1}, "grade": "easy", "after": {"status": "mastered", "interval": 454.285, "ease": 2.9, "count": 13, "correct": 12, "repetitions": 9, "lapses": 1, "retention": 94}},
 {"name": "mastered, asked early: again", "word": {"ease": 2.8, "repetitions": 8, "interval": 120.5, "count": 12, "correct": 11, "lapses": 1, "lastDaysAgo": 90.375, "dueInDays": 30.125}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.6, "count": 13, "correct": 11, "repetitions": 0, "lapses": 2, "retention": 63}},
 {"name": "mastered, asked early: hard", "word": {"ease": 2.8, "repetitions": 8, "interval": 120.5, "count": 12, "correct": 11, "lapses": 1, "lastDaysAgo": 90.375, "dueInDays": 30.125}, "grade": "hard", "after": {"status": "mastered", "interval": 222.443, "ease": 2.66, "count": 13, "correct": 12, "repetitions": 9, "lapses": 1, "retention": 94}},
 {"name": "mastered, asked early: good", "word": {"ease": 2.8, "repetitions": 8, "interval": 120.5, "count": 12, "correct": 11, "lapses": 1, "lastDaysAgo": 90.375, "dueInDays": 30.125}, "grade": "good", "after": {"status": "mastered", "interval": 283.175, "ease": 2.8, "count": 13, "correct": 12, "repetitions": 9, "lapses": 1, "retention": 94}},
 {"name": "mastered, asked early: easy", "word": {"ease": 2.8, "repetitions": 8, "interval": 120.5, "count": 12, "correct": 11, "lapses": 1, "lastDaysAgo": 90.375, "dueInDays": 30.125}, "grade": "easy", "after": {"status": "mastered", "interval": 370.839, "ease": 2.9, "count": 13, "correct": 12, "repetitions": 9, "lapses": 1, "retention": 94}},
 {"name": "a count of half right: again", "word": {"ease": 2.5, "repetitions": 2, "interval": 12, "count": 3, "correct": 1, "lapses": 2, "lastDaysAgo": 12, "dueInDays": 0}, "grade": "again", "after": {"status": "learning", "interval": 0.007, "ease": 2.3, "count": 4, "correct": 1, "repetitions": 0, "lapses": 3, "retention": 19}},
 {"name": "a count of half right: hard", "word": {"ease": 2.5, "repetitions": 2, "interval": 12, "count": 3, "correct": 1, "lapses": 2, "lastDaysAgo": 12, "dueInDays": 0}, "grade": "hard", "after": {"status": "learning", "interval": 22.656, "ease": 2.36, "count": 4, "correct": 2, "repetitions": 3, "lapses": 2, "retention": 56}},
 {"name": "a count of half right: good", "word": {"ease": 2.5, "repetitions": 2, "interval": 12, "count": 3, "correct": 1, "lapses": 2, "lastDaysAgo": 12, "dueInDays": 0}, "grade": "good", "after": {"status": "learning", "interval": 30, "ease": 2.5, "count": 4, "correct": 2, "repetitions": 3, "lapses": 2, "retention": 63}},
 {"name": "a count of half right: easy", "word": {"ease": 2.5, "repetitions": 2, "interval": 12, "count": 3, "correct": 1, "lapses": 2, "lastDaysAgo": 12, "dueInDays": 0}, "grade": "easy", "after": {"status": "learning", "interval": 40.56, "ease": 2.6, "count": 4, "correct": 2, "repetitions": 3, "lapses": 2, "retention": 63}}
]$words$::jsonb) loop
  w := c -> 'word'; a := c -> 'after';
  insert into public.vocabulary_items(user_id, word, translation, word_language, translation_language,
   review_ease, review_repetitions, review_interval, review_count, correct_count, review_lapses, last_reviewed_at, next_review_at)
  values (u, c ->> 'name', '測試', 'en', 'zh-TW',
   (w ->> 'ease')::numeric, (w ->> 'repetitions')::int, (w ->> 'interval')::numeric, (w ->> 'count')::int, (w ->> 'correct')::int, (w ->> 'lapses')::int,
   given - (w ->> 'lastDaysAgo')::numeric * interval '1 day', given + (w ->> 'dueInDays')::numeric * interval '1 day')
  returning id into v;
  s := public.save_review_answer(v, c ->> 'grade', gen_random_uuid(), given);
  perform pg_temp.check(s ->> 'status' = a ->> 'status'
   and (s ->> 'review_interval')::numeric = (a ->> 'interval')::numeric
   and (s ->> 'review_ease')::numeric = (a ->> 'ease')::numeric
   and (s ->> 'review_count')::int = (a ->> 'count')::int
   and (s ->> 'correct_count')::int = (a ->> 'correct')::int
   and (s ->> 'review_repetitions')::int = (a ->> 'repetitions')::int
   and (s ->> 'review_lapses')::int = (a ->> 'lapses')::int
   and (s ->> 'retention_score')::int = (a ->> 'retention')::int
   and s ->> 'last_review_grade' = c ->> 'grade'
   and (s ->> 'last_reviewed_at')::timestamptz = given
   and (s ->> 'next_review_at')::timestamptz = given + (a ->> 'interval')::numeric * interval '1 day', (c ->> 'name') || ': ' || s::text);
 end loop;
end $$;

do $$
declare
 a uuid := pg_temp.reader();
 b uuid := pg_temp.reader();
 w uuid[];
 more uuid[];
 one uuid;
 r uuid := gen_random_uuid();
 k uuid := gen_random_uuid();
 k2 uuid := gen_random_uuid();
 given timestamptz := date_trunc('second', now()) - interval '26 hours';
 s jsonb;
 before jsonb;
 last jsonb;
 v_refused boolean;
 i integer;
begin
 perform set_config('request.jwt.claim.sub', a::text, true);
 select array_agg(pg_temp.keep(a, 'audit' || n) order by n) into w from generate_series(1, 14) n;

 -- Now, with an id of its own: as an answer always was.
 s := public.save_review_answer(w[1], 'good', k);
 perform pg_temp.check((s ->> 'energy')::int = 3 and (s ->> 'review_count')::int = 1 and (s ->> 'review_interval')::numeric = 1, 'an answer given now');
 perform pg_temp.check(abs(extract(epoch from (s ->> 'last_reviewed_at')::timestamptz - clock_timestamp())) < 60, 'is of now');
 perform pg_temp.check(exists (select 1 from public.review_events where id = k and vocabulary_item_id = w[1] and user_id = a), 'its id is its row''s');

 -- Its reply lost on the way: sent again, late, by a phone whose clock is ahead or behind.
 foreach given in array array[now() + interval '5 minutes', now() - interval '5 minutes'] loop
  last := public.save_review_answer(w[1], 'good', k, given);
  perform pg_temp.check(last - 'energy' = s - 'energy' and last -> 'energy' = 'null'::jsonb, 'the same answer again: the word as it stands, and nothing more');
 end loop;
 perform pg_temp.check(pg_temp.answers(w[1]) = 1 and pg_temp.paid(a) = 3, 'counted once, paid once');

 -- Late: the word's schedule and the answer's row are of when it was given; it is paid today.
 given := date_trunc('second', now()) - interval '26 hours';
 s := public.save_review_answer(w[2], 'easy', gen_random_uuid(), given);
 perform pg_temp.check((s ->> 'last_reviewed_at')::timestamptz = given and (s ->> 'next_review_at')::timestamptz = given + interval '4 days', 'from when it was given');
 perform pg_temp.check((select created_at = given from public.review_events where vocabulary_item_id = w[2]), 'and written down so');
 perform pg_temp.check((select updated_at > now() - interval '1 minute' and last_review_grade = 'easy' from public.vocabulary_items where id = w[2]), 'the row itself changed just now, and keeps the answer');
 perform pg_temp.check((s ->> 'energy')::int = 3 and exists (select 1 from public.yumi_energy_ledger where user_id = a and kind = 'review'
  and source_key = 'word:' || public.ai_quota_local_day(a) || ':' || w[2]), 'paid the day it arrives');

 -- Several of one word, in the order they were given.
 s := public.save_review_answer(w[3], 'again', gen_random_uuid(), given);
 s := public.save_review_answer(w[3], 'good', gen_random_uuid(), given + interval '12 minutes');
 perform pg_temp.check((s ->> 'review_count')::int = 2 and (s ->> 'review_lapses')::int = 1 and (s ->> 'review_interval')::numeric = 1 and s -> 'energy' = 'null'::jsonb, 'both count, one is paid');

 -- Given before the answer the word last had: overtaken, and not written down.
 before := s;
 s := public.save_review_answer(w[3], 'easy', gen_random_uuid(), given + interval '5 minutes');
 perform pg_temp.check(s - 'energy' = before - 'energy' and pg_temp.answers(w[3]) = 2, 'an older answer changes nothing');
 perform pg_temp.check((select last_review_grade = 'good' from public.vocabulary_items where id = w[3]), 'and is not the word''s last');

 -- A clock that is wrong: never later than now, never over thirty days ago.
 s := public.save_review_answer(w[4], 'good', gen_random_uuid(), now() + interval '3 days');
 perform pg_temp.check((s ->> 'last_reviewed_at')::timestamptz <= clock_timestamp(), 'not in the future');
 s := public.save_review_answer(w[5], 'good', gen_random_uuid(), now() - interval '400 days');
 perform pg_temp.check((s ->> 'last_reviewed_at')::timestamptz between clock_timestamp() - interval '30 days 1 minute' and clock_timestamp() - interval '29 days 23 hours', 'thirty days at most');

 -- A round played with no signal: opened late, its answers late, its own part with the last.
 perform public.begin_yumi_review_round(r, w[6:11]);
 for i in 6..11 loop
  last := public.save_review_answer(w[i], case when i = 7 then 'again' else 'good' end, case when i = 11 then k2 else gen_random_uuid() end, given + i * interval '10 seconds', r);
  perform pg_temp.check((last ->> 'energy')::int = 3 and (last ? 'bonus') = (i = 11), 'each card pays, and the bonus comes with the last');
 end loop;
 perform pg_temp.check((last ->> 'bonus')::int = 6 and (last ->> 'last_reviewed_at')::timestamptz = given + interval '110 seconds', 'six words: six more, late as well');
 i := pg_temp.paid(a);
 perform pg_temp.check(public.save_review_answer(w[11], 'good', k2, given + interval '110 seconds', r) = last and pg_temp.paid(a) = i, 'the last card again: the same words, and nothing more');

 -- A round no one opened, a card that is not in it, somebody else's: the answer counts all the same.
 s := public.save_review_answer(w[12], 'good', gen_random_uuid(), given, gen_random_uuid());
 perform pg_temp.check((s ->> 'review_count')::int = 1 and (s ->> 'energy')::int = 3 and not s ? 'bonus', 'no such round');
 s := public.save_review_answer(w[13], 'good', gen_random_uuid(), given, r);
 perform pg_temp.check((s ->> 'review_count')::int = 1 and not s ? 'bonus', 'not one of its cards');

 -- A word deleted meanwhile, and another reader's: as if it were not there.
 delete from public.vocabulary_items where id = w[14];
 v_refused := false;
 begin perform public.save_review_answer(w[14], 'good', gen_random_uuid(), given); exception when no_data_found then v_refused := true; end;
 perform pg_temp.check(v_refused, 'a word that is gone');
 perform set_config('request.jwt.claim.sub', b::text, true);
 more := array[pg_temp.keep(b, 'audit'), pg_temp.keep(b, 'audit two')];
 v_refused := false;
 begin perform public.save_review_answer(w[1], 'good', gen_random_uuid(), given); exception when no_data_found then v_refused := true; end;
 perform pg_temp.check(v_refused, 'only one''s own words');
 s := public.save_review_answer(more[1], 'good', gen_random_uuid(), given, r);
 perform pg_temp.check((s ->> 'review_count')::int = 1 and not s ? 'bonus', 'and one''s own rounds');

 -- What it will not take.
 v_refused := false;
 begin perform public.save_review_answer(more[2], 'good', null); exception when invalid_parameter_value then v_refused := true; end;
 perform pg_temp.check(v_refused, 'an answer with no id');
 v_refused := false;
 begin perform public.save_review_answer(more[2], 'fine', gen_random_uuid()); exception when invalid_parameter_value then v_refused := true; end;
 perform pg_temp.check(v_refused and pg_temp.answers(more[2]) = 0, 'a grade there is not');
 perform set_config('request.jwt.claim.sub', '', true);
 v_refused := false;
 begin perform public.save_review_answer(more[2], 'good', gen_random_uuid()); exception when insufficient_privilege then v_refused := true; end;
 perform pg_temp.check(v_refused, 'nor anyone signed out');

 -- The two older ways in answer as they did.
 perform set_config('request.jwt.claim.sub', b::text, true);
 s := public.save_review_result_atomic(more[2], 'good');
 perform pg_temp.check((s ->> 'review_count')::int = 1 and (s ->> 'energy')::int = 3 and (s ->> 'review_interval')::numeric = 1, 'save_review_result_atomic');
 perform public.save_review_result_atomic(more[2], 'good');
 perform pg_temp.check(pg_temp.answers(more[2]) = 2, 'and each of its answers is one');
 r := gen_random_uuid();
 perform public.begin_yumi_review_round(r, more[1:1]);
 s := public.grade_yumi_review_round(r, more[1], 'good');
 perform pg_temp.check((s ->> 'review_count')::int = 2 and (s ->> 'bonus')::int = 0 and public.grade_yumi_review_round(r, more[1], 'good') = s, 'grade_yumi_review_round');

 -- Who may ask.
 perform pg_temp.check(has_function_privilege('authenticated', 'public.save_review_answer(uuid, text, uuid, timestamptz, uuid)', 'execute')
  and has_function_privilege('authenticated', 'private.save_review_answer(uuid, text, uuid, timestamptz, uuid)', 'execute'), 'a reader may');
 perform pg_temp.check(not has_function_privilege('anon', 'public.save_review_answer(uuid, text, uuid, timestamptz, uuid)', 'execute')
  and not has_function_privilege('anon', 'private.save_review_answer(uuid, text, uuid, timestamptz, uuid)', 'execute'), 'nobody else');
 perform pg_temp.check(not has_function_privilege('authenticated', 'private.apply_review_result_atomic(uuid, text, uuid, timestamptz)', 'execute')
  and not has_function_privilege('authenticated', 'private.grade_yumi_review_round(uuid, uuid, text, uuid, timestamptz)', 'execute'), 'and by that one door');
end $$;

rollback;
select 'late reviews: all passed' as result;
