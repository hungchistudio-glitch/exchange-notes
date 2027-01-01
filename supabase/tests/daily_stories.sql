-- One short story a day (supabase/migrations/*_daily_stories.sql).
-- Synthetic readers only, and everything rolls back: safe on a local database
-- and on production.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/daily_stories.sql
--
-- Any failed expectation raises, which aborts the transaction; the last line
-- printed is "daily stories: all passed" only when every check held.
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

create function pg_temp.write(p_user uuid, p_title text) returns public.daily_stories language sql as $$
 select * from public.keep_daily_story(p_user, 'en', 'zh-TW', p_title, '標題', '[{"text":"A long journey.","meaning":"一段長路。"}]'::jsonb, '[]'::jsonb);
$$;

do $$
declare
 a uuid := pg_temp.reader();
 b uuid := pg_temp.reader();
 story public.daily_stories;
 v_refused boolean;
 n integer;
begin
 -- The reader's own day, not the server's: fourteen hours ahead of UTC it is often tomorrow there.
 insert into public.notification_preferences(user_id, time_zone) values (a, 'Pacific/Kiritimati')
  on conflict (user_id) do update set time_zone = excluded.time_zone;
 story := pg_temp.write(a, 'First');
 perform pg_temp.check(story.day = (now() at time zone 'Pacific/Kiritimati')::date, 'a story is of the reader''s own day');
 perform pg_temp.check(story.read_at is null, 'a new story has not been read');

 -- One a day.
 story := pg_temp.write(a, 'Second');
 perform pg_temp.check(story.title = 'First', 'a second story the same day is the first again');
 select count(*) into n from public.daily_stories where user_id = a;
 perform pg_temp.check(n = 1, 'one row a day');

 -- A week of them.
 update public.daily_stories set day = day - 8 where user_id = a;
 story := pg_temp.write(a, 'Third');
 perform pg_temp.check(story.title = 'Third', 'the next day has its own');
 select count(*) into n from public.daily_stories where user_id = a;
 perform pg_temp.check(n = 1, 'one older than a week is gone');

 perform pg_temp.write(b, 'Theirs');

 -- As the reader's own browser.
 perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
 set local role authenticated;
 select count(*) into n from public.daily_stories;
 perform pg_temp.check(n = 1, 'a reader sees only their own');
 select * into story from public.todays_story();
 perform pg_temp.check(story.title = 'Third', 'today''s is found');

 update public.daily_stories set read_at = now() where day = story.day;
 get diagnostics n = row_count;
 perform pg_temp.check(n = 1, 'it can be said to be read, and only their own');

 begin
  update public.daily_stories set title = 'Mine';
  v_refused := false;
 exception when insufficient_privilege then v_refused := true; end;
 perform pg_temp.check(v_refused, 'a browser cannot rewrite one');

 begin
  insert into public.daily_stories(user_id, day, language, meaning_language, title, sentences, words) values (a, current_date + 9, 'en', 'zh-TW', 'Mine', '[]', '[]');
  v_refused := false;
 exception when insufficient_privilege then v_refused := true; end;
 perform pg_temp.check(v_refused, 'nor add one');

 begin
  perform public.keep_daily_story(a, 'en', 'zh-TW', 'Mine', null, '[]', '[]');
  v_refused := false;
 exception when insufficient_privilege then v_refused := true; end;
 perform pg_temp.check(v_refused, 'nor ask the server''s own function to');
 reset role;

 set local role anon;
 begin
  perform count(*) from public.daily_stories;
  v_refused := false;
 exception when insufficient_privilege then v_refused := true; end;
 perform pg_temp.check(v_refused, 'nobody signed out sees any');
 reset role;

 -- Nobody's left behind.
 delete from auth.users where id = a;
 select count(*) into n from public.daily_stories where user_id = a;
 perform pg_temp.check(n = 0, 'they go with the account');
end $$;

select 'daily stories: all passed' as result;
rollback;
