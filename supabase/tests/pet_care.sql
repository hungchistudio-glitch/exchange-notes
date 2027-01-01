-- Looking after the little ones: names, the bond, postcards, the egg
-- (supabase/migrations/*_yumi_pet_care.sql).
-- Synthetic readers only, and everything rolls back: safe on a local
-- database and on production.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/pet_care.sql
--
-- Any failed expectation raises, which aborts the transaction.
begin;

create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
 if ok is distinct from true then raise exception 'FAILED: %', what; end if;
end $$;

create function pg_temp.reader() returns uuid language plpgsql as $$
declare u uuid := gen_random_uuid();
begin
 insert into auth.users(id, email, raw_user_meta_data) values (u, u::text || '@audit.invalid', '{}'::jsonb);
 insert into public.yumi_energy_ledger(user_id, kind, amount, source_key, notified_at) values (u, 'paid', 5000, 'audit', now());
 return u;
end $$;

-- What is asked, and whether it was refused.
create function pg_temp.refused(ask text) returns boolean language plpgsql as $$
begin
 execute ask;
 return false;
exception when others then return true;
end $$;

do $$
declare
 a uuid := pg_temp.reader();
 b uuid := pg_temp.reader();
 s jsonb;
 v_today date;
begin
 perform set_config('request.jwt.claim.sub', a::text, true);
 v_today := public.ai_quota_local_day(a);
 s := private.get_yumi_wardrobe() -> 'care';
 perform pg_temp.check(s -> 'pets' = '{}'::jsonb and s -> 'cards' = '[]'::jsonb, 'nobody looked after yet');
 perform pg_temp.check((s ->> 'day')::date = v_today, 'the reader''s own day');
 perform private.buy_yumi_item('pal-fox');
 perform private.buy_yumi_item('word-locket');

 -- A name: trimmed, changed, taken back; only for one of one's own.
 s := private.name_yumi_pet('pal-fox', '  麻  糬 ');
 perform pg_temp.check(s -> 'pets' -> 'pal-fox' ->> 'name' = '麻 糬', 'named, its spaces tidied');
 s := private.name_yumi_pet('pal-fox', 'Momo');
 perform pg_temp.check(s -> 'pets' -> 'pal-fox' ->> 'name' = 'Momo', 'and renamed');
 perform pg_temp.check(pg_temp.refused($q$select private.name_yumi_pet('pal-fox', 'seventeen letters')$q$), 'not more than 16');
 perform pg_temp.check(pg_temp.refused($q$select private.name_yumi_pet('pal-bat', 'Nox')$q$), 'not one that is not here');
 perform pg_temp.check(pg_temp.refused($q$select private.name_yumi_pet('word-locket', 'Lock')$q$), 'not a locket');
 s := private.name_yumi_pet('pal-fox', '   ');
 perform pg_temp.check(s -> 'pets' -> 'pal-fox' -> 'name' = 'null'::jsonb, 'nameless again');
 perform pg_temp.check((s -> 'pets' -> 'pal-fox' ->> 'bond')::int = 0, 'a name is not a care');

 -- Helped and stroked once a day each.
 s := public.care_for_yumi_pet('pal-fox', 'help', 'towel');
 perform pg_temp.check((s ->> 'closer')::boolean and (s -> 'care' -> 'pets' -> 'pal-fox' ->> 'bond')::int = 1, 'helped: one step closer');
 perform pg_temp.check(s -> 'care' -> 'pets' -> 'pal-fox' ->> 'with' = 'towel' and (s -> 'care' -> 'pets' -> 'pal-fox' ->> 'helped')::date = v_today, 'with what, and when');
 s := public.care_for_yumi_pet('pal-fox', 'help', 'comb');
 perform pg_temp.check(not (s ->> 'closer')::boolean and s -> 'care' -> 'pets' -> 'pal-fox' ->> 'with' = 'towel', 'once a day');
 s := public.care_for_yumi_pet('pal-fox', 'stroke', null);
 s := public.care_for_yumi_pet('pal-fox', 'stroke', null);
 perform pg_temp.check((s -> 'care' -> 'pets' -> 'pal-fox' ->> 'bond')::int = 2, 'stroked, and once a day too');
 update private.yumi_pet_care set helped_on = v_today - 1, stroked_on = v_today - 1 where user_id = a;
 perform public.care_for_yumi_pet('pal-fox', 'help', 'comb');
 s := public.care_for_yumi_pet('pal-fox', 'stroke', null);
 perform pg_temp.check((s -> 'care' -> 'pets' -> 'pal-fox' ->> 'bond')::int = 4, 'and again the next day');

 -- Three places it likes, each found once.
 perform public.care_for_yumi_pet('pal-fox', 'spot', 'chin');
 perform public.care_for_yumi_pet('pal-fox', 'spot', 'chin');
 perform public.care_for_yumi_pet('pal-fox', 'spot', 'crown');
 perform public.care_for_yumi_pet('pal-fox', 'spot', 'cheek');
 s := public.care_for_yumi_pet('pal-fox', 'spot', 'nose');
 perform pg_temp.check(jsonb_array_length(s -> 'care' -> 'pets' -> 'pal-fox' -> 'spots') = 3, 'three places');
 perform pg_temp.check((s -> 'care' -> 'pets' -> 'pal-fox' ->> 'bond')::int = 7, 'a step for each');
 perform pg_temp.check(pg_temp.refused($q$select public.care_for_yumi_pet('pal-fox', 'feed', 'word')$q$), 'nothing else is a care');
 perform pg_temp.check(pg_temp.refused($q$select public.care_for_yumi_pet('pal-fox', 'help', null)$q$), 'helped with something');
 perform pg_temp.check((select count(*) from public.yumi_energy_ledger where user_id = a) = 3, 'nothing is paid for it');

 -- A postcard: not on the day it came, one a day, each picture once.
 s := public.receive_yumi_postcard('pal-fox', 'kyoto-dawn');
 perform pg_temp.check(not (s ->> 'arrived')::boolean, 'it came only today');
 update public.yumi_energy_ledger set created_at = now() - interval '3 days' where user_id = a and source_key = 'pal-fox';
 s := public.receive_yumi_postcard('pal-fox', 'kyoto-dawn');
 perform pg_temp.check((s ->> 'arrived')::boolean and s -> 'care' -> 'cards' -> 0 ->> 'card' = 'kyoto-dawn', 'home with a postcard');
 s := public.receive_yumi_postcard('pal-fox', 'kyoto-dusk');
 perform pg_temp.check(not (s ->> 'arrived')::boolean and jsonb_array_length(s -> 'care' -> 'cards') = 1, 'one a day');
 update private.yumi_postcards set arrived_on = v_today - 1 where user_id = a;
 s := public.receive_yumi_postcard('pal-fox', 'kyoto-dawn');
 perform pg_temp.check(not (s ->> 'arrived')::boolean, 'never the same twice');
 s := public.receive_yumi_postcard('pal-fox', 'kyoto-dusk');
 perform pg_temp.check((s ->> 'arrived')::boolean and s -> 'care' -> 'cards' -> 0 ->> 'card' = 'kyoto-dusk', 'another the next day, the newest first');
 s := public.care_for_yumi_pet('pal-fox', 'card', 'kyoto-dawn');
 s := public.care_for_yumi_pet('pal-fox', 'card', 'kyoto-dawn');
 perform pg_temp.check((s -> 'care' -> 'pets' -> 'pal-fox' ->> 'bond')::int = 8 and (s -> 'care' -> 'cards' -> 1 ->> 'read')::boolean, 'read once');
 perform pg_temp.check(pg_temp.refused($q$select public.receive_yumi_postcard('egg-yumi', 'kyoto-night')$q$), 'an egg stays at home');

 -- The device's own day, to within one of the account's.
 update private.yumi_pet_care set stroked_on = v_today where user_id = a;
 s := public.care_for_yumi_pet('pal-fox', 'stroke', null, v_today + 1);
 perform pg_temp.check((s ->> 'closer')::boolean and (s -> 'care' -> 'pets' -> 'pal-fox' ->> 'stroked')::date = v_today + 1, 'past midnight already where the reader is');
 s := public.care_for_yumi_pet('pal-fox', 'stroke', null, v_today + 9);
 perform pg_temp.check(not (s ->> 'closer')::boolean, 'not next week');

 -- Days with no signal, told in order once there is one: each is a step (*_yumi_pet_care_told_late.sql).
 update private.yumi_pet_care set stroked_on = v_today - 5, helped_on = v_today - 5 where user_id = a;
 perform public.care_for_yumi_pet('pal-fox', 'stroke', null, v_today - 3);
 perform public.care_for_yumi_pet('pal-fox', 'stroke', null, v_today - 3);
 perform public.care_for_yumi_pet('pal-fox', 'help', 'towel', v_today - 2);
 perform public.care_for_yumi_pet('pal-fox', 'stroke', null, v_today - 2);
 s := public.care_for_yumi_pet('pal-fox', 'stroke', null);
 perform pg_temp.check((s -> 'care' -> 'pets' -> 'pal-fox' ->> 'bond')::int = 13 and (s -> 'care' -> 'pets' -> 'pal-fox' ->> 'stroked')::date = v_today, 'four steps for three days, and it never goes back');
 s := public.care_for_yumi_pet('pal-fox', 'stroke', null, v_today - 2);
 perform pg_temp.check(not (s ->> 'closer')::boolean, 'a day already passed is not counted again');
 s := public.care_for_yumi_pet('pal-fox', 'help', 'comb', v_today - 40);
 perform pg_temp.check((s -> 'care' -> 'pets' -> 'pal-fox' ->> 'helped')::date = v_today, 'last month is today');
 perform pg_temp.check(not has_function_privilege('authenticated', 'private.yumi_deed_day(uuid,date)', 'execute'), 'nobody asks it');

 -- Another reader's are another's.
 perform set_config('request.jwt.claim.sub', b::text, true);
 perform pg_temp.check(private.get_yumi_wardrobe() -> 'care' -> 'pets' = '{}'::jsonb, 'b sees none of it');
 perform pg_temp.check(pg_temp.refused($q$select public.care_for_yumi_pet('pal-fox', 'stroke', null)$q$), 'nor cares for a''s fox');

 -- The egg: stroked only, and whoever hatches remembers; the next starts anew.
 perform private.give_first_egg(b);
 s := public.care_for_yumi_pet('egg-yumi', 'stroke', null);
 perform pg_temp.check((s -> 'care' -> 'pets' -> 'egg-yumi' ->> 'bond')::int = 1, 'an egg is stroked');
 perform pg_temp.check(pg_temp.refused($q$select public.care_for_yumi_pet('egg-yumi', 'help', 'towel')$q$), 'and nothing else');
 perform pg_temp.check(pg_temp.refused($q$select private.name_yumi_pet('egg-yumi', 'Egg')$q$), 'nor named');
 insert into public.vocabulary_items(user_id, word, translation, word_language, translation_language)
 select b, 'audit' || i, '測試', 'en', 'zh-TW' from generate_series(1, 3) i;
 s := private.hatch_yumi_egg((private.yumi_egg_state(b) ->> 'id')::uuid);
 perform pg_temp.check(s ->> 'status' = 'hatched', 'it hatched');
 perform pg_temp.check((s -> 'state' -> 'care' -> 'pets' -> (s ->> 'item') ->> 'bond')::int = 1, 'it remembers being stroked');
 perform pg_temp.check(s -> 'state' -> 'care' -> 'pets' -> 'egg-yumi' is null, 'the next egg starts anew');

 -- Nobody signed in, and nobody's tables from outside.
 perform set_config('request.jwt.claim.sub', '', true);
 perform pg_temp.check(pg_temp.refused($q$select public.care_for_yumi_pet('pal-fox', 'stroke', null)$q$), 'signed in');
 perform pg_temp.check(not has_table_privilege('authenticated', 'private.yumi_pet_care', 'select') and not has_table_privilege('authenticated', 'private.yumi_postcards', 'select'), 'asked only through the functions');
 perform pg_temp.check(not has_function_privilege('anon', 'public.care_for_yumi_pet(text,text,text,date)', 'execute'), 'by a reader');
 perform pg_temp.check(not has_function_privilege('authenticated', 'private.yumi_care_state(uuid)', 'execute') and not has_function_privilege('authenticated', 'private.hold_yumi_pet(uuid,text)', 'execute'), 'and nobody else''s');

 raise notice 'pet care: all passed';
end $$;

rollback;
