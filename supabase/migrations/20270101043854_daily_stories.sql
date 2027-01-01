-- One short story a day out of the words that are due (Chi, 2026-12-31:
-- 「今天的小故事：把今天要複習的字寫成一小篇，點字可以查、可以聽，讀完就算複習
-- 過。每天一篇，用 AI 免費額度。」).
--
-- Written once, by the server (app/api/story), and kept, so that opening it
-- again costs nothing and every device of the reader has the same one. What a
-- day is, is the reader's own, as for the rest of their AI allowance
-- (ai_quota_local_day).
--
-- The words it is made of are still reviewed by save_review_answer, one by
-- one, like any card: this table knows nothing of schedules or of what is
-- paid. `read_at` only says it has been read to its end.
--
-- A week of them is kept: one is still on the screen after midnight, and a
-- phone that was offline may say later that it was read.

create table if not exists public.daily_stories (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  language text not null,
  meaning_language text not null,
  title text not null check (char_length(title) between 1 and 200),
  title_meaning text check (char_length(title_meaning) <= 200),
  -- [{"text", "meaning"}, …], in order.
  sentences jsonb not null check (jsonb_typeof(sentences) = 'array' and pg_column_size(sentences) < 20000),
  -- [{"id", "term", "meaning", "at": [{"sentence", "start", "end"}, …]}, …]: where each word stands.
  words jsonb not null check (jsonb_typeof(words) = 'array' and pg_column_size(words) < 20000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  primary key (user_id, day)
);
comment on table public.daily_stories is
  'The day''s short story for a reader, out of words due for review. Written by the server, once a day; kept a week.';

alter table public.daily_stories enable row level security;

drop policy if exists "Readers see their own stories" on public.daily_stories;
create policy "Readers see their own stories" on public.daily_stories
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Readers say they have read their own stories" on public.daily_stories;
create policy "Readers say they have read their own stories" on public.daily_stories
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Read, and said to be read; never written or changed by a browser.
revoke all on public.daily_stories from public, anon, authenticated;
grant select on public.daily_stories to authenticated;
grant update (read_at) on public.daily_stories to authenticated;
grant all on public.daily_stories to service_role;

-- Today's, if it has been written; nothing otherwise. What day it is for a
-- reader is not a browser's to ask, so the looking is done in `private`.
create or replace function private.todays_story() returns setof public.daily_stories
language sql stable security definer set search_path = '' as $$
  select s.*
    from public.daily_stories s
   where s.user_id = (select auth.uid())
     and s.day = public.ai_quota_local_day((select auth.uid()));
$$;
revoke all on function private.todays_story() from public, anon;
grant execute on function private.todays_story() to authenticated;

create or replace function public.todays_story() returns setof public.daily_stories
language sql stable security invoker set search_path = '' as $$
  select * from private.todays_story();
$$;
revoke all on function public.todays_story() from public, anon;
grant execute on function public.todays_story() to authenticated;

-- Keeps the one just written. Two asked for at once are one story: whoever
-- comes second is given the first.
create or replace function public.keep_daily_story(
  p_user_id uuid,
  p_language text,
  p_meaning_language text,
  p_title text,
  p_title_meaning text,
  p_sentences jsonb,
  p_words jsonb
) returns setof public.daily_stories
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_day date := public.ai_quota_local_day(p_user_id);
begin
  delete from public.daily_stories s where s.user_id = p_user_id and s.day < v_day - 7;
  insert into public.daily_stories (user_id, day, language, meaning_language, title, title_meaning, sentences, words)
  values (p_user_id, v_day, p_language, p_meaning_language, p_title, p_title_meaning, p_sentences, p_words)
  on conflict (user_id, day) do nothing;
  return query select s.* from public.daily_stories s where s.user_id = p_user_id and s.day = v_day;
end;
$$;
revoke all on function public.keep_daily_story(uuid, text, text, text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.keep_daily_story(uuid, text, text, text, text, jsonb, jsonb) to service_role;
