-- The games deal the reader's own words first, and a word played is a word
-- reviewed (supabase/migrations/*_games_deal_own_words.sql).
-- Synthetic readers and words only, and everything rolls back: safe on a
-- local database and on production.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/games_own_words.sql
--
-- Any failed expectation raises, which aborts the transaction; the last
-- line printed is "games own words: all passed" only when every check held.
begin;

create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
 if ok is distinct from true then raise exception 'FAILED: %', what; end if;
end $$;

create function pg_temp.reader() returns uuid language plpgsql as $$
declare u uuid := gen_random_uuid();
begin
 insert into auth.users(id, email, raw_user_meta_data) values (u, u::text || '@audit.invalid', '{}'::jsonb);
 return u;
end $$;

-- One word kept, in as many languages as given; due `p_due` ago if it has been
-- answered before, or never answered.
create function pg_temp.keep(p_user uuid, p_texts jsonb, p_from text, p_to text, p_due interval default null, p_kept interval default '1 hour') returns uuid language sql as $$
 insert into public.vocabulary_items(user_id, word, translation, word_language, translation_language, texts, part_of_speech,
  created_at, next_review_at, last_reviewed_at, review_count, correct_count, review_repetitions, review_interval)
 values (p_user, p_texts ->> p_from, p_texts ->> p_to, p_from, p_to, p_texts, 'noun',
  now() - p_kept, now() - coalesce(p_due, '1 minute'), case when p_due is not null then now() - p_due - interval '1 day' end,
  case when p_due is null then 0 else 1 end, case when p_due is null then 0 else 1 end, case when p_due is null then 0 else 1 end,
  case when p_due is null then 0 else 1 end)
 returning id;
$$;

create function pg_temp.start(p_round uuid, p_language text default 'en', p_level text default 'B1', p_game text default 'hangyumi', p_own boolean default true) returns jsonb language sql as $$
 select public.hangyumi_start(p_round, p_language, p_level, 'zh-TW', p_game, p_own);
$$;

-- Guesses each character in turn, and gives back the last answer.
create function pg_temp.guess(p_round uuid, p_letters text) returns jsonb language plpgsql as $$
declare c text; s jsonb;
begin
 foreach c in array regexp_split_to_array(p_letters, '') loop s := public.hangyumi_guess(p_round, c); end loop;
 return s;
end $$;

create function pg_temp.item(p_round uuid) returns uuid language sql as $$ select item_id from public.hangyumi_rounds where id = p_round $$;

insert into public.hangyumi_words(language, level, answer, part_of_speech, clues, source, status)
select l, 'B1', a, 'noun', '{"en":"audit","zh-TW":"測試","es":"prueba","fr":"essai","it":"prova","ja":"試し","ko":"시험"}', 'audit', 'approved'
from (values ('en', 'auditbank'), ('es', 'auditbanco')) z(l, a);

do $$
declare
 a uuid := pg_temp.reader();
 banana uuid; cherry uuid; apple uuid; later uuid; french uuid;
 r1 uuid := gen_random_uuid(); r2 uuid := gen_random_uuid(); r3 uuid := gen_random_uuid(); r4 uuid := gen_random_uuid(); r5 uuid := gen_random_uuid();
 s jsonb;
 v_day date;
begin
 perform set_config('request.jwt.claim.sub', a::text, true);
 v_day := public.ai_quota_local_day(a);
 apple := pg_temp.keep(a, '{"en":"apple","zh-TW":"蘋果"}', 'en', 'zh-TW');
 cherry := pg_temp.keep(a, '{"en":"cherry","zh-TW":"櫻桃"}', 'en', 'zh-TW', '1 day');
 banana := pg_temp.keep(a, '{"en":"banana","zh-TW":"香蕉"}', 'en', 'zh-TW', '2 days');
 later := pg_temp.keep(a, '{"en":"mango","zh-TW":"芒果"}', 'en', 'zh-TW', '-1 day');
 french := pg_temp.keep(a, '{"fr":"pomme","zh-TW":"蘋果樹"}', 'fr', 'zh-TW', '9 days');

 -- The page before this one is dealt built-in words, as it was.
 s := public.hangyumi_start(r1, 'en', 'B1', 'zh-TW', 'hangyumi');
 perform pg_temp.check(s ->> 'status' = 'playing' and not (s ->> 'own')::boolean and s -> 'review' = 'null'::jsonb, 'five arguments: a built-in word');
 perform pg_temp.check((select word_id is not null and item_id is null and own is null from public.hangyumi_rounds where id = r1), 'kept as before');
 delete from public.hangyumi_rounds where id = r1;

 -- The reader's own first: met before, the longest waiting of them.
 s := pg_temp.start(r1);
 perform pg_temp.check((s ->> 'own')::boolean and pg_temp.item(r1) = banana, 'the longest waiting comes first');
 perform pg_temp.check(s ->> 'hint' = '香蕉' and s ->> 'hintLanguage' = 'zh-TW' and s ->> 'level' = 'B1' and s ->> 'language' = 'en'
  and s ->> 'partOfSpeech' = 'noun' and jsonb_array_length(s -> 'slots') = 6, 'with its other side for a clue');
 perform pg_temp.check(s -> 'answer' = 'null'::jsonb and s -> 'card' = 'null'::jsonb and s::text not like '%banana%', 'and never the answer');
 perform pg_temp.check((s -> 'rewards' ->> 'letter')::int = 3, 'at the level chosen');

 -- Asked again from another device, it goes on.
 s := pg_temp.start(r2);
 perform pg_temp.check((s ->> 'id')::uuid = r1, 'the same word goes on');

 -- Guessed: remembered.
 s := pg_temp.guess(r1, 'ban');
 perform pg_temp.check(s ->> 'status' = 'won' and s ->> 'answer' = 'banana' and s #>> '{card,translations,zh-TW,text}' = '香蕉', 'guessed');
 perform pg_temp.check((s #>> '{paid,letter}')::int = 3 and (s #>> '{paid,word}')::int = 9 and (s #>> '{paid,review}')::int = 3, 'paid as a game and as a review');
 perform pg_temp.check((s ->> 'earned')::int = 18 and (s #>> '{today,earned}')::int = 18, 'the review is outside the game''s own count');
 perform pg_temp.check((s ->> 'balance')::int = (select sum(amount) from public.yumi_energy_ledger where user_id = a), 'and in the balance');
 perform pg_temp.check((s #>> '{review,itemId}')::uuid = banana and (s #>> '{review,energy}')::int = 3 and (s #>> '{review,schedule,review_count}')::int = 2
  and s #> '{review,schedule,energy}' is null, 'what it did is said');
 perform pg_temp.check((select review_count = 2 and correct_count = 2 and next_review_at > now() + interval '5 days' from public.vocabulary_items where id = banana), 'the schedule moved on');
 perform pg_temp.check((select grade from public.review_events where vocabulary_item_id = banana) = 'good', 'as remembered');
 perform pg_temp.check((select amount = 3 and notified_at is not null from public.yumi_energy_ledger where user_id = a and kind = 'review' and source_key = 'word:' || v_day || ':' || banana), 'told on the page that played it');
 perform pg_temp.check((public.hangyumi_guess(r1, 'z') #>> '{review,energy}')::int = 3, 'and still said when it is opened again');

 -- Not guessed: forgotten.
 s := pg_temp.start(r2);
 perform pg_temp.check(pg_temp.item(r2) = cherry, 'the next longest waiting');
 s := pg_temp.guess(r2, 'cxzq');
 perform pg_temp.check(s ->> 'status' = 'lost' and (s #>> '{paid,review}')::int = 3, 'lost, and paid as a review all the same');
 perform pg_temp.check((select review_lapses = 1 and next_review_at < now() + interval '15 minutes' from public.vocabulary_items where id = cherry), 'it comes back soon');
 perform pg_temp.check((select grade from public.review_events where vocabulary_item_id = cherry) = 'again', 'as forgotten');

 -- Then the new ones; not one that is not due, nor one of another language.
 s := pg_temp.start(r3);
 perform pg_temp.check(pg_temp.item(r3) = apple, 'then a new one');
 -- One in play is left to its own game, and with none left the built-in words come.
 s := pg_temp.start(r4, p_game => 'wordvault');
 perform pg_temp.check(not (s ->> 'own')::boolean, 'not the same one twice, and then a built-in word');
 perform pg_temp.check((select item_id is null and own is null from public.hangyumi_rounds where id = r4), 'which is nobody''s');
 perform pg_temp.check(not exists (select 1 from public.hangyumi_rounds where item_id in (later, french)), 'not due, or in French: not dealt');
 s := pg_temp.start(r5, 'fr');
 perform pg_temp.check(pg_temp.item(r5) = french, 'the French one, in French');

 -- Not begun, and answered in review since: another in its place, under the same round.
 perform public.save_review_result_atomic(apple, 'good');
 s := pg_temp.start(r3);
 perform pg_temp.check(not (s ->> 'own')::boolean and (s ->> 'id')::uuid = r3, 'answered elsewhere: it makes way');
end $$;

do $$
declare
 b uuid := pg_temp.reader();
 r uuid; w uuid; x uuid; old uuid;
 s jsonb;
 i integer;
begin
 perform set_config('request.jwt.claim.sub', b::text, true);

 -- Ten new words a day, with those met in review.
 for i in 1..12 loop
  w := pg_temp.keep(b, jsonb_build_object('en', 'fresh' || chr(96 + i), 'zh-TW', '測試'), 'en', 'zh-TW', p_kept => make_interval(mins => i));
  if i <= 9 then perform public.save_review_result_atomic(w, 'good'); end if;
 end loop;
 r := gen_random_uuid();
 s := pg_temp.start(r);
 perform pg_temp.check((s ->> 'own')::boolean and (select own ->> 'answer' from public.hangyumi_rounds where id = r) = 'freshj', 'the tenth new word, the newest kept');
 s := pg_temp.guess(r, 'freshj');
 perform pg_temp.check(s ->> 'status' = 'won', 'met');
 r := gen_random_uuid();
 s := pg_temp.start(r);
 perform pg_temp.check(not (s ->> 'own')::boolean, 'no eleventh');
 delete from public.hangyumi_rounds where id = r;
 old := pg_temp.keep(b, '{"en":"river","zh-TW":"河"}', 'en', 'zh-TW', '3 days');
 s := pg_temp.start(r);
 perform pg_temp.check(pg_temp.item(r) = old, 'but one met before still comes');

 -- Rather not one's own: it makes way for a built-in word.
 s := pg_temp.start(r, p_own => false);
 perform pg_temp.check(not (s ->> 'own')::boolean and (s ->> 'id')::uuid = r, 'turned off: a built-in word');
 delete from public.hangyumi_rounds where id = r;

 -- Begun, it goes on whatever is chosen.
 s := pg_temp.start(r);
 perform public.hangyumi_guess(r, 'r');
 s := pg_temp.start(gen_random_uuid(), p_own => false);
 perform pg_temp.check((s ->> 'id')::uuid = r and (s ->> 'own')::boolean, 'begun: it goes on');

 -- Deleted while it is played: the game goes on, and nothing is reviewed.
 delete from public.vocabulary_items where id = old;
 s := pg_temp.guess(r, 'ive');
 perform pg_temp.check(s ->> 'status' = 'won' and s ->> 'answer' = 'river' and s -> 'review' = 'null'::jsonb and (s #>> '{paid,review}')::int = 0, 'deleted: won all the same');

 -- What it is in the language being played, whichever side it was kept from;
 -- the level says what a letter pays.
 x := pg_temp.keep(b, '{"zh-TW":"窗戶","en":"window","es":"ventana"}', 'zh-TW', 'en', '1 day');
 r := gen_random_uuid();
 s := pg_temp.start(r, 'es', 'C2', 'starweaver');
 perform pg_temp.check(pg_temp.item(r) = x and s ->> 'hint' = '窗戶' and jsonb_array_length(s -> 'slots') = 7 and (s #>> '{rewards,letter}')::int = 12, 'its Spanish side, at C2');
 s := pg_temp.guess(r, 'venta');
 perform pg_temp.check(s ->> 'status' = 'won' and (s ->> 'earned')::int = 5 * 12 + 36 and s #>> '{starweaver,completedTotal}' = '1', 'a voyage like any other');

 -- Chinese is played with sixteen tiles, its own characters among them.
 x := pg_temp.keep(b, '{"zh-TW":"圖書館","en":"library"}', 'zh-TW', 'en', '1 day');
 r := gen_random_uuid();
 s := public.hangyumi_start(r, 'zh-TW', 'B1', 'en', 'hangyumi', true);
 perform pg_temp.check(pg_temp.item(r) = x and s ->> 'hint' = 'library' and jsonb_array_length(s -> 'keyboard') = 16 and s -> 'keyboard' ?& array['圖','書','館'], 'tiles');
end $$;

-- What can be guessed, and what cannot.
do $$
declare
 u uuid := pg_temp.reader();
 v public.vocabulary_items;
 one uuid;
 t record;
 got jsonb;
begin
 for t in select * from (values
  ('en', 'zh-TW', '{"en":"well-being","zh-TW":"幸福"}', true, 'a hyphen'),
  ('en', 'zh-TW', '{"en":"ice cream","zh-TW":"冰淇淋"}', true, 'two words'),
  ('en', 'zh-TW', '{"en":"controversial","zh-TW":"有爭議的"}', true, 'thirteen letters'),
  ('en', 'zh-TW', '{"en":"get along with it","zh-TW":"相處"}', false, 'longer than the row'),
  ('en', 'zh-TW', '{"en":"café","zh-TW":"咖啡館"}', false, 'a letter English has no key for'),
  ('fr', 'zh-TW', '{"fr":"café","zh-TW":"咖啡館"}', true, 'which French has'),
  ('en', 'zh-TW', '{"en":"a","zh-TW":"一個"}', false, 'one letter'),
  ('en', 'zh-TW', '{"en":"covid 19","zh-TW":"新冠"}', false, 'figures'),
  ('en', 'zh-TW', '{"en":"run / ran","zh-TW":"跑"}', false, 'two forms at once'),
  ('es', 'en', '{"es":"hotel","en":"a hotel"}', false, 'a clue that is the answer'),
  ('es', 'en', '{"es":"café","en":"cafe"}', false, 'or the answer without its accent'),
  ('es', 'en', '{"es":"arte","en":"art"}', true, 'but not one that only begins like it'),
  ('ja', 'zh-TW', '{"ja":"旅行","zh-TW":"旅行"}', false, 'the same characters'),
  ('ja', 'zh-TW', '{"ja":"ありがとう","zh-TW":"謝謝"}', true, 'kana'),
  ('ko', 'zh-TW', '{"ko":"여행","zh-TW":"旅行"}', true, 'hangul'),
  ('zh-TW', 'en', '{"zh-TW":"山","en":"mountain"}', true, 'one character'),
  ('zh-TW', 'en', '{"zh-TW":"KTV","en":"karaoke"}', false, 'letters among the tiles'),
  ('zh-TW', 'en', '{"zh-TW":"不到長城非好漢也","en":"see it through"}', true, 'eight characters'),
  ('zh-TW', 'en', '{"zh-TW":"天下沒有白吃的午餐","en":"no free lunch"}', false, 'nine')
 ) z(language, other, texts, ok, what) loop
  one := pg_temp.keep(u, t.texts::jsonb, t.language, t.other);
  select * into v from public.vocabulary_items where id = one;
  got := private.hangyumi_own_word(v, t.language, t.other);
  perform pg_temp.check((got is not null) = t.ok, t.what);
 end loop;

 -- The clue: in the display language, or else the language it was kept with.
 one := pg_temp.keep(u, '{"ja":"旅行","zh-TW":"旅行","en":"travel"}', 'ja', 'en');
 select * into v from public.vocabulary_items where id = one;
 got := private.hangyumi_own_word(v, 'ja', 'zh-TW');
 perform pg_temp.check(got ->> 'clue' = 'en' and not (got -> 'clues' ? 'zh-TW') and got #>> '{card,translations,zh-TW,text}' = '旅行', 'one side gives it away: the other is the clue');
 one := pg_temp.keep(u, '{"fr":"arbre","zh-TW":"樹"}', 'fr', 'zh-TW');
 select * into v from public.vocabulary_items where id = one;
 got := private.hangyumi_own_word(v, 'fr', 'ko');
 perform pg_temp.check(got ->> 'clue' = 'zh-TW' and got #>> '{clues,zh-TW}' = '樹', 'not known in the display language: the language it was kept with');
 -- A row from before texts, by its two sides.
 v.texts := '{}'; v.word := 'arbre'; v.translation := '樹';
 perform pg_temp.check(private.hangyumi_own_word(v, 'fr', 'zh-TW') ->> 'answer' = 'arbre', 'a row with only its two sides');
end $$;

-- Whose hands may ask.
do $$
begin
 perform pg_temp.check(has_function_privilege('authenticated', 'public.hangyumi_start(uuid,text,text,text,text,boolean)', 'execute'), 'a reader may');
 perform pg_temp.check(not has_function_privilege('anon', 'public.hangyumi_start(uuid,text,text,text,text,boolean)', 'execute'), 'nobody signed out');
 perform pg_temp.check(not has_function_privilege('anon', 'private.hangyumi_start(uuid,text,text,text,text,boolean)', 'execute'), 'by either door');
 perform pg_temp.check(not has_function_privilege('authenticated', 'private.hangyumi_own_word(public.vocabulary_items,text,text)', 'execute')
  and not has_function_privilege('authenticated', 'private.hangyumi_round_word(public.hangyumi_rounds)', 'execute'), 'and nobody the word behind a round');
 perform pg_temp.check(not has_table_privilege('authenticated', 'public.hangyumi_rounds', 'select'), 'nor the rounds');
end $$;

-- A game is never lost for its review.
create or replace function private.apply_review_result_atomic(p_vocabulary_item_id uuid, p_grade text) returns jsonb
 language plpgsql security definer set search_path = '' as $$ begin raise exception 'broken'; end $$;
do $$
declare
 c uuid := pg_temp.reader();
 r uuid := gen_random_uuid();
 s jsonb;
begin
 perform set_config('request.jwt.claim.sub', c::text, true);
 perform pg_temp.keep(c, '{"en":"moon","zh-TW":"月亮"}', 'en', 'zh-TW', '1 day');
 s := pg_temp.start(r);
 s := pg_temp.guess(r, 'mon');
 perform pg_temp.check(s ->> 'status' = 'won' and (s ->> 'earned')::int = 18 and s -> 'review' = 'null'::jsonb, 'won, though it could not be reviewed');
end $$;

rollback;
select 'games own words: all passed' as result;
