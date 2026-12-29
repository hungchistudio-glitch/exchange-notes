-- Everyone's first egg (supabase/migrations/*_first_egg_for_everyone.sql).
-- Synthetic readers and words only, and everything rolls back: safe on a
-- local database and on production.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/first_egg.sql
begin;

create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
 if ok is distinct from true then raise exception 'FAILED: %', what; end if;
end $$;

create function pg_temp.reader(p_cookies integer) returns uuid language plpgsql as $$
declare u uuid := gen_random_uuid();
begin
 insert into auth.users(id, email, raw_user_meta_data) values (u, u::text || '@audit.invalid', '{}'::jsonb);
 insert into public.yumi_energy_ledger(user_id, kind, amount, source_key, notified_at) values (u, 'paid', p_cookies, 'audit', now());
 return u;
end $$;

create function pg_temp.keep(p_user uuid, p_from integer, p_to integer) returns void language sql as $$
 insert into public.vocabulary_items(user_id, word, translation, word_language, translation_language)
 select p_user, 'audit' || i, '測試', 'en', 'zh-TW' from generate_series(p_from, p_to) i;
$$;

do $$
declare
 a uuid := pg_temp.reader(500);
 b uuid := pg_temp.reader(500);
 c uuid := pg_temp.reader(500);
 out jsonb;
 v_ledger integer;
begin
 perform pg_temp.check(not has_function_privilege('authenticated', 'private.give_first_egg(uuid)', 'execute')
  and not has_function_privilege('anon', 'private.give_first_egg(uuid)', 'execute'), 'no reader lays an egg by themself');
 perform pg_temp.check((select count(*) from public.profiles p where p.onboarding_completed
  and not exists (select 1 from private.yumi_eggs e where e.user_id = p.id)
  and not exists (select 1 from public.yumi_wardrobe w join public.yumi_shop_items i on i.id = any(w.owned_item_ids) and i.reward_pool = 'egg' where w.user_id = p.id)) = 0,
  'nobody who has settled in is without one');

 -- Not before they are in.
 perform set_config('request.jwt.claim.sub', a::text, true);
 perform pg_temp.check((select count(*) from private.yumi_eggs where user_id = a) = 0, 'no egg before the door');
 select count(*) into v_ledger from public.yumi_energy_ledger where user_id = a;
 update public.profiles set onboarding_completed = true where id = a;
 perform pg_temp.check((select count(*) = 1 and min(gift) = 'first' and min(inside) like 'hatch-%' from private.yumi_eggs where user_id = a), 'an egg at the door, and someone in it');
 out := private.get_yumi_wardrobe();
 perform pg_temp.check(out -> 'owned' ? 'egg-yumi' and (out -> 'egg' ->> 'needed')::int = 3 and (out -> 'egg' ->> 'words')::int = 0, 'it waits for three words');
 perform pg_temp.check((select count(*) from public.yumi_energy_ledger where user_id = a) = v_ledger and (out ->> 'balance')::int = 500, 'and cost nothing');

 -- Once: whatever is set again.
 update public.profiles set onboarding_completed = false where id = a;
 update public.profiles set onboarding_completed = true where id = a;
 perform pg_temp.check((select count(*) from private.yumi_eggs where user_id = a) = 1 and not private.give_first_egg(a), 'one egg, never a second gift');

 -- Whoever was met on the landing page moves in, once.
 out := private.claim_landing_egg('hatch-star-whale');
 perform pg_temp.check(out ->> 'status' = 'given' and (select count(*) = 1 and min(inside) = 'hatch-star-whale' and min(gift) = 'met' from private.yumi_eggs where user_id = a), 'whoever they met moves in');
 perform pg_temp.check(out::text not like '%hatch-star-whale%', 'and it does not say who');
 perform pg_temp.check(private.claim_landing_egg('hatch-dragon') ->> 'status' = 'already' and (select min(inside) = 'hatch-star-whale' from private.yumi_eggs where user_id = a), 'and stays');

 perform pg_temp.keep(a, 1, 3);
 out := private.hatch_yumi_egg((select id from private.yumi_eggs where user_id = a));
 perform pg_temp.check(out ->> 'item' = 'hatch-star-whale', 'three words, and they meet again');
 perform pg_temp.check(not private.give_first_egg(a), 'no gift once it has hatched');
 perform pg_temp.check((private.buy_yumi_item('egg-yumi') -> 'state' -> 'egg' ->> 'needed')::int = 9, 'the next is the second egg');

 -- One bought before is their first.
 perform set_config('request.jwt.claim.sub', b::text, true);
 perform private.buy_yumi_item('egg-yumi');
 update public.profiles set onboarding_completed = true where id = b;
 perform pg_temp.check((select count(*) = 1 and min(gift) is null from private.yumi_eggs where user_id = b), 'an egg bought already is their first');
 perform pg_temp.check(private.claim_landing_egg('hatch-parrot') ->> 'status' = 'already' and (select min(gift) is null from private.yumi_eggs where user_id = b), 'and nobody is moved into it');

 -- A stranger to the landing page gets whoever it is, by the same three words.
 perform set_config('request.jwt.claim.sub', c::text, true);
 update public.profiles set onboarding_completed = true where id = c;
 perform pg_temp.keep(c, 1, 2);
 perform pg_temp.check(private.hatch_yumi_egg((select id from private.yumi_eggs where user_id = c)) ->> 'status' = 'waiting', 'two words are not three');
 perform pg_temp.keep(c, 3, 3);
 out := private.hatch_yumi_egg((select id from private.yumi_eggs where user_id = c));
 perform pg_temp.check(out ->> 'status' = 'hatched' and out ->> 'item' like 'hatch-%', 'three words hatch it');
end $$;

select 'first egg: all passed' as result;
rollback;
