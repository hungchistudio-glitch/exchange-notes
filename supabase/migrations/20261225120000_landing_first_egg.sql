-- Who a visitor met on the landing page waits for them in their first egg
-- (Chi, 2026-12-25: 孵出的夥伴等你回家; lib/landing/metPet.ts).
--
-- Three words on the landing page open an egg there. After signing in, the
-- reader's first egg is a gift, and whoever they met is inside it: three
-- words of their own and it hatches (private.yumi_egg_needs, unchanged).
--
--   - Only a first egg: a reader who has ever had one, bought or given, or
--     who already has a hatchling, is answered 'already' and nothing changes.
--   - Nothing is charged and nothing is written to the energy ledger.
--   - The page says who was met, and may say any of the seven: they are
--     equal, and all seven come in time. Anything else is refused.
--   - Asked twice, or by two tabs at once, there is one egg: the wardrobe row
--     is locked first, as buying and hatching lock it.
--
-- Only adds a function, so it goes in BEFORE the merge. Checked by
-- supabase/tests/landing_egg.sql, which rolls back.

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

 if 'egg-yumi' = any(v_owned)
  or (exists (select 1 from private.yumi_eggs e where e.user_id = v_user))
  or (exists (select 1 from public.yumi_shop_items i where i.reward_pool = 'egg' and i.id = any(v_owned))) then
  return jsonb_build_object('status', 'already', 'state', private.yumi_wardrobe_state(v_user));
 end if;

 insert into private.yumi_eggs(user_id, inside) values (v_user, p_item_id);
 update public.yumi_wardrobe
 set owned_item_ids = array_append(owned_item_ids, 'egg-yumi'), updated_at = now()
 where user_id = v_user;
 return jsonb_build_object('status', 'given', 'state', private.yumi_wardrobe_state(v_user));
end;
$$;

create or replace function public.claim_landing_egg(p_item_id text) returns jsonb
 language sql security invoker set search_path = '' as $$ select private.claim_landing_egg(p_item_id); $$;

revoke all on function private.claim_landing_egg(text), public.claim_landing_egg(text) from public, anon, authenticated;
grant execute on function private.claim_landing_egg(text), public.claim_landing_egg(text) to authenticated;
