-- The egg brought home from the landing page
-- (supabase/migrations/*_landing_first_egg.sql). Synthetic readers only, and
-- everything rolls back: safe on a local database and on production.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/landing_egg.sql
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
 out jsonb;
 v_before integer;
 v_refused boolean;
begin
 perform pg_temp.check(not has_function_privilege('anon', 'public.claim_landing_egg(text)', 'execute'), 'nobody signed out claims an egg');
 perform pg_temp.check(has_function_privilege('authenticated', 'public.claim_landing_egg(text)', 'execute'), 'a reader can');

 perform set_config('request.jwt.claim.sub', a::text, true);
 v_refused := false;
 begin perform private.claim_landing_egg('pal-fox'); exception when others then v_refused := true; end;
 perform pg_temp.check(v_refused, 'only who comes out of an egg');

 v_before := (private.get_yumi_wardrobe() ->> 'balance')::int;
 out := private.claim_landing_egg('hatch-star-whale');
 perform pg_temp.check(out ->> 'status' = 'given', 'a first egg is given');
 perform pg_temp.check((out -> 'state' ->> 'balance')::int = v_before, 'and costs nothing');
 perform pg_temp.check(out -> 'state' -> 'owned' ? 'egg-yumi' and (out -> 'state' -> 'egg' ->> 'needed')::int = 3 and (out -> 'state' -> 'egg' ->> 'words')::int = 0, 'it takes three words, and has had none');
 perform pg_temp.check(out::text not like '%hatch-star-whale%', 'and does not say who');
 out := private.claim_landing_egg('hatch-dragon');
 perform pg_temp.check(out ->> 'status' = 'already' and (select count(*) = 1 and min(inside) = 'hatch-star-whale' from private.yumi_eggs where user_id = a), 'one egg, and whoever was met first');

 perform pg_temp.keep(a, 1, 3);
 out := private.hatch_yumi_egg((select id from private.yumi_eggs where user_id = a));
 perform pg_temp.check(out ->> 'item' = 'hatch-star-whale', 'three words, and they meet again');
 perform pg_temp.check(private.claim_landing_egg('hatch-dragon') ->> 'status' = 'already', 'no second gift once it has hatched');
 perform pg_temp.check((private.buy_yumi_item('egg-yumi') -> 'state' -> 'egg' ->> 'needed')::int = 9, 'the next is the second egg');

 perform set_config('request.jwt.claim.sub', b::text, true);
 perform private.buy_yumi_item('egg-yumi');
 out := private.claim_landing_egg('hatch-parrot');
 perform pg_temp.check(out ->> 'status' = 'already' and (select count(*) from private.yumi_eggs where user_id = b) = 1, 'an egg bought already is their first');
end $$;

select 'landing egg: all passed' as result;
rollback;
