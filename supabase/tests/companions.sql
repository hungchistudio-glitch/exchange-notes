-- The egg, its hatchlings and what a chest may hold
-- (supabase/migrations/*_yumi_shop_companions.sql).
-- Synthetic readers and words only, and everything rolls back: safe on a
-- local database and on production.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/companions.sql
--
-- Any failed expectation raises, which aborts the transaction; the last
-- line printed is "companions: all passed" only when every check held.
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

-- Keeps words, as saving them in the app does (the trigger writes the ledger).
create function pg_temp.keep(p_user uuid, p_from integer, p_to integer) returns void language sql as $$
 insert into public.vocabulary_items(user_id, word, translation, word_language, translation_language)
 select p_user, 'audit' || i, '測試', 'en', 'zh-TW' from generate_series(p_from, p_to) i;
$$;

do $$
declare
 a uuid := pg_temp.reader(5000);
 b uuid := pg_temp.reader(5000);
 out jsonb;
 again jsonb;
 v_egg uuid;
 v_first text;
 v_refused boolean;
 i integer;
begin
 perform pg_temp.check((select count(*) from public.yumi_shop_items where reward_pool = 'egg' and limited and not available and not in_chest) = 6, 'six hatchlings, never sold');
 perform pg_temp.check((select count(*) from public.yumi_shop_items where (id like 'pal-%' or id in ('word-locket','egg-yumi')) and available and not limited and not in_chest) = 14, 'fourteen on sale, none in a chest');
 perform pg_temp.check((select count(*) from public.yumi_shop_items where id like 'lv-%' and in_chest) = 0, 'no living skin in a chest');
 perform pg_temp.check((select prosrc like '%i.available and i.in_chest%' from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'hangyumi_guess'), 'the chest asks in_chest');

 -- A hatchling is never for sale.
 perform set_config('request.jwt.claim.sub', a::text, true);
 v_refused := false;
 begin perform private.buy_yumi_item('hatch-dragon'); exception when others then v_refused := true; end;
 perform pg_temp.check(v_refused, 'a hatchling cannot be bought');
 perform pg_temp.check(private.get_yumi_wardrobe() -> 'egg' = 'null'::jsonb, 'no egg yet');

 -- Words kept before the egg do not count.
 perform pg_temp.keep(a, 1, 40);
 i := (private.get_yumi_wardrobe() ->> 'balance')::int;
 out := private.buy_yumi_item('egg-yumi');
 perform pg_temp.check(out ->> 'status' = 'bought', 'an egg bought');
 v_egg := (out -> 'state' -> 'egg' ->> 'id')::uuid;
 perform pg_temp.check(v_egg is not null and (out -> 'state' -> 'egg' ->> 'words')::int = 0 and (out -> 'state' -> 'egg' ->> 'needed')::int = 33, 'a new egg has no words');
 out := private.buy_yumi_item('egg-yumi');
 perform pg_temp.check(out ->> 'status' = 'owned' and (select count(*) from private.yumi_eggs where user_id = a) = 1, 'one egg at a time, never charged twice');
 perform pg_temp.check((out -> 'state' ->> 'balance')::int = i - 99, 'paid once');

 -- 32 words are not enough; a word deleted and kept again is not two.
 perform pg_temp.keep(a, 41, 72);
 delete from public.vocabulary_items where user_id = a and word = 'audit72';
 perform pg_temp.keep(a, 72, 72);
 out := private.hatch_yumi_egg(v_egg);
 perform pg_temp.check(out ->> 'status' = 'waiting' and (out -> 'state' -> 'egg' ->> 'words')::int = 32, '32 words are not 33');

 -- Nobody hatches another reader's egg.
 perform set_config('request.jwt.claim.sub', b::text, true);
 v_refused := false;
 begin perform private.hatch_yumi_egg(v_egg); exception when others then v_refused := true; end;
 perform pg_temp.check(v_refused, 'another reader''s egg');

 -- The thirty-third opens it: the egg goes, off Yumi too.
 perform set_config('request.jwt.claim.sub', a::text, true);
 perform private.wear_yumi_outfit('{"charm":"egg-yumi"}'::jsonb);
 perform pg_temp.keep(a, 73, 80);
 out := private.hatch_yumi_egg(v_egg);
 v_first := out ->> 'item';
 perform pg_temp.check(out ->> 'status' = 'hatched' and (select reward_pool from public.yumi_shop_items where id = v_first) = 'egg', 'a hatchling came out');
 perform pg_temp.check(out -> 'state' -> 'owned' ? v_first and not (out -> 'state' -> 'owned' ? 'egg-yumi'), 'it is the reader''s and the egg is gone');
 perform pg_temp.check(out -> 'state' -> 'outfit' = '{}'::jsonb and out -> 'state' -> 'egg' = 'null'::jsonb, 'the egg is off Yumi');
 again := private.hatch_yumi_egg(v_egg);
 perform pg_temp.check(again ->> 'item' = v_first and jsonb_array_length(again -> 'state' -> 'owned') = jsonb_array_length(out -> 'state' -> 'owned'), 'asked twice, the same one');

 -- Five more eggs, five more hatchlings, never one twice.
 for i in 1..5 loop
  out := private.buy_yumi_item('egg-yumi');
  perform pg_temp.check(out ->> 'status' = 'bought', 'egg ' || (i + 1));
  perform pg_temp.keep(a, 100 * i, 100 * i + 32);
  out := private.hatch_yumi_egg((out -> 'state' -> 'egg' ->> 'id')::uuid);
  perform pg_temp.check(out ->> 'status' = 'hatched', 'hatched ' || (i + 1));
 end loop;
 perform pg_temp.check((select count(distinct item_id) from private.yumi_eggs where user_id = a) = 6, 'all six, each once');
 v_refused := false;
 begin perform private.buy_yumi_item('egg-yumi'); exception when others then v_refused := true; end;
 perform pg_temp.check(v_refused, 'no seventh egg');

 -- The rest are bought once, as any piece.
 out := private.buy_yumi_item('pal-fox');
 perform pg_temp.check(out ->> 'status' = 'bought', 'a companion bought');
 out := private.buy_yumi_item('pal-fox');
 perform pg_temp.check(out ->> 'status' = 'owned', 'and only once');

 -- The browser may call the one function and read no egg.
 perform pg_temp.check(has_function_privilege('authenticated', 'public.hatch_yumi_egg(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.hatch_yumi_egg(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'private.yumi_egg_state(uuid)', 'execute')
  and not has_table_privilege('authenticated', 'private.yumi_eggs', 'select'), 'grants');
end $$;

rollback;
select 'companions: all passed' as result;
