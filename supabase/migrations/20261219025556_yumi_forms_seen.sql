-- Which form of each little one the reader has seen evolve (2026-12-18).
--
-- A pet shows the form it was last seen in until its evolution has been
-- watched (Chi, 2026-12-15: 點牠才進化), and that was kept on the device
-- alone (lib/shop/family.ts). A new phone, or signing out and in, showed a
-- pet that was waiting to evolve in its new form with nothing said; a second
-- device played an evolution already watched on the first (the 2026-12-17
-- audit, pets #5). Chi chose to keep it with the account.
--
-- One row a pet: the highest form watched. The device stays a cache: it
-- writes here when an evolution has been watched, and reads it back with the
-- wardrobe ('seen' beside 'since' and 'words'). Nothing is filled in for
-- pets that grew before this: their devices say, as before.

create table if not exists private.yumi_forms_seen (
 user_id uuid not null references auth.users(id) on delete cascade,
 item_id text not null check (item_id ~ '^[a-z0-9-]{1,64}$'),
 stage smallint not null check (stage between 0 and 4),
 seen_at timestamptz not null default clock_timestamp(),
 primary key (user_id, item_id)
);
revoke all on private.yumi_forms_seen from public, anon, authenticated;

-- 'seen' joins each companion's since and words; null where nothing is kept.
create or replace function private.yumi_companion_state(p_user_id uuid, p_owned text[])
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
 select coalesce(jsonb_object_agg(c.id, jsonb_build_object('since', c.since, 'words', c.words, 'seen', s.stage)), '{}'::jsonb)
 from (
  select came.id, came.since, count(l.id) as words
  from (
   select p.source_key as id, p.created_at as since
   from public.yumi_energy_ledger p
   where p.user_id = p_user_id and p.kind = 'purchase' and p.source_key like 'pal-%'
   union all
   select e.item_id, e.hatched_at from private.yumi_eggs e
   where e.user_id = p_user_id and e.hatched_at is not null
  ) came
  left join public.yumi_energy_ledger l
   on l.user_id = p_user_id and l.kind = 'save' and l.created_at > came.since
  where came.id = any(p_owned)
  group by came.id, came.since
 ) c
 left join private.yumi_forms_seen s on s.user_id = p_user_id and s.item_id = c.id;
$function$;

-- Keeps the form watched, never lowering it; only for a little one the
-- reader owns. Answers the form kept.
create or replace function private.see_yumi_form(p_item text, p_stage integer)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 v_user uuid := auth.uid();
 v_stage smallint;
begin
 if v_user is null then
  raise exception using errcode = '42501', message = 'Authentication is required to keep a form seen.';
 end if;
 if p_stage is null or p_stage < 0 or p_stage > 4 then
  raise exception using errcode = '22023', message = 'A form is 0 to 4.';
 end if;
 if p_item is null or p_item !~ '^[a-z0-9-]{1,64}$' or not exists (
  select 1 from public.yumi_wardrobe w where w.user_id = v_user and p_item = any(w.owned_item_ids)
 ) then
  raise exception using errcode = 'P0002', message = 'That little one is not here.';
 end if;
 insert into private.yumi_forms_seen as seen (user_id, item_id, stage)
 values (v_user, p_item, p_stage)
 on conflict (user_id, item_id) do update
  set stage = greatest(seen.stage, excluded.stage),
      seen_at = case when excluded.stage > seen.stage then clock_timestamp() else seen.seen_at end
 returning stage into v_stage;
 return v_stage;
end;
$function$;

create or replace function public.see_yumi_form(p_item text, p_stage integer) returns integer
 language sql security invoker set search_path = '' as $$ select private.see_yumi_form(p_item, p_stage); $$;
revoke all on function private.see_yumi_form(text, integer), public.see_yumi_form(text, integer) from public, anon, authenticated;
grant execute on function private.see_yumi_form(text, integer), public.see_yumi_form(text, integer) to authenticated;
