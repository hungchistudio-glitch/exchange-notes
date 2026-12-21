-- The first seven days with Yumi (Chi, 2026-12-21: 新人七天旅程).
--
-- One small thing a day, seven of them, and at the end a piece she gives to
-- nobody else. A day missed costs nothing: the next step waits. The database
-- decides both the steps and the gift; the page only asks, after a word is
-- saved, a round is over and so on, and says which page it is on for the two
-- things that leave no row of their own (reading the news, seeing the egg).
--
-- Additive: a new pool and one new piece (never sold, in no chest), one new
-- table no client reads, two functions. The live pages know none of it, so it
-- is safe before the deploy; the piece cannot be given until a page asks.

-- 1. The gift.
alter table public.yumi_shop_items drop constraint if exists yumi_shop_items_reward_pool_check;
alter table public.yumi_shop_items add constraint yumi_shop_items_reward_pool_check
 check (reward_pool in ('mythic_vault','starweaver','nightscale','egg','journey'));
insert into public.yumi_shop_items (id, slot, price, available, limited, reward_pool, in_chest)
values ('journey-seven-lights', 'necklace', 99, false, true, 'journey', false)
on conflict (id) do update set slot = excluded.slot, price = excluded.price, available = false, limited = true, reward_pool = 'journey', in_chest = false;

-- 2. How far each reader has come.
create table if not exists public.yumi_journeys (
 user_id uuid primary key references auth.users(id) on delete cascade,
 steps_done smallint not null default 0 check (steps_done between 0 and 7),
 last_step_day date,
 gift_opened_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.yumi_journeys enable row level security;
revoke all on public.yumi_journeys from public, anon, authenticated;

-- 3. The seven, in order. The page has the same list (lib/journey/steps.ts).
create or replace function private.yumi_journey_steps() returns text[]
 language sql immutable set search_path = '' as $$
 select array['save','review','news','game','egg','note','feed']::text[];
$$;
revoke all on function private.yumi_journey_steps() from public, anon, authenticated;

create or replace function private.yumi_journey_state(p_row public.yumi_journeys, p_day date) returns jsonb
 language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
  'eligible', true,
  'done', p_row.steps_done,
  'today', case when p_row.steps_done < 7 and (p_row.last_step_day is null or p_row.last_step_day < p_day)
    then (private.yumi_journey_steps())[p_row.steps_done + 1] end,
  'finished', p_row.steps_done >= 7,
  'opened', p_row.gift_opened_at is not null);
$$;
revoke all on function private.yumi_journey_state(public.yumi_journeys, date) from public, anon, authenticated;

-- 4. Where the reader stands, taking today's step if they have done it.
-- `p_seen` is what the page itself can say was just looked at: 'news', 'egg'.
create or replace function private.yumi_journey(p_seen text) returns jsonb
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 r public.yumi_journeys;
 v_day date;
 v_zone text;
 v_from timestamptz;
 v_step text;
 v_did boolean := false;
begin
 if v_user is null then
  raise exception using errcode = '42501', message = 'Authentication is required for the first seven days.';
 end if;
 select * into r from public.yumi_journeys j where j.user_id = v_user for update;
 if not found then
  -- For newcomers: accounts made since two weeks before this came out.
  if not exists (select 1 from auth.users u where u.id = v_user and u.created_at >= timestamptz '2026-12-07 00:00+00') then
   return jsonb_build_object('eligible', false);
  end if;
  insert into public.yumi_journeys(user_id) values (v_user) on conflict do nothing;
  select * into r from public.yumi_journeys j where j.user_id = v_user for update;
 end if;

 v_day := public.ai_quota_local_day(v_user);
 if r.steps_done < 7 and (r.last_step_day is null or r.last_step_day < v_day) then
  -- When the reader's own day began, in the zone ai_quota_local_day reads.
  select coalesce(nullif(btrim(np.time_zone), ''), 'UTC') into v_zone
  from public.notification_preferences np where np.user_id = v_user;
  begin
   v_from := v_day::timestamp at time zone coalesce(v_zone, 'UTC');
  exception when others then
   v_from := v_day::timestamp at time zone 'UTC';
  end;
  v_step := (private.yumi_journey_steps())[r.steps_done + 1];
  v_did := case v_step
   -- The first word counts whenever it was kept: on the landing page, or while signing up.
   when 'save' then (exists (select 1 from public.vocabulary_items v where v.user_id = v_user))
   when 'review' then (exists (select 1 from public.review_events e where e.user_id = v_user and e.created_at >= v_from))
   when 'news' then p_seen = 'news' or (exists (select 1 from public.daily_news_seen s where s.user_id = v_user and s.seen_at >= v_from))
   when 'game' then (exists (select 1 from public.hangyumi_rounds h where h.user_id = v_user and h.finished_at >= v_from))
   when 'egg' then p_seen = 'egg'
   when 'note' then (exists (select 1 from public.notes n where n.user_id = v_user and n.created_at >= v_from))
   when 'feed' then (exists (select 1 from public.yumi_pet_state p where p.user_id = v_user and p.last_fed_at >= v_from))
   else false end;
  if coalesce(v_did, false) then
   update public.yumi_journeys
   set steps_done = steps_done + 1, last_step_day = v_day, updated_at = now()
   where user_id = v_user
   returning * into r;
  else
   v_did := false;
  end if;
 end if;
 return private.yumi_journey_state(r, v_day) || jsonb_build_object('justDone', v_did);
end;
$$;

-- 5. The gift, once all seven are done. Asked twice, it answers the same.
create or replace function private.open_yumi_journey_gift() returns jsonb
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 r public.yumi_journeys;
begin
 if v_user is null then
  raise exception using errcode = '42501', message = 'Authentication is required to open the gift.';
 end if;
 select * into r from public.yumi_journeys j where j.user_id = v_user for update;
 if not found or r.steps_done < 7 then
  raise exception using errcode = 'P0002', message = 'The seven days are not over yet.';
 end if;
 insert into public.yumi_wardrobe(user_id) values (v_user) on conflict do nothing;
 update public.yumi_wardrobe
 set owned_item_ids = array_append(owned_item_ids, 'journey-seven-lights'), updated_at = now()
 where user_id = v_user and not ('journey-seven-lights' = any(owned_item_ids));
 update public.yumi_journeys
 set gift_opened_at = coalesce(gift_opened_at, now()), updated_at = now()
 where user_id = v_user;
 return jsonb_build_object('item', 'journey-seven-lights', 'state', private.yumi_wardrobe_state(v_user));
end;
$$;

create or replace function public.yumi_journey(p_seen text default null) returns jsonb
 language sql security invoker set search_path = '' as $$ select private.yumi_journey(p_seen); $$;
create or replace function public.open_yumi_journey_gift() returns jsonb
 language sql security invoker set search_path = '' as $$ select private.open_yumi_journey_gift(); $$;
revoke all on function private.yumi_journey(text), public.yumi_journey(text),
 private.open_yumi_journey_gift(), public.open_yumi_journey_gift() from public, anon, authenticated;
grant execute on function private.yumi_journey(text), public.yumi_journey(text),
 private.open_yumi_journey_gift(), public.open_yumi_journey_gift() to authenticated;
