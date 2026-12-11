-- The egg, its hatchlings and what a chest may hold
-- (supabase/migrations/*_yumi_shop_companions.sql, and the count by threes:
-- *_yumi_shop_seventh_egg.sql).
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
 v_needs integer[] := array[3, 9, 27, 81, 81, 81, 81];
 n integer;
 v_inside text;
begin
 perform pg_temp.check((select count(*) from public.yumi_shop_items where reward_pool = 'egg' and limited and not available and not in_chest) = 7, 'seven hatchlings, never sold');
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
 perform pg_temp.check(v_egg is not null and (out -> 'state' -> 'egg' ->> 'words')::int = 0 and (out -> 'state' -> 'egg' ->> 'needed')::int = 3, 'a first egg takes three words, and has had none');
 v_inside := (select inside from private.yumi_eggs where id = v_egg);
 perform pg_temp.check((select reward_pool from public.yumi_shop_items where id = v_inside) = 'egg', 'somebody is inside from the first');
 perform pg_temp.check(out -> 'state' -> 'egg' -> 'tone' = 'null'::jsonb and out -> 'state' -> 'egg' -> 'voice' = 'null'::jsonb and out::text not like '%' || v_inside || '%', 'and nothing says who');
 out := private.buy_yumi_item('egg-yumi');
 perform pg_temp.check(out ->> 'status' = 'owned' and (select count(*) from private.yumi_eggs where user_id = a) = 1, 'one egg at a time, never charged twice');
 perform pg_temp.check((out -> 'state' ->> 'balance')::int = i - 99, 'paid once');

 -- The shell's colour after a third of its words, a voice after two.
 perform pg_temp.keep(a, 41, 41);
 out := private.get_yumi_wardrobe() -> 'egg';
 perform pg_temp.check(out ->> 'tone' = (select tone from private.yumi_egg_clue(v_inside)) and out -> 'voice' = 'null'::jsonb, 'a third on, its colour');
 perform pg_temp.keep(a, 42, 42);
 out := private.get_yumi_wardrobe() -> 'egg';
 perform pg_temp.check(out ->> 'voice' = (select voice from private.yumi_egg_clue(v_inside)), 'two thirds on, its voice');

 -- Two words are not enough; a word deleted and kept again is not two.
 delete from public.vocabulary_items where user_id = a and word = 'audit42';
 perform pg_temp.keep(a, 42, 42);
 out := private.hatch_yumi_egg(v_egg);
 perform pg_temp.check(out ->> 'status' = 'waiting' and (out -> 'state' -> 'egg' ->> 'words')::int = 2, 'two words are not three');

 -- Nobody hatches another reader's egg.
 perform set_config('request.jwt.claim.sub', b::text, true);
 v_refused := false;
 begin perform private.hatch_yumi_egg(v_egg); exception when others then v_refused := true; end;
 perform pg_temp.check(v_refused, 'another reader''s egg');

 -- The third opens it: the egg goes, off Yumi too.
 perform set_config('request.jwt.claim.sub', a::text, true);
 perform private.wear_yumi_outfit('{"charm":"egg-yumi"}'::jsonb);
 perform pg_temp.keep(a, 73, 80);
 perform pg_temp.check((private.get_yumi_wardrobe() -> 'egg' ->> 'words')::int = 3, 'never more than it needs');
 out := private.hatch_yumi_egg(v_egg);
 v_first := out ->> 'item';
 perform pg_temp.check(out ->> 'status' = 'hatched' and v_first = v_inside, 'who was inside came out');
 perform pg_temp.check(out -> 'state' -> 'owned' ? v_first and not (out -> 'state' -> 'owned' ? 'egg-yumi'), 'it is the reader''s and the egg is gone');
 perform pg_temp.check(out -> 'state' -> 'outfit' = '{}'::jsonb and out -> 'state' -> 'egg' = 'null'::jsonb, 'the egg is off Yumi');
 again := private.hatch_yumi_egg(v_egg);
 perform pg_temp.check(again ->> 'item' = v_first and jsonb_array_length(again -> 'state' -> 'owned') = jsonb_array_length(out -> 'state' -> 'owned'), 'asked twice, the same one');

 -- Six more eggs: nine words, twenty-seven, then eighty-one each; never one twice.
 for i in 1..6 loop
  n := v_needs[i + 1];
  out := private.buy_yumi_item('egg-yumi');
  perform pg_temp.check(out ->> 'status' = 'bought' and (out -> 'state' -> 'egg' ->> 'needed')::int = n, 'egg ' || (i + 1) || ' takes ' || n);
  v_egg := (out -> 'state' -> 'egg' ->> 'id')::uuid;
  perform pg_temp.keep(a, 100 * i, 100 * i + n - 2);
  perform pg_temp.check(private.hatch_yumi_egg(v_egg) ->> 'status' = 'waiting', 'one word short of ' || n);
  perform pg_temp.keep(a, 100 * i + n - 1, 100 * i + n - 1);
  out := private.hatch_yumi_egg(v_egg);
  perform pg_temp.check(out ->> 'status' = 'hatched', 'hatched ' || (i + 1));
 end loop;
 perform pg_temp.check((select count(distinct item_id) from private.yumi_eggs where user_id = a) = 7, 'all seven, each once');
 v_refused := false;
 begin perform private.buy_yumi_item('egg-yumi'); exception when others then v_refused := true; end;
 perform pg_temp.check(v_refused, 'no eighth egg');

 -- An egg from before anyone was settled inside still hatches into someone.
 perform set_config('request.jwt.claim.sub', b::text, true);
 out := private.buy_yumi_item('egg-yumi');
 v_egg := (out -> 'state' -> 'egg' ->> 'id')::uuid;
 update private.yumi_eggs set inside = null where id = v_egg;
 perform pg_temp.keep(b, 1, 3);
 perform pg_temp.check(private.get_yumi_wardrobe() -> 'egg' -> 'tone' = 'null'::jsonb, 'no clue to nobody');
 perform pg_temp.check(private.hatch_yumi_egg(v_egg) ->> 'status' = 'hatched', 'and still it hatches');
 perform set_config('request.jwt.claim.sub', a::text, true);

 -- Every one an egg may hold has a colour and a voice of its own.
 perform pg_temp.check((select count(distinct c.tone) = 7 and count(distinct c.voice) = 7 from public.yumi_shop_items i cross join lateral private.yumi_egg_clue(i.id) c where i.reward_pool = 'egg'), 'seven colours, seven voices');

 -- The rest are bought once, as any piece.
 out := private.buy_yumi_item('pal-fox');
 perform pg_temp.check(out ->> 'status' = 'bought', 'a companion bought');
 out := private.buy_yumi_item('pal-fox');
 perform pg_temp.check(out ->> 'status' = 'owned', 'and only once');

 -- The browser may call the one function and read no egg.
 perform pg_temp.check(has_function_privilege('authenticated', 'public.hatch_yumi_egg(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.hatch_yumi_egg(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'private.yumi_egg_state(uuid)', 'execute')
  and not has_table_privilege('authenticated', 'private.yumi_eggs', 'select')
  and not has_function_privilege('authenticated', 'private.yumi_egg_clue(text)', 'execute')
  and not has_function_privilege('authenticated', 'private.yumi_egg_needs(uuid)', 'execute'), 'grants');
end $$;

rollback;
select 'companions: all passed' as result;
