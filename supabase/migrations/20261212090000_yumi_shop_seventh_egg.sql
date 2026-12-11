-- The seventh hatchling, and an egg's words counted by threes (Chi,
-- 2026-12-11: 總共七個，因為有七種語言; 孵化規則要以3進位為基準;
-- lib/shop/companionCollection.ts).
--
--   - `hatch-parrot` joins what an egg may hold: seven, one for each language.
--   - A reader's first egg takes 3 words, the second 9, the third 27, and
--     every one after that 81. How many have hatched says which it is, so an
--     egg already waiting is the next one, and the words it has had all count.
--   - Who is inside is settled when the egg is laid (`inside`), still at
--     random among those not met yet. A third of its words on, the shell
--     begins to show their colour (`tone`), and two thirds on they can be
--     heard (`voice`). Neither is told before its time, and the name never is.
--
-- Apply it just AFTER the deploy that knows the parrot: the page before it
-- could not show who came out. The new page is content without this (33
-- words, no clues) in the minutes between.
--
-- private.hatch_yumi_egg is production's own with its two rules changed (its
-- md5 was that of 20261210120000_yumi_shop_companions.sql's when this was
-- written). Checked by supabase/tests/companions.sql, which rolls back.

-- 1. The seventh.
insert into public.yumi_shop_items (id, slot, price, available, limited, reward_pool, in_chest)
select v.id, v.slot, v.price, false, true, 'egg', false
from (values ('hatch-parrot', 'neck', 99)) as v(id, slot, price)
on conflict (id) do update set slot = excluded.slot, price = excluded.price, available = false, limited = true, reward_pool = 'egg', in_chest = false;

-- 2. Who is inside, from the day it is laid.
alter table private.yumi_eggs add column if not exists inside text references public.yumi_shop_items(id);
create index if not exists yumi_eggs_inside on private.yumi_eggs(inside);

create or replace function private.lay_yumi_egg() returns trigger
 language plpgsql security definer set search_path = '' as $$
begin
 if new.inside is null and new.hatched_at is null then
  select i.id into new.inside
  from public.yumi_shop_items i
  where i.reward_pool = 'egg'
    and not exists (select 1 from public.yumi_wardrobe w where w.user_id = new.user_id and i.id = any(w.owned_item_ids))
  order by random() limit 1;
 end if;
 return new;
end;
$$;
revoke all on function private.lay_yumi_egg() from public, anon, authenticated;
drop trigger if exists yumi_eggs_lay on private.yumi_eggs;
create trigger yumi_eggs_lay before insert on private.yumi_eggs for each row execute function private.lay_yumi_egg();

-- Those waiting already: somebody moves in now.
update private.yumi_eggs e set inside = (
 select i.id from public.yumi_shop_items i
 where i.reward_pool = 'egg'
   and not exists (select 1 from public.yumi_wardrobe w where w.user_id = e.user_id and i.id = any(w.owned_item_ids))
 -- Asked anew for each egg, not once for all of them.
 order by md5(e.id::text || i.id || random()::text) limit 1)
where e.hatched_at is null and e.inside is null;

-- 3. 3, 9, 27, and 81 from then on.
create or replace function private.yumi_egg_needs(p_user_id uuid) returns integer
 language sql stable security definer set search_path = '' as $$
 select (array[3, 9, 27, 81])[least(4, 1 + count(*))::integer]
 from private.yumi_eggs e where e.user_id = p_user_id and e.hatched_at is not null;
$$;
revoke all on function private.yumi_egg_needs(uuid) from public, anon, authenticated;

-- What the shell lets out of each of them: a colour, and a sound.
create or replace function private.yumi_egg_clue(p_item_id text) returns table(tone text, voice text)
 language sql immutable security definer set search_path = '' as $$
 select c.tone, c.voice from (values
  ('hatch-dragon', '#4fb7a0', 'puff'),
  ('hatch-phoenix', '#f2662c', 'cheep'),
  ('hatch-star-whale', '#2d4fa8', 'song'),
  ('hatch-cloud-lamb', '#9fd2f7', 'bleat'),
  ('hatch-forest-fawn', '#c98a52', 'leaves'),
  ('hatch-axolotl', '#f58fb0', 'bubbles'),
  ('hatch-parrot', '#8f7be8', 'chatter')
 ) as c(id, tone, voice) where c.id = p_item_id;
$$;
revoke all on function private.yumi_egg_clue(text) from public, anon, authenticated;

-- 4. The egg waiting: its words, of those it needs, and what can be told by now.
create or replace function private.yumi_egg_state(p_user_id uuid) returns jsonb
 language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
  'id', e.id,
  'needed', n.needed,
  'words', least(n.needed, k.kept),
  'tone', case when k.kept * 3 >= n.needed then c.tone end,
  'voice', case when k.kept * 3 >= n.needed * 2 then c.voice end)
 from private.yumi_eggs e
 cross join lateral (select private.yumi_egg_needs(e.user_id) as needed) n
 cross join lateral (
  select count(*)::integer as kept from public.yumi_energy_ledger l
  where l.user_id = e.user_id and l.kind = 'save' and l.created_at > e.bought_at) k
 left join lateral private.yumi_egg_clue(e.inside) c on true
 where e.user_id = p_user_id and e.hatched_at is null;
$$;
revoke all on function private.yumi_egg_state(uuid) from public, anon, authenticated;

-- 5. Hatching: once it has had its own number of words, and whoever was inside.
create or replace function private.hatch_yumi_egg(p_egg_id uuid) returns jsonb
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 v_owned text[];
 v_egg private.yumi_eggs;
 v_state jsonb;
 v_item text;
begin
 if v_user is null then
  raise exception using errcode = '42501', message = 'Authentication is required to hatch an egg.';
 end if;
 -- One at a time for this reader, with buying and wearing.
 select owned_item_ids into v_owned from public.yumi_wardrobe where user_id = v_user for update;
 select * into v_egg from private.yumi_eggs where id = p_egg_id and user_id = v_user;
 if not found then
  raise exception using errcode = 'P0002', message = 'That egg is not here.';
 end if;

 if v_egg.item_id is null then
  v_state := private.yumi_egg_state(v_user);
  if (v_state ->> 'words')::integer < (v_state ->> 'needed')::integer then
   return jsonb_build_object('status', 'waiting', 'item', null, 'state', private.yumi_wardrobe_state(v_user));
  end if;
  -- Whoever it was laid with; anyone not met yet, should that one be here already.
  select i.id into v_item from public.yumi_shop_items i
  where i.reward_pool = 'egg' and not (i.id = any(v_owned))
  order by (i.id = v_egg.inside) desc nulls last, random() limit 1;
  if v_item is null then
   raise exception using errcode = 'P0002', message = 'Every egg has hatched.';
  end if;
  update private.yumi_eggs set hatched_at = clock_timestamp(), item_id = v_item where id = p_egg_id;
  -- The egg is gone, off Yumi too, and what came out is the reader's.
  update public.yumi_wardrobe
  set owned_item_ids = array_append(array_remove(owned_item_ids, 'egg-yumi'), v_item),
      outfit = (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from jsonb_each(outfit) where value <> '"egg-yumi"'::jsonb),
      updated_at = now()
  where user_id = v_user;
 else
  v_item := v_egg.item_id;
 end if;
 return jsonb_build_object('status', 'hatched', 'item', v_item, 'state', private.yumi_wardrobe_state(v_user));
end;
$$;
revoke all on function private.hatch_yumi_egg(uuid) from public, anon, authenticated;
grant execute on function private.hatch_yumi_egg(uuid) to authenticated;
