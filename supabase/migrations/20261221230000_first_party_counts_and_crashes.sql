-- Where newcomers stop, and what breaks (Chi, 2026-12-21: 匿名漏斗數字,
-- 當機自動回報).
--
-- Two server-only tables, both without a single column that says who:
--
--   funnel_daily     one number per day, event and language. Not a row per
--                    visit: there is nothing to join, and nothing to delete
--                    when an account is.
--   client_crashes   one row per distinct crash, with how often it happened.
--                    The message has been scrubbed before it gets here
--                    (lib/crash/report.ts): quoted text, addresses, numbers
--                    and every non-Latin character are gone.
--
-- What happens after sign-up is not counted by events at all. It is already
-- in the tables, so public.funnel_accounts reads it from there, as totals.
--
-- Additive only: the code that is live before this deploys is unaffected.

create table public.funnel_daily (
  day date not null default (now() at time zone 'utc')::date,
  event text not null check (event in (
    'landing_view', 'trial_kept', 'start_pressed', 'login_view', 'google_pressed'
  )),
  language text not null default '' check (char_length(language) <= 10),
  count integer not null default 0 check (count >= 0),
  primary key (day, event, language)
);

comment on table public.funnel_daily is
  'Daily totals of the steps before sign-up. No visitor, account, address or device is recorded. Server-only.';

alter table public.funnel_daily enable row level security;
revoke all on public.funnel_daily from anon, authenticated;

create table public.client_crashes (
  fingerprint text primary key check (char_length(fingerprint) between 8 and 64),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  count integer not null default 1,
  kind text not null check (kind in ('error', 'rejection', 'render')),
  message text not null default '' check (char_length(message) <= 300),
  stack text not null default '' check (char_length(stack) <= 1500),
  page text not null default '' check (char_length(page) <= 120),
  version text not null default '' check (char_length(version) <= 64),
  browser text not null default '' check (char_length(browser) <= 40),
  resolved_at timestamptz
);

comment on table public.client_crashes is
  'Distinct errors readers'' screens hit, scrubbed of content, with how often. No account is recorded. Server-only, read by the owner on /reports.';

create index client_crashes_open on public.client_crashes (last_seen desc) where resolved_at is null;

alter table public.client_crashes enable row level security;
revoke all on public.client_crashes from anon, authenticated;

-- One more of an event today. Capped, so that a loop somewhere (or someone
-- with curl) spoils one day's number at worst.
create or replace function public.count_funnel_event(p_event text, p_language text)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.funnel_daily as f (event, language, count)
  values (p_event, coalesce(p_language, ''), 1)
  on conflict (day, event, language)
  do update set count = least(f.count + 1, 100000);
$$;

-- A crash seen: new, or once more. One marked done opens again only when it
-- turns up in a build newer than the one it was closed on.
create or replace function public.record_client_crash(
  p_fingerprint text, p_kind text, p_message text, p_stack text,
  p_page text, p_version text, p_browser text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.client_crashes c
     set count = c.count + 1,
         last_seen = now(),
         page = p_page,
         browser = p_browser,
         resolved_at = case when c.version is distinct from p_version then null else c.resolved_at end,
         version = p_version
   where c.fingerprint = p_fingerprint;
  if found then return; end if;

  -- Distinct crashes a day: far more than an app has, far fewer than a flood.
  if (select count(*) from public.client_crashes where first_seen > now() - interval '1 day') >= 100 then
    return;
  end if;

  insert into public.client_crashes (fingerprint, kind, message, stack, page, version, browser)
  values (p_fingerprint, p_kind, p_message, p_stack, p_page, p_version, p_browser)
  on conflict (fingerprint) do nothing;
end;
$$;

-- What became of the accounts made in the last p_days days, as five totals.
-- "Came back" is any sign of the reader on a later UTC day than the one they
-- signed up on: a word, a review, energy earned, or Yumi opened.
create or replace function public.funnel_accounts(p_days integer)
returns table (created bigint, onboarded bigint, kept_word bigint, came_back bigint, stayed_week bigint, old_enough_for_week bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with people as (
    select u.id, u.created_at, (u.created_at at time zone 'utc')::date as born,
           coalesce(p.onboarding_completed, false) as onboarded
      from auth.users u
      left join public.profiles p on p.id = u.id
     where u.created_at > now() - make_interval(days => least(greatest(p_days, 1), 365))
  ), signs as (
    select v.user_id, (v.created_at at time zone 'utc')::date as day from public.vocabulary_items v
    union all
    select r.user_id, (r.created_at at time zone 'utc')::date from public.review_events r
    union all
    select e.user_id, (e.created_at at time zone 'utc')::date from public.yumi_energy_ledger e
    union all
    select y.user_id, (y.last_opened_at at time zone 'utc')::date from public.yumi_pet_state y where y.last_opened_at is not null
  ), last_sign as (
    select s.user_id, max(s.day) as day from signs s join people on people.id = s.user_id group by s.user_id
  )
  select count(*),
         count(*) filter (where people.onboarded),
         count(*) filter (where exists (select 1 from public.vocabulary_items v where v.user_id = people.id)),
         count(*) filter (where last_sign.day > people.born),
         count(*) filter (where last_sign.day >= people.born + 7),
         count(*) filter (where people.born <= (now() at time zone 'utc')::date - 7)
    from people left join last_sign on last_sign.user_id = people.id;
$$;

revoke all on function public.count_funnel_event(text, text) from public, anon, authenticated;
revoke all on function public.record_client_crash(text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.funnel_accounts(integer) from public, anon, authenticated;
grant execute on function public.count_funnel_event(text, text) to service_role;
grant execute on function public.record_client_crash(text, text, text, text, text, text, text) to service_role;
grant execute on function public.funnel_accounts(integer) to service_role;
grant select, insert, update on public.funnel_daily, public.client_crashes to service_role;
