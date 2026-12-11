-- Companions grow up beside the reader, and friends stay found (Chi,
-- 2026-12-10: 會長大、記得你; 專屬友誼 60 組, 等你發現).
--
--   - A companion (pal-*) or a hatchling (hatch-*) remembers the day it came
--     and how many words have been kept since. The page turns those into its
--     days with the reader and its three sizes (lib/shop/growth.ts).
--     Nothing new is stored: the day is the purchase's, or the egg's, and the
--     words are the energy ledger's `save` entries, one per word for good, so
--     deleting a word never makes anyone smaller.
--   - The friendships a reader has seen happen between two pieces worn
--     together (lib/yumi3d/souls/friends.ts) are kept, so they are there on
--     the next phone. They are worth nothing: no cookies, no pieces.
--
-- Safe before the deploy that shows them: yumi_wardrobe_state gains two keys
-- the live code ignores. It is *_yumi_shop_companions.sql's with two lines
-- added (md5 of its body there: 88ca06943058089fd9e6b177ccc6c7dc).
-- Checked by supabase/tests/growing_companions.sql, which rolls back.

-- 1. Who came when, and the words kept since.
create or replace function private.yumi_companion_state(p_user_id uuid, p_owned text[]) returns jsonb
 language sql stable security definer set search_path = '' as $$
 select coalesce(jsonb_object_agg(c.id, jsonb_build_object('since', c.since, 'words', c.words)), '{}'::jsonb)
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
 ) c;
$$;
revoke all on function private.yumi_companion_state(uuid, text[]) from public, anon, authenticated;

-- 2. The friendships seen.
create table if not exists private.yumi_friends_met (
 user_id uuid not null references auth.users(id) on delete cascade,
 pair text not null check (pair ~ '^[a-z0-9-]{1,48}\+[a-z0-9-]{1,48}$'),
 met_at timestamptz not null default clock_timestamp(),
 primary key (user_id, pair)
);
revoke all on private.yumi_friends_met from public, anon, authenticated;

create or replace function private.yumi_friends_state(p_user_id uuid) returns jsonb
 language sql stable security definer set search_path = '' as $$
 select coalesce(jsonb_agg(m.pair order by m.met_at, m.pair), '[]'::jsonb)
 from private.yumi_friends_met m where m.user_id = p_user_id;
$$;
revoke all on function private.yumi_friends_state(uuid) from public, anon, authenticated;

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
 'friends', private.yumi_friends_state(p_user_id))
 from (select p_user_id as id) u
 left join public.yumi_energy_ledger l on l.user_id=u.id
 left join public.yumi_wardrobe w on w.user_id=u.id
 group by w.cookies_spent,w.owned_item_ids,w.outfit;
$$;

-- 3. Keeping what was seen: pairs of pieces the shop knows, at most two
-- hundred a reader (there are sixty). Answers with everyone met so far.
create or replace function private.meet_yumi_friends(p_pairs text[]) returns jsonb
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
begin
 if v_user is null then
  raise exception using errcode = '42501', message = 'Authentication is required to keep a friendship.';
 end if;
 insert into private.yumi_friends_met(user_id, pair)
 select v_user, asked.pair
 from (select distinct pair from unnest(p_pairs[1:200]) as pair) asked
 where asked.pair ~ '^[a-z0-9-]{1,48}\+[a-z0-9-]{1,48}$'
  and exists (select 1 from public.yumi_shop_items i where i.id = split_part(asked.pair, '+', 1))
  and exists (select 1 from public.yumi_shop_items i where i.id = split_part(asked.pair, '+', 2))
 order by asked.pair
 limit greatest(0, 200 - (select count(*) from private.yumi_friends_met m where m.user_id = v_user))
 on conflict do nothing;
 return private.yumi_friends_state(v_user);
end;
$$;
create or replace function public.meet_yumi_friends(p_pairs text[]) returns jsonb
 language sql security invoker set search_path = '' as $$ select private.meet_yumi_friends(p_pairs); $$;
revoke all on function private.meet_yumi_friends(text[]), public.meet_yumi_friends(text[]) from public, anon, authenticated;
grant execute on function private.meet_yumi_friends(text[]), public.meet_yumi_friends(text[]) to authenticated;
