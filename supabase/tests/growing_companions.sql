-- Companions that grow with the words kept, and the friendships seen
-- (supabase/migrations/*_yumi_growing_companions.sql).
-- Synthetic readers and words only, and everything rolls back: safe on a
-- local database and on production.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/growing_companions.sql
--
-- Any failed expectation raises, which aborts the transaction; the last
-- line printed is "growing companions: all passed" only when every check held.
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
 s jsonb;
 v_refused boolean;
begin
 perform set_config('request.jwt.claim.sub', a::text, true);
 s := private.get_yumi_wardrobe();
 perform pg_temp.check(s -> 'companions' = '{}'::jsonb, 'nobody came yet');
 perform pg_temp.check(s -> 'friends' = '[]'::jsonb, 'no friends met yet');

 -- Words kept before it came are not its own; a chain bought is nobody.
 perform pg_temp.keep(a, 1, 5);
 perform private.buy_yumi_item('pal-fox');
 perform private.buy_yumi_item('word-locket');
 s := private.get_yumi_wardrobe();
 perform pg_temp.check((select count(*) from jsonb_object_keys(s -> 'companions')) = 1, 'the fox only');
 perform pg_temp.check((s -> 'companions' -> 'pal-fox' ->> 'words')::int = 0, 'the fox has no words yet');
 perform pg_temp.check((s -> 'companions' -> 'pal-fox' ->> 'since')::timestamptz > now() - interval '1 minute', 'the fox came just now');

 -- Each word counts once, and deleting it takes nothing back.
 perform pg_temp.keep(a, 6, 12);
 s := private.get_yumi_wardrobe();
 perform pg_temp.check((s -> 'companions' -> 'pal-fox' ->> 'words')::int = 7, 'seven words together');
 delete from public.vocabulary_items where user_id = a and word in ('audit7', 'audit8');
 perform pg_temp.keep(a, 7, 8);
 s := private.get_yumi_wardrobe();
 perform pg_temp.check((s -> 'companions' -> 'pal-fox' ->> 'words')::int = 7, 'never fewer, and never twice');

 -- Another reader's words are not a's, and b has nobody.
 perform pg_temp.keep(b, 1, 3);
 s := private.get_yumi_wardrobe();
 perform pg_temp.check((s -> 'companions' -> 'pal-fox' ->> 'words')::int = 7, 'only its own reader');

 -- A hatchling counts from the day it hatched.
 insert into private.yumi_eggs(user_id, bought_at, hatched_at, item_id) values (a, now() - interval '3 days', now() - interval '2 days', 'hatch-dragon');
 s := private.get_yumi_wardrobe();
 perform pg_temp.check(s -> 'companions' -> 'hatch-dragon' is null, 'not before it is the reader''s');
 update public.yumi_wardrobe set owned_item_ids = array_append(owned_item_ids, 'hatch-dragon') where user_id = a;
 s := private.get_yumi_wardrobe();
 perform pg_temp.check((s -> 'companions' -> 'hatch-dragon' ->> 'words')::int = 12, 'the dragon, from the day it hatched');

 -- Friendships: kept once, in the order they were met, and only of pieces the shop knows.
 s := private.meet_yumi_friends(array['pal-fox+pal-red-panda']);
 perform pg_temp.check(s = '["pal-fox+pal-red-panda"]'::jsonb, 'one friendship');
 s := private.meet_yumi_friends(array['pal-fox+pal-red-panda', 'pal-fox+nobody', 'DROP TABLE', 'pal-bat+pal-firefly-jar', null]);
 perform pg_temp.check(jsonb_array_length(s) = 2, 'only real pairs, once each');
 perform pg_temp.check(private.get_yumi_wardrobe() -> 'friends' = s, 'and the wardrobe says so');
 s := private.meet_yumi_friends(null);
 perform pg_temp.check(jsonb_array_length(s) = 2, 'nothing new is no trouble');

 perform set_config('request.jwt.claim.sub', b::text, true);
 perform pg_temp.check(private.get_yumi_wardrobe() -> 'friends' = '[]'::jsonb, 'b has met nobody');
 perform set_config('request.jwt.claim.sub', '', true);
 v_refused := false;
 begin perform private.meet_yumi_friends(array['pal-fox+pal-red-panda']); exception when others then v_refused := true; end;
 perform pg_temp.check(v_refused, 'nobody signed in keeps nothing');
 perform pg_temp.check(not has_function_privilege('anon', 'public.meet_yumi_friends(text[])', 'execute'), 'anon may not ask');
 perform pg_temp.check(not has_table_privilege('authenticated', 'private.yumi_friends_met', 'select'), 'the table is the server''s');
end $$;

rollback;
select 'growing companions: all passed' as result;
