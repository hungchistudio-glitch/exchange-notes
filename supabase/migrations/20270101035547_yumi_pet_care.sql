-- Looking after Yumi's little ones (Chi, 2026-12-31: 今天的小狀況 · 摸摸牠 ·
-- 幫牠取名字 · 出門帶明信片 · 默契).
--
--   - A name the reader gives one of their own, as often as they like. Theirs
--     alone: nobody else is ever shown it.
--   - `bond`, how well the two know each other: one step for helping it, once
--     a day; one for stroking it, once a day; one for each of the three places
--     it likes best, found once; one for reading a postcard it brought. It
--     only ever grows, and teaches it things to do (lib/shop/petCare.ts). It
--     pays no energy and feeds nobody: that is what words are for.
--   - Postcards: one of the little ones goes out and brings a picture and a
--     word home, one a day at most, each picture once. The pictures are the
--     page's (lib/shop/postcards.ts); the day, and that whoever brought it was
--     here the day before, are counted here.
--   - An egg is looked after too, and whoever hatches from it remembers.
--
-- Days are the reader's own: their device says which it is, and is believed to
-- within a day of public.ai_quota_local_day, whose zone may be an old one (just
-- after midnight a help given "today" was yesterday's here, and the page asked
-- for it again). Nothing in the app before this reads or writes any of it, and
-- a page that does not know of it ignores the new key: additive, so it goes in
-- BEFORE the merge.
-- Checked by supabase/tests/pet_care.sql, which rolls back.

create table if not exists private.yumi_pet_care (
 user_id uuid not null references auth.users(id) on delete cascade,
 item_id text not null check (item_id ~ '^(pal-[a-z0-9-]{1,48}|hatch-[a-z0-9-]{1,48}|egg-yumi)$'),
 name text check (name = btrim(name) and char_length(name) between 1 and 16 and name !~ '[[:cntrl:]]'),
 bond integer not null default 0 check (bond >= 0),
 helped_on date,
 helped_with text check (helped_with ~ '^[a-z-]{1,24}$'),
 stroked_on date,
 spots text[] not null default '{}' check (cardinality(spots) <= 3),
 updated_at timestamptz not null default clock_timestamp(),
 primary key (user_id, item_id)
);
revoke all on private.yumi_pet_care from public, anon, authenticated;

create table if not exists private.yumi_postcards (
 user_id uuid not null references auth.users(id) on delete cascade,
 card_id text not null check (card_id ~ '^[a-z0-9-]{1,64}$'),
 item_id text not null check (item_id ~ '^(pal|hatch)-[a-z0-9-]{1,48}$'),
 arrived_on date not null,
 arrived_at timestamptz not null default clock_timestamp(),
 read_at timestamptz,
 primary key (user_id, card_id),
 unique (user_id, arrived_on)
);
revoke all on private.yumi_postcards from public, anon, authenticated;

-- 1. What the page is told: the reader's own day, each one's care, the cards.
create or replace function private.yumi_care_state(p_user_id uuid) returns jsonb
 language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
  'day', public.ai_quota_local_day(p_user_id),
  'pets', (select coalesce(jsonb_object_agg(c.item_id, jsonb_build_object(
    'name', c.name, 'bond', c.bond, 'helped', c.helped_on, 'with', c.helped_with,
    'stroked', c.stroked_on, 'spots', to_jsonb(c.spots))), '{}'::jsonb)
   from private.yumi_pet_care c where c.user_id = p_user_id),
  'cards', (select coalesce(jsonb_agg(jsonb_build_object(
    'card', p.card_id, 'item', p.item_id, 'on', p.arrived_on, 'read', p.read_at is not null)
    order by p.arrived_on desc), '[]'::jsonb)
   from private.yumi_postcards p where p.user_id = p_user_id));
$$;
revoke all on function private.yumi_care_state(uuid) from public, anon, authenticated;

-- 2. With the wardrobe. The rest of it is as *_yumi_growing_companions.sql left it.
create or replace function private.yumi_wardrobe_state(p_user_id uuid) returns jsonb
 language sql stable security definer set search_path = '' as $$
 select jsonb_build_object(
 'earned', coalesce(sum(l.amount) filter(where l.kind in ('opening','save','review')),0),
 'paid', coalesce(sum(l.amount) filter(where l.kind='paid'),0),
 'game', coalesce(sum(l.amount) filter(where l.kind='game'),0),
 'spent', coalesce(w.cookies_spent,0),
 'balance', greatest(0,coalesce(sum(l.amount),0)),
 'owned', coalesce(to_jsonb(w.owned_item_ids),'[]'::jsonb),
 'outfit', coalesce(w.outfit,'{}'::jsonb),
 'egg', private.yumi_egg_state(p_user_id),
 'companions', private.yumi_companion_state(p_user_id, coalesce(w.owned_item_ids, '{}'::text[])),
 'friends', private.yumi_friends_state(p_user_id),
 'care', private.yumi_care_state(p_user_id))
 from (select p_user_id as id) u
 left join public.yumi_energy_ledger l on l.user_id=u.id
 left join public.yumi_wardrobe w on w.user_id=u.id
 group by w.cookies_spent,w.owned_item_ids,w.outfit;
$$;
revoke all on function private.yumi_wardrobe_state(uuid) from public, anon, authenticated;

-- 3. Whether one of them is the reader's, and their row, held until the end of
-- the transaction so that two taps are one care.
create or replace function private.hold_yumi_pet(p_user_id uuid, p_item text) returns private.yumi_pet_care
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_row private.yumi_pet_care;
begin
 if p_user_id is null then
  raise exception using errcode = '42501', message = 'Authentication is required to look after a little one.';
 end if;
 if p_item is null or p_item !~ '^(pal-[a-z0-9-]{1,48}|hatch-[a-z0-9-]{1,48}|egg-yumi)$' or not exists (
  select 1 from public.yumi_wardrobe w where w.user_id = p_user_id and p_item = any(w.owned_item_ids)
 ) then
  raise exception using errcode = 'P0002', message = 'That little one is not here.';
 end if;
 insert into private.yumi_pet_care(user_id, item_id) values (p_user_id, p_item) on conflict do nothing;
 select * into v_row from private.yumi_pet_care c where c.user_id = p_user_id and c.item_id = p_item for update;
 return v_row;
end;
$$;
revoke all on function private.hold_yumi_pet(uuid, text) from public, anon, authenticated;

-- The day it is for the reader: the device's, if that can be.
create or replace function private.yumi_care_day(p_user_id uuid, p_day date) returns date
 language sql stable security definer set search_path = '' as $$
 select case when abs(p_day - d.day) <= 1 then p_day else d.day end
 from (select public.ai_quota_local_day(p_user_id) as day) d;
$$;
revoke all on function private.yumi_care_day(uuid, date) from public, anon, authenticated;

-- 4. A name, or none again. Spaces at its ends and between are one each.
create or replace function private.name_yumi_pet(p_item text, p_name text) returns jsonb
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 v_name text := nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), '');
begin
 perform private.hold_yumi_pet(v_user, p_item);
 if p_item = 'egg-yumi' then
  raise exception using errcode = '22023', message = 'An egg is given its name once it has hatched.';
 end if;
 if char_length(v_name) > 16 or v_name ~ '[[:cntrl:]]' then
  raise exception using errcode = '22023', message = 'A name is at most 16 letters.';
 end if;
 update private.yumi_pet_care c set name = v_name, updated_at = clock_timestamp()
 where c.user_id = v_user and c.item_id = p_item;
 return private.yumi_care_state(v_user);
end;
$$;

-- 5. Something done for one of them. Says whether it brought the two closer.
create or replace function private.care_for_yumi_pet(p_item text, p_kind text, p_detail text, p_day date) returns jsonb
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 v_row private.yumi_pet_care;
 v_day date;
 v_closer boolean := false;
begin
 if p_kind is null or p_kind not in ('help', 'stroke', 'spot', 'card') or (p_item = 'egg-yumi' and p_kind <> 'stroke') then
  raise exception using errcode = '22023', message = 'That is not a way to look after it.';
 end if;
 if p_kind in ('help', 'spot') and coalesce(p_detail, '') !~ '^[a-z-]{1,24}$' then
  raise exception using errcode = '22023', message = 'What was done has to be said.';
 end if;
 v_row := private.hold_yumi_pet(v_user, p_item);
 v_day := private.yumi_care_day(v_user, p_day);

 if p_kind = 'help' and (v_row.helped_on is null or v_row.helped_on < v_day) then
  v_closer := true;
  update private.yumi_pet_care c set helped_on = v_day, helped_with = p_detail where c.user_id = v_user and c.item_id = p_item;
 elsif p_kind = 'stroke' and (v_row.stroked_on is null or v_row.stroked_on < v_day) then
  v_closer := true;
  update private.yumi_pet_care c set stroked_on = v_day where c.user_id = v_user and c.item_id = p_item;
 elsif p_kind = 'spot' and cardinality(v_row.spots) < 3 and not p_detail = any(v_row.spots) then
  v_closer := true;
  update private.yumi_pet_care c set spots = array_append(c.spots, p_detail) where c.user_id = v_user and c.item_id = p_item;
 elsif p_kind = 'card' then
  update private.yumi_postcards p set read_at = clock_timestamp()
  where p.user_id = v_user and p.card_id = p_detail and p.item_id = p_item and p.read_at is null;
  v_closer := found;
 end if;

 if v_closer then
  update private.yumi_pet_care c set bond = c.bond + 1, updated_at = clock_timestamp() where c.user_id = v_user and c.item_id = p_item;
 end if;
 return jsonb_build_object('closer', v_closer, 'care', private.yumi_care_state(v_user));
end;
$$;

-- 6. Home from a trip with a postcard: one a day at most, each picture once,
-- and only from one who was the reader's before today began.
create or replace function private.receive_yumi_postcard(p_item text, p_card text, p_day date) returns jsonb
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 v_day date;
 v_zone text;
 v_from timestamptz;
 v_since timestamptz;
 v_arrived boolean := false;
begin
 if coalesce(p_card, '') !~ '^[a-z0-9-]{1,64}$' or coalesce(p_item, '') = 'egg-yumi' then
  raise exception using errcode = '22023', message = 'That is not a postcard.';
 end if;
 perform private.hold_yumi_pet(v_user, p_item);
 v_day := private.yumi_care_day(v_user, p_day);
 select coalesce(nullif(btrim(np.time_zone), ''), 'UTC') into v_zone
 from public.notification_preferences np where np.user_id = v_user;
 begin
  v_from := v_day::timestamp at time zone coalesce(v_zone, 'UTC');
 exception when others then
  v_from := v_day::timestamp at time zone 'UTC';
 end;
 v_since := (private.yumi_companion_state(v_user, array[p_item]) -> p_item ->> 'since')::timestamptz;
 if v_since < v_from then
  insert into private.yumi_postcards(user_id, card_id, item_id, arrived_on)
  values (v_user, p_card, p_item, v_day) on conflict do nothing;
  v_arrived := found;
 end if;
 return jsonb_build_object('arrived', v_arrived, 'care', private.yumi_care_state(v_user));
end;
$$;

-- 7. Whoever comes out of an egg remembers how it was looked after.
create or replace function private.egg_care_goes_with_it() returns trigger
 language plpgsql security definer set search_path = '' as $$
begin
 begin
  update private.yumi_pet_care c set item_id = new.item_id
  where c.user_id = new.user_id and c.item_id = 'egg-yumi'
   and not exists (select 1 from private.yumi_pet_care o where o.user_id = new.user_id and o.item_id = new.item_id);
  -- One who had been here before keeps its own; the next egg starts anew.
  delete from private.yumi_pet_care c where c.user_id = new.user_id and c.item_id = 'egg-yumi';
 exception when others then
  raise warning 'An egg hatched without its care: %', sqlerrm;
 end;
 return null;
end;
$$;
revoke all on function private.egg_care_goes_with_it() from public, anon, authenticated;
drop trigger if exists yumi_egg_care on private.yumi_eggs;
create trigger yumi_egg_care after update of hatched_at on private.yumi_eggs
 for each row when (new.hatched_at is not null and old.hatched_at is null and new.item_id is not null)
 execute function private.egg_care_goes_with_it();

-- 8. The ways in.
create or replace function public.name_yumi_pet(p_item text, p_name text) returns jsonb
 language sql security invoker set search_path = '' as $$ select private.name_yumi_pet(p_item, p_name); $$;
create or replace function public.care_for_yumi_pet(p_item text, p_kind text, p_detail text default null, p_day date default null) returns jsonb
 language sql security invoker set search_path = '' as $$ select private.care_for_yumi_pet(p_item, p_kind, p_detail, p_day); $$;
create or replace function public.receive_yumi_postcard(p_item text, p_card text, p_day date default null) returns jsonb
 language sql security invoker set search_path = '' as $$ select private.receive_yumi_postcard(p_item, p_card, p_day); $$;
revoke all on function private.name_yumi_pet(text, text), public.name_yumi_pet(text, text),
 private.care_for_yumi_pet(text, text, text, date), public.care_for_yumi_pet(text, text, text, date),
 private.receive_yumi_postcard(text, text, date), public.receive_yumi_postcard(text, text, date) from public, anon, authenticated;
grant execute on function private.name_yumi_pet(text, text), public.name_yumi_pet(text, text),
 private.care_for_yumi_pet(text, text, text, date), public.care_for_yumi_pet(text, text, text, date),
 private.receive_yumi_postcard(text, text, date), public.receive_yumi_postcard(text, text, date) to authenticated;
