-- Everyone's first egg is a gift (Chi, 2026-12-28: 每個新帳號都送第一顆蛋 ·
-- 沒拿過蛋的舊帳號也補送).
--
-- The little ones are the heart of the app, and few readers ever met one: a
-- first egg cost 99 cookies, thirty-three words, and most had stopped before
-- that. Now it is there when they arrive, and their first three words hatch it
-- (private.yumi_egg_needs, unchanged).
--
--   - Given as onboarding is finished, by a trigger: no page has to ask for
--     it, and an egg that could not be laid never keeps anyone out.
--   - Those who came before and never had one are given theirs here, once.
--   - Only ever a first egg: not to a reader who has had one, bought or
--     given, nor to one with a hatchling already.
--   - Nothing is charged and nothing is written to the energy ledger. The
--     next is the second egg: nine words, and its price.
--   - `gift` says how an egg came: null, bought; 'first', given to everyone;
--     'met', with whoever was hatched on the landing page in it.
--   - Whoever was met on the landing page (claim_landing_egg) moves into the
--     egg given at the door, once, while it still waits.
--
-- Additive: the page before it shows the egg like any other that waits, so it
-- goes in BEFORE the merge. private.claim_landing_egg was production's own
-- (md5 of its source 2d0e1cdba958c516ce0f3e490e80dc5e) when this was written.
-- Checked by supabase/tests/first_egg.sql and landing_egg.sql, which roll back.

alter table private.yumi_eggs add column if not exists gift text;
alter table private.yumi_eggs drop constraint if exists yumi_eggs_gift_check;
alter table private.yumi_eggs add constraint yumi_eggs_gift_check check (gift in ('first', 'met'));

-- 1. A first egg, to someone who has never had one. Says whether it was given.
create or replace function private.give_first_egg(p_user_id uuid) returns boolean
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_owned text[];
begin
 insert into public.yumi_wardrobe(user_id) values (p_user_id) on conflict (user_id) do nothing;
 -- One at a time for this reader, with buying, hatching and wearing.
 select w.owned_item_ids into v_owned from public.yumi_wardrobe w where w.user_id = p_user_id for update;

 if 'egg-yumi' = any(v_owned)
  or exists (select 1 from private.yumi_eggs e where e.user_id = p_user_id)
  or exists (select 1 from public.yumi_shop_items i where i.reward_pool = 'egg' and i.id = any(v_owned)) then
  return false;
 end if;

 insert into private.yumi_eggs(user_id, gift) values (p_user_id, 'first');
 update public.yumi_wardrobe
 set owned_item_ids = array_append(owned_item_ids, 'egg-yumi'), updated_at = now()
 where user_id = p_user_id;
 return true;
end;
$$;
revoke all on function private.give_first_egg(uuid) from public, anon, authenticated;

-- 2. As they come in: their name is set, and Home is next.
create or replace function private.first_egg_at_the_door() returns trigger
 language plpgsql security definer set search_path = '' as $$
begin
 begin
  perform private.give_first_egg(new.id);
 exception when others then
  raise warning 'No first egg for a new reader: %', sqlerrm;
 end;
 return null;
end;
$$;
revoke all on function private.first_egg_at_the_door() from public, anon, authenticated;

drop trigger if exists yumi_first_egg on public.profiles;
create trigger yumi_first_egg after update of onboarding_completed on public.profiles
 for each row when (new.onboarding_completed and old.onboarding_completed is distinct from true)
 execute function private.first_egg_at_the_door();

-- 3. Whoever was met on the landing page moves into it.
create or replace function private.claim_landing_egg(p_item_id text) returns jsonb
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 v_owned text[];
begin
 if v_user is null then
  raise exception using errcode = '42501', message = 'Authentication is required to bring an egg home.';
 end if;
 if not exists (select 1 from public.yumi_shop_items i where i.id = p_item_id and i.reward_pool = 'egg') then
  raise exception using errcode = 'P0002', message = 'Nobody by that name comes out of an egg.';
 end if;

 insert into public.yumi_wardrobe(user_id) values (v_user) on conflict (user_id) do nothing;
 select w.owned_item_ids into v_owned from public.yumi_wardrobe w where w.user_id = v_user for update;

 -- The egg given at the door, still waiting: once, so a second visit to the
 -- landing page does not change who is in it.
 update private.yumi_eggs e set inside = p_item_id, gift = 'met'
 where e.user_id = v_user and e.gift = 'first' and e.hatched_at is null;
 if found then
  return jsonb_build_object('status', 'given', 'state', private.yumi_wardrobe_state(v_user));
 end if;

 if 'egg-yumi' = any(v_owned)
  or exists (select 1 from private.yumi_eggs e where e.user_id = v_user)
  or exists (select 1 from public.yumi_shop_items i where i.reward_pool = 'egg' and i.id = any(v_owned)) then
  return jsonb_build_object('status', 'already', 'state', private.yumi_wardrobe_state(v_user));
 end if;

 insert into private.yumi_eggs(user_id, inside, gift) values (v_user, p_item_id, 'met');
 update public.yumi_wardrobe
 set owned_item_ids = array_append(owned_item_ids, 'egg-yumi'), updated_at = now()
 where user_id = v_user;
 return jsonb_build_object('status', 'given', 'state', private.yumi_wardrobe_state(v_user));
end;
$$;
revoke all on function private.claim_landing_egg(text) from public, anon, authenticated;
grant execute on function private.claim_landing_egg(text) to authenticated;

-- 4. Those who came before, and never had one. Run twice, nobody has two.
do $$
begin
 perform private.give_first_egg(p.id) from public.profiles p where p.onboarding_completed;
end $$;
