-- Where visits come from (Chi, 2026-12-29: 統計訪客從哪裡來，只記總數，
-- 不記是誰).
--
-- One more table of daily totals beside funnel_daily, and as little in it: a
-- day, one of a dozen names (Google, Instagram, a friend; lib/analytics/
-- source.ts has the list), how many visits began there and how many of them
-- went on to press Google's sign-in key. No address of the page a visitor was
-- on ever reaches the server, so there is none to keep.
--
-- And the owner's page has its totals added up here: at ninety days the rows
-- were on their way to more than the thousand the API hands over, and it says
-- nothing of the rest.
--
-- Additive: the code that is live before this deploys is unaffected. It goes
-- in before the merge, or the page of numbers fails until it does.

create table public.funnel_sources (
  day date not null default (now() at time zone 'utc')::date,
  source text not null check (source ~ '^[a-z]{1,20}$'),
  visits integer not null default 0 check (visits >= 0),
  sign_ins integer not null default 0 check (sign_ins >= 0),
  primary key (day, source)
);

comment on table public.funnel_sources is
  'Daily totals of visits by the place they came from, by name only. No visitor, address or device is recorded. Server-only.';

alter table public.funnel_sources enable row level security;
revoke all on public.funnel_sources from public, anon, authenticated;

-- Capped as funnel_daily is: a loop somewhere spoils one day's number at worst.
create or replace function public.count_visit_source(p_source text, p_arrived boolean, p_signing_in boolean)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.funnel_sources as s (source, visits, sign_ins)
  values (p_source, coalesce(p_arrived, false)::int, coalesce(p_signing_in, false)::int)
  on conflict (day, source) do update
     set visits = least(s.visits + excluded.visits, 100000),
         sign_ins = least(s.sign_ins + excluded.sign_ins, 100000);
$$;

-- The last p_days days added up, today's included.
create or replace function public.funnel_totals(p_days integer)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with since as (
    select (now() at time zone 'utc')::date - least(greatest(p_days, 1), 365) + 1 as day
  )
  select jsonb_build_object(
    'steps', (
      select coalesce(jsonb_object_agg(e.event, e.n), '{}')
        from (select f.event, sum(f.count) as n from public.funnel_daily f, since where f.day >= since.day group by f.event) e
    ),
    'languages', (
      select coalesce(jsonb_agg(jsonb_build_object('language', l.language, 'count', l.n) order by l.n desc, l.language), '[]')
        from (
          select f.language, sum(f.count) as n
            from public.funnel_daily f, since
           where f.day >= since.day and f.event = 'landing_view' and f.language <> ''
           group by f.language
        ) l
    ),
    'sources', (
      select coalesce(jsonb_agg(jsonb_build_object('source', s.source, 'visits', s.visits, 'signIns', s.sign_ins) order by s.visits desc, s.source), '[]')
        from (
          select v.source, sum(v.visits) as visits, sum(v.sign_ins) as sign_ins
            from public.funnel_sources v, since
           where v.day >= since.day
           group by v.source
        ) s
    )
  );
$$;

revoke all on function public.count_visit_source(text, boolean, boolean), public.funnel_totals(integer)
  from public, anon, authenticated;
grant execute on function public.count_visit_source(text, boolean, boolean), public.funnel_totals(integer)
  to service_role;
grant select, insert, update on public.funnel_sources to service_role;
