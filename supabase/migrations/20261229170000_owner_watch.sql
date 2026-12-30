-- What the owner has been told (Chi, 2026-12-29: 有事才推播通知我，一天最多
-- 一則).
--
-- A name and a time, for lib/owner/watch.ts: when the nightly copy and the
-- reminders last ran well, which crash, report or short night has been told
-- already, and the day a notice went. Nothing about any reader but the id of
-- a report they sent, and that goes when the report is closed.
--
-- The server's alone. Additive, and goes in before the merge: the hourly run
-- that reads it is the reminders', which goes on without it but says so.

create table public.owner_watch (
  name text primary key check (char_length(name) between 1 and 120),
  at timestamptz not null default now()
);

comment on table public.owner_watch is
  'What the owner''s notice has said and when the jobs last ran well (lib/owner/watch.ts). Server-only.';

alter table public.owner_watch enable row level security;
revoke all on public.owner_watch from public, anon, authenticated;
grant select, insert, update, delete on public.owner_watch to service_role;
