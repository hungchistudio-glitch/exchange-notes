-- What production had and this directory did not (2026-12-29)
--
-- The nightly copy (20261229150000_nightly_backup) keeps what is in the
-- database; its structure comes from this directory. So the directory was run
-- from nothing and compared with production, definition by definition, and
-- some of what the app stands on was in the dashboard only: the trigger that
-- gives a new account its profile, live updates of messages, two of the four
-- buckets, six of the policies on files. An app restored without them opens,
-- and then nobody new can sign in to it.
--
-- Written from production's own definitions. Everything asks first whether it
-- is there, so on production this file changes nothing: applying it there only
-- records it. `tests/backupRehearsal.test.ts` holds that a database made from
-- this directory has them.

-- ── A profile for every new account ──────────────────────────────────────

do $$ begin
  if not exists (
    select 1 from pg_catalog.pg_trigger
     where tgrelid = 'auth.users'::regclass and tgname = 'on_auth_user_created'
  ) then
    create trigger on_auth_user_created
      after insert on auth.users
      for each row execute function public.handle_new_user();
  end if;
end $$;

-- ── Messages as they are sent ────────────────────────────────────────────

do $$ begin
  if not exists (
    select 1 from pg_catalog.pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ── Buckets ──────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif', 'image/avif']),
  ('message-attachments', 'message-attachments', false, 10485760,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/gif'])
on conflict (id) do nothing;

-- 20260831022419 wrote this one down without its limits.
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'vocabulary-images' and file_size_limit is null and allowed_mime_types is null;

-- ── Who may write and read which file ────────────────────────────────────

do $$ begin
  create policy "Authenticated users can upload avatars" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (auth.uid())::text);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "Users can update their avatars" on storage.objects
    for update to authenticated
    using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (auth.uid())::text)
    with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (auth.uid())::text);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "Members can upload attachments" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'message-attachments' and public.is_conversation_member((split_part(name, '/', 1))::uuid));
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "Members can view attachments" on storage.objects
    for select to authenticated
    using (bucket_id = 'message-attachments' and public.is_conversation_member((split_part(name, '/', 1))::uuid));
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "Users upload own vocabulary images" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'vocabulary-images' and (storage.foldername(name))[1] = (auth.uid())::text);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "Users update own vocabulary images" on storage.objects
    for update to authenticated
    using (bucket_id = 'vocabulary-images' and (storage.foldername(name))[1] = (auth.uid())::text);
exception when duplicate_object then null; end $$;

-- ── Two checks and four columns on the library ───────────────────────────
--
-- The columns are from before the review system and hold only their defaults.
-- Nothing writes the first three. The last, what a word was last answered
-- with, was empty as well until *_late_reviews.sql, though the weak-spot radar
-- read it (lib/review/weakSpots.ts). They are here so that a copy of
-- production's rows fits a database made from this directory.

alter table public.vocabulary_items
  add column if not exists favorite boolean default false,
  add column if not exists ease_factor numeric(4, 2) not null default 2.50,
  add column if not exists interval_days integer not null default 0,
  add column if not exists last_review_grade text;

do $$ begin
  alter table public.vocabulary_items
    add constraint vocabulary_items_status_check
    check (status = any (array['new', 'learning', 'mastered']));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.vocabulary_items
    add constraint vocabulary_items_confidence_check
    check (confidence = any (array['high', 'medium', 'low']));
exception when duplicate_object then null; end $$;

-- ── What the directory made and production no longer has ─────────────────

drop table if exists public.ai_lessons;
drop index if exists public.vocabulary_items_user_review_due_idx;

do $$ begin
  if exists (
    select 1 from pg_catalog.pg_constraint
     where conrelid = 'public.profiles'::regclass and conname = 'profiles_exchange_id_check'
  ) then
    alter table public.profiles rename constraint profiles_exchange_id_check to profiles_exchange_id_format;
  end if;
end $$;

-- The same numbers in the same kind of column, only where they are not.
do $$ begin
  if (
    select format_type(atttypid, atttypmod) from pg_catalog.pg_attribute
     where attrelid = 'public.vocabulary_items'::regclass and attname = 'review_ease'
  ) <> 'double precision' then
    alter table public.vocabulary_items
      alter column review_ease type double precision,
      alter column review_ease drop not null,
      alter column review_interval type double precision,
      alter column review_interval drop not null,
      alter column correct_count drop not null,
      alter column review_interval_days set default 1;
  end if;
end $$;

-- ── The night's news, caught up ──────────────────────────────────────────
--
-- 20261115183953 lands this job switched off, for the deploy that came after
-- it; it was switched on by hand then, and has been on since.

select cron.alter_job(jobid, active := true)
  from cron.job
 where jobname = 'daily-news-catch-up' and not active;
