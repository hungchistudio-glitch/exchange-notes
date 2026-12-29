-- The games deal the reader's own words first, and a word played is a word
-- reviewed (Chi, 2026-12-28: 遊戲先出自己存的字，不夠再用內建字 · 猜對算記得，
-- 猜錯算忘記，玩遊戲就等於複習).
--
-- The games are where readers spend their time, and most of the words they had
-- kept were never reviewed.
--
--   - Asked for the reader's own (p_own), a game deals today's cards before
--     anything else: what lib/review/today.ts counts, in its order, as far as
--     they can be guessed. Then the built-in words, as before.
--   - A saved word is what it is in the language being played (texts), and its
--     clue its other side: in the display language where it is known in it.
--     The round keeps the word as it was dealt (own), so that changing or
--     deleting it does not break a round in play.
--   - Guessed, it is reviewed as remembered ('good'); not guessed, as forgotten
--     ('again'); through the one way in, apply_review_result_atomic, so it pays
--     the same three once a day and feeds the little ones.
--   - It pays by the letter at the level the reader has chosen, as any word
--     there, inside the same 333.
--
-- Additive for the page before it, which asks through the five arguments (or
-- four) and is dealt built-in words only: it goes in BEFORE the merge. Written
-- from production's own functions (md5 of their sources): hangyumi_round_state
-- 78fd12f526e94717ab4edac7c1f91147, hangyumi_start (five arguments)
-- 6015d6f476da5ccdfa847584159fb2d1, hangyumi_guess
-- b3fc6e34dbabf4c357ccd6d796040ec0. After *_review_pays.sql, whose credit it
-- uses. Checked by supabase/tests/games_own_words.sql, which rolls back.

-- ------------------------------------------------------------- the round

alter table public.hangyumi_rounds alter column word_id drop not null;
-- The saved word it is, for as long as the reader keeps it.
alter table public.hangyumi_rounds add column if not exists item_id uuid references public.vocabulary_items(id) on delete set null;
-- The word as it was dealt: language, level, answer, part of speech, clues, the
-- language its clue falls back on, and its card.
alter table public.hangyumi_rounds add column if not exists own jsonb;
-- What it did for the reader's review, once it is over.
alter table public.hangyumi_rounds add column if not exists review jsonb;
alter table public.hangyumi_rounds drop constraint if exists hangyumi_rounds_one_word;
alter table public.hangyumi_rounds add constraint hangyumi_rounds_one_word check ((word_id is null) = (own is not null));
create index if not exists hangyumi_rounds_item on public.hangyumi_rounds(item_id) where item_id is not null;

-- ---------------------------------------------------------- a saved word

-- Letters and figures only, in lower case and without accents: "Café!" is "cafe".
create or replace function private.hangyumi_plain(p_text text) returns text
 language sql immutable set search_path = '' as $$
 select btrim(regexp_replace(regexp_replace(lower(normalize(p_text, NFD)), '[\u0300-\u036f]', '', 'g'), '[^[:alnum:]]+', ' ', 'g'));
$$;
revoke all on function private.hangyumi_plain(text) from public, anon, authenticated;

-- Whether a clue has the answer in it: hotel for hotel, or 旅行 for 旅行. As a
-- word of its own where words are spaced, anywhere in Chinese and Japanese.
create or replace function private.hangyumi_gives_away(p_clue text, p_answer text) returns boolean
 language sql immutable set search_path = '' as $$
 select position(' ' || private.hangyumi_plain(p_answer) || ' ' in ' ' || private.hangyumi_plain(p_clue) || ' ') > 0
  or (p_answer !~ '[A-Za-z]' and position(btrim(p_answer) in p_clue) > 0);
$$;
revoke all on function private.hangyumi_gives_away(text, text) from public, anon, authenticated;

-- A saved word as a round deals it, or null where it cannot be guessed: no
-- longer than the built-in words (fourteen places, or eight characters), every
-- letter one the keyboard has (KEYBOARDS in lib/hangyumi/rules.ts), and a clue
-- that does not give it away.
create or replace function private.hangyumi_own_word(p_item public.vocabulary_items, p_language text, p_hint_language text) returns jsonb
 language plpgsql stable security definer set search_path = '' as $$
declare
 v_texts jsonb := p_item.texts || jsonb_strip_nulls(jsonb_build_object(
  p_item.word_language, coalesce(nullif(btrim(p_item.texts ->> p_item.word_language), ''), nullif(btrim(p_item.word), '')),
  p_item.translation_language, coalesce(nullif(btrim(p_item.texts ->> p_item.translation_language), ''), nullif(btrim(p_item.translation), ''))));
 v_answer text := regexp_replace(normalize(btrim(coalesce(v_texts ->> p_language, '')), NFC), '\s+', ' ', 'g');
 v_letters text[];
 v_keys text;
 v_clues jsonb;
 v_sides jsonb;
 v_other text := case when p_item.word_language <> p_language then p_item.word_language else p_item.translation_language end;
begin
 select array_agg(distinct lower(ch)) into v_letters
 from regexp_split_to_table(v_answer, '') ch where private.hangyumi_is_letter(ch);
 if v_letters is null then return null; end if;

 if p_language in ('zh-TW','ja','ko') then
  if char_length(v_answer) > 8 or v_answer ~ '[A-Za-z0-9]' then return null; end if;
 else
  v_keys := 'abcdefghijklmnopqrstuvwxyz' || case p_language
   when 'es' then 'áéíóúüñ' when 'fr' then 'àâæçéèêëîïôœùûüÿ' when 'it' then 'àèéìíòóù' else '' end;
  if char_length(v_answer) > 14 or cardinality(v_letters) < 2 or v_answer !~ '^[[:alpha:] ''’.,!?¿¡-]+$'
     or exists (select 1 from unnest(v_letters) l where position(l in v_keys) = 0) then
   return null;
  end if;
 end if;

 select coalesce(jsonb_object_agg(s.key, btrim(s.value)) filter (
   where char_length(btrim(s.value)) <= 120 and not private.hangyumi_gives_away(s.value, v_answer)), '{}'::jsonb),
  coalesce(jsonb_object_agg(s.key, jsonb_build_object('text', btrim(s.value), 'reading', '{}'::jsonb)), '{}'::jsonb)
 into v_clues, v_sides
 from jsonb_each_text(v_texts) s where s.key <> p_language and btrim(s.value) <> '';
 if not (v_clues ? p_hint_language or v_clues ? v_other) then return null; end if;

 return jsonb_strip_nulls(jsonb_build_object(
  'language', p_language,
  'answer', v_answer,
  'partOfSpeech', case p_item.part_of_speech
   when 'noun' then 'noun' when 'verb' then 'verb' when 'verb phrase' then 'verb'
   when 'adjective' then 'adj' when 'adj' then 'adj' when 'adverb' then 'adv' when 'adv' then 'adv'
   when 'phrase' then 'phrase' when 'idiom' then 'idiom' end,
  'clue', case when v_clues ? v_other then v_other else p_hint_language end,
  'clues', v_clues,
  'card', jsonb_build_object('reading', '{}'::jsonb, 'translations', v_sides)));
end;
$$;
revoke all on function private.hangyumi_own_word(public.vocabulary_items, text, text) from public, anon, authenticated;

-- The word a round is about, whichever kind it is.
create or replace function private.hangyumi_round_word(p_round public.hangyumi_rounds) returns public.hangyumi_words
 language plpgsql stable security definer set search_path = '' as $$
declare
 w public.hangyumi_words;
begin
 if p_round.own is null then
  select * into w from public.hangyumi_words where id = p_round.word_id;
 else
  w.language := p_round.own ->> 'language';
  w.level := p_round.own ->> 'level';
  w.answer := p_round.own ->> 'answer';
  w.canonical := private.yumi_word_key(w.answer);
  w.part_of_speech := p_round.own ->> 'partOfSpeech';
  w.clues := p_round.own -> 'clues';
  w.card := p_round.own -> 'card';
 end if;
 return w;
end;
$$;
revoke all on function private.hangyumi_round_word(public.hangyumi_rounds) from public, anon, authenticated;

-- ------------------------------------------------------------- the games

-- As it was (20261111185814_hangyumi_nightscale.sql), reading either kind of
-- word, and saying whose it is and what review it was.
create or replace function private.hangyumi_round_state(p_round public.hangyumi_rounds) returns jsonb
 language plpgsql stable security definer set search_path = '' as $$
declare
 w public.hangyumi_words;
 v_day date := public.ai_quota_local_day(p_round.user_id);
 v_today integer := private.hangyumi_today_earned(p_round.user_id, v_day);
 v_chars text[];
 v_slots jsonb := '[]'::jsonb;
 v_letters text[] := '{}';
 c text;
begin
 w := private.hangyumi_round_word(p_round);
 v_chars := regexp_split_to_array(w.answer, '');
 foreach c in array v_chars loop
  if private.hangyumi_is_letter(c) then
   v_letters := v_letters || lower(c);
   v_slots := v_slots || jsonb_build_array(jsonb_build_object(
    'letter', true,
    'char', case when p_round.status <> 'playing' or lower(c) = any(p_round.guessed) then c end));
  else
   v_slots := v_slots || jsonb_build_array(jsonb_build_object('letter', false, 'char', c));
  end if;
 end loop;
 return jsonb_build_object(
  'id', p_round.id,
  'status', p_round.status,
  'language', w.language,
  'level', w.level,
  'partOfSpeech', w.part_of_speech,
  -- A saved word's clue is its other side: in the display language where it is
  -- known in it, or else in the language it was saved with.
  'hint', coalesce(nullif(w.clues ->> p_round.hint_language, ''), w.clues ->> coalesce(p_round.own ->> 'clue', 'en')),
  'hintLanguage', case when p_round.own is null or w.clues ? p_round.hint_language
    then p_round.hint_language else p_round.own ->> 'clue' end,
  'slots', v_slots,
  'guessed', to_jsonb(p_round.guessed),
  'wrong', (select coalesce(jsonb_agg(g), '[]'::jsonb) from unnest(p_round.guessed) g where g <> all(v_letters)),
  'misses', p_round.misses,
  'maxMisses', 3,
  'keyboard', to_jsonb(p_round.keyboard),
  'earned', p_round.earned,
  'rewards', jsonb_build_object('letter', private.hangyumi_letter_reward(w.level), 'word', private.hangyumi_word_reward(w.level)),
  'today', jsonb_build_object('day', v_day, 'earned', v_today, 'cap', 333, 'remaining', greatest(0, 333 - v_today)),
  'answer', case when p_round.status <> 'playing' then w.answer end,
  -- The word's card, like the answer only once the round is over: how it
  -- reads, and the word in each of the other four languages with theirs.
  'card', case when p_round.status <> 'playing' then w.card end,
  -- A word of the reader's own, and once it is over, the review it was.
  'own', p_round.own is not null,
  'review', case when p_round.status <> 'playing' then p_round.review end,
  -- Wordvault: which game, the chest this word holds, the reader's streak,
  -- and once it is over, what the chest gave.
  'game', p_round.game,
  'chest', p_round.chest,
  'streak', case when p_round.game = 'wordvault'
    then coalesce((select s.streak from public.wordvault_streaks s where s.user_id = p_round.user_id), 0) end,
  'chestReward', case when p_round.status <> 'playing' then p_round.chest_reward end,
  -- Starweaver: the reader's voyages and relics, and once the word is over,
  -- the relic it brought back, if it was the seventh. Never a chest.
  'starweaver', case when p_round.game = 'starweaver'
    then private.starweaver_state(p_round.user_id) || jsonb_build_object(
      'award', case when p_round.status <> 'playing' then p_round.starweaver_reward -> 'award' end) end,
  -- Hangyumi: the reader's words won and Nightscale pieces held, and once
  -- the word is over, the piece it unlocked, if it was the third.
  'nightscale', case when p_round.game = 'hangyumi'
    then private.nightscale_state(p_round.user_id) || jsonb_build_object(
      'award', case when p_round.status <> 'playing' then p_round.nightscale_reward -> 'award' end) end);
end;
$$;

-- As it was (20261116175213_japanese_korean.sql), with one thing more to say:
-- whether the reader's own words come first.
create or replace function private.hangyumi_start(p_round_id uuid, p_language text, p_level text, p_hint_language text, p_game text, p_own boolean)
 returns jsonb
 language plpgsql security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 r public.hangyumi_rounds;
 w public.hangyumi_words;
 v_keyboard text[];
 v_answer_chars text[];
 v_distractors text[];
 v_fallback text;
 v_streak integer;
 v_chest text;

 -- The reader's own words: the one to deal, as the round keeps it, and how
 -- many new ones they have met today.
 v_item public.vocabulary_items;
 v_own jsonb;
 v_new boolean;
 v_met integer;
 v_day date;
begin
 if v_user is null then
  raise exception using errcode = '42501', message = 'Authentication is required to play.';
 end if;
 if p_language not in ('en','zh-TW','es','fr','it','ja','ko') or p_hint_language not in ('en','zh-TW','es','fr','it','ja','ko') then
  raise exception using errcode = '22023', message = 'Unknown language.';
 end if;
 if p_level not in ('B1','B2','C1','C2') then
  raise exception using errcode = '22023', message = 'Unknown level.';
 end if;
 if p_game not in ('hangyumi','wordvault','starweaver') then
  raise exception using errcode = '22023', message = 'Unknown game.';
 end if;

 -- One of the reader's own words, dealt here but not begun, and since then
 -- answered somewhere else or no longer kept (or they would rather not be
 -- dealt their own): it makes way for another.
 delete from public.hangyumi_rounds hr
 where hr.user_id = v_user and hr.game = p_game and hr.status = 'playing' and cardinality(hr.guessed) = 0
   and hr.own ->> 'language' = p_language and hr.own ->> 'level' = p_level
   and (not p_own or hr.item_id is null or exists (
    select 1 from public.vocabulary_items i where i.id = hr.item_id and i.last_reviewed_at > hr.created_at));

 select * into r from public.hangyumi_rounds hr where hr.id = p_round_id;
 if found then
  if r.user_id <> v_user then
   raise exception using errcode = '42501', message = 'That round is not yours.';
  end if;
  -- Picked up again after the display language changed: the clue follows.
  if r.hint_language <> p_hint_language then
   update public.hangyumi_rounds set hint_language = p_hint_language where id = r.id returning * into r;
  end if;
  return private.hangyumi_round_state(r);
 end if;

 -- A word of this game, language and level still in play goes on: dealt
 -- on another device, whose round id this one has never seen, or before
 -- this one's storage was cleared. A new word would have left it half-
 -- guessed, and in Wordvault ended the streak (Chi, 2026-10-26: "接續同一
 -- 個字"). The page then keeps this round's id.
 select hr.* into r
 from public.hangyumi_rounds hr left join public.hangyumi_words hw on hw.id = hr.word_id
 where hr.user_id = v_user and hr.game = p_game and hr.status = 'playing'
   and coalesce(hw.language, hr.own ->> 'language') = p_language
   and coalesce(hw.level, hr.own ->> 'level') = p_level
 order by hr.created_at desc
 limit 1;
 if found then
  if r.hint_language <> p_hint_language then
   update public.hangyumi_rounds set hint_language = p_hint_language where id = r.id returning * into r;
  end if;
  return private.hangyumi_round_state(r);
 end if;

 -- The reader's own words first (Chi, 2026-12-28): today's cards, as the
 -- review page asks them (lib/review/today.ts). Words met before, the longest
 -- waiting first; then new ones, the newest kept first, at most ten a day with
 -- those met in review. One already in play in another game, or at another
 -- level, is left to it for a day.
 if p_own then
  v_day := public.ai_quota_local_day(v_user);
  select count(*) into v_met
  from public.yumi_energy_ledger l
  where l.user_id = v_user and l.kind = 'review' and l.created_at > now() - interval '2 days'
    and l.source_key like 'word:' || v_day || ':%'
    -- Never answered before it: only its own answer stands behind it.
    and (select count(*) from public.review_events e
     where e.vocabulary_item_id = split_part(l.source_key, ':', 3)::uuid and e.created_at <= l.created_at) <= 1;
  for v_item in
   select i.* from public.vocabulary_items i
   where i.user_id = v_user and i.next_review_at <= now()
     and not exists (
      select 1 from public.hangyumi_rounds o
      where o.item_id = i.id and o.status = 'playing' and o.created_at > now() - interval '1 day')
   order by (i.last_reviewed_at is null and i.review_count = 0),
    case when i.last_reviewed_at is null and i.review_count = 0 then null else i.next_review_at end,
    i.created_at desc, i.id
  loop
   v_new := v_item.last_reviewed_at is null and v_item.review_count = 0;
   exit when v_new and v_met >= 10;
   v_own := private.hangyumi_own_word(v_item, p_language, p_hint_language);
   exit when v_own is not null;
  end loop;
 end if;

 if v_own is not null then
  v_own := v_own || jsonb_build_object('level', p_level);
  r.own := v_own;
  w := private.hangyumi_round_word(r);
 else
  -- The word played longest ago, or never: a new word before a repeat.
  select hw.* into w
  from public.hangyumi_words hw
  left join lateral (
   select max(pr.created_at) as last_played from public.hangyumi_rounds pr
   where pr.user_id = v_user and pr.word_id = hw.id
  ) played on true
  where hw.language = p_language and hw.level = p_level and hw.status = 'approved'
  order by played.last_played nulls first, random()
  limit 1;

  if not found then
   return jsonb_build_object('status', 'missing', 'language', p_language, 'level', p_level);
  end if;
 end if;

 -- Chinese, Japanese and Korean are guessed from sixteen tiles: the
 -- answer's characters (kana, kanji, or Korean syllable blocks; Chi,
 -- 2026-11-16) and decoys from the language's other approved words, so a
 -- wrong key is a real word's character too, not noise.
 if w.language in ('zh-TW','ja','ko') then
  v_fallback := case w.language
   when 'ja' then 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもらりるれろ'
   when 'ko' then '가나다라마바사아자차카타파하고노도로모보소오조호구누두루무부수우주'
   else '山海光日月星雲風心學文天地時人路城夜雨花'
  end;
  select array_agg(distinct ch) into v_answer_chars
  from regexp_split_to_table(w.answer, '') ch where private.hangyumi_is_letter(ch);
  select array_agg(ch) into v_distractors from (
   select ch from (
    select distinct ch from public.hangyumi_words o, regexp_split_to_table(o.answer, '') ch
    where o.language = w.language and o.status = 'approved' and o.id is distinct from w.id
      and private.hangyumi_is_letter(ch) and ch <> all(v_answer_chars)
   ) pool order by random() limit greatest(0, 16 - cardinality(v_answer_chars))
  ) picked;
  v_distractors := coalesce(v_distractors, '{}');
  if cardinality(v_answer_chars) + cardinality(v_distractors) < 16 then
   select v_distractors || coalesce(array_agg(ch), '{}') into v_distractors from (
    select ch from regexp_split_to_table(v_fallback, '') ch
    where ch <> all(v_answer_chars) and ch <> all(v_distractors)
    order by random() limit 16 - cardinality(v_answer_chars) - cardinality(v_distractors)
   ) more;
  end if;
  select array_agg(ch order by random()) into v_keyboard from unnest(v_answer_chars || v_distractors) ch;
 end if;

 -- Wordvault: a word left half-guessed for another language or level ends
 -- the streak (Chi: "中途換語言／難度放棄都歸零"); then the chest this word
 -- holds follows from the streak: the fourth word in a row a medium one,
 -- the seventh a premium one.
 if p_game = 'wordvault' then
  insert into public.wordvault_streaks(user_id) values (v_user) on conflict do nothing;
  select streak into v_streak from public.wordvault_streaks where user_id = v_user for update;
  if (exists (
   select 1 from public.hangyumi_rounds o
   where o.user_id = v_user and o.game = 'wordvault' and o.status = 'playing'
     and cardinality(o.guessed) > 0 and o.abandoned_at is null and o.id <> p_round_id
  )) then
   update public.hangyumi_rounds hr set chest = 'normal', abandoned_at = now()
   where hr.user_id = v_user and hr.game = 'wordvault' and hr.status = 'playing'
     and cardinality(hr.guessed) > 0 and hr.abandoned_at is null and hr.id <> p_round_id;
   v_streak := 0;
   update public.wordvault_streaks set streak = 0, updated_at = now() where user_id = v_user;
  end if;
  v_chest := case v_streak when 3 then 'medium' when 6 then 'premium' else 'normal' end;
 end if;

 insert into public.hangyumi_rounds(id, user_id, word_id, hint_language, keyboard, game, chest, item_id, own)
 values (p_round_id, v_user, w.id, p_hint_language, v_keyboard, p_game, v_chest,
  case when v_own is not null then v_item.id end, v_own)
 on conflict (id) do nothing;

 select * into r from public.hangyumi_rounds hr where hr.id = p_round_id;
 if r.user_id <> v_user then
  raise exception using errcode = '42501', message = 'That round is not yours.';
 end if;
 return private.hangyumi_round_state(r);
end;
$$;
revoke all on function private.hangyumi_start(uuid, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function private.hangyumi_start(uuid, text, text, text, text, boolean) to authenticated;

-- The page before this one asks without saying, and is dealt built-in words.
create or replace function private.hangyumi_start(p_round_id uuid, p_language text, p_level text, p_hint_language text, p_game text)
 returns jsonb
 language sql security definer set search_path = '' as $$
 select private.hangyumi_start(p_round_id, p_language, p_level, p_hint_language, p_game, false);
$$;

create or replace function public.hangyumi_start(p_round_id uuid, p_language text, p_level text, p_hint_language text, p_game text, p_own boolean)
 returns jsonb
 language sql set search_path = '' as $$
 select private.hangyumi_start(p_round_id, p_language, p_level, p_hint_language, p_game, p_own);
$$;
revoke all on function public.hangyumi_start(uuid, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.hangyumi_start(uuid, text, text, text, text, boolean) to authenticated, service_role;

-- As it was (20261210120000_yumi_shop_companions.sql), with a word of the
-- reader's own reviewed as it ends.
create or replace function private.hangyumi_guess(p_round_id uuid, p_char text) returns jsonb
 language plpgsql security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 r public.hangyumi_rounds;
 w public.hangyumi_words;
 v_char text := lower(normalize(btrim(coalesce(p_char, '')), NFC));
 v_letters text[];
 v_day date;
 v_hit boolean;
 v_letter_paid integer := 0;
 v_word_paid integer := 0;
 v_already boolean := false;
 v_capped boolean := false;

 -- Pays one event, at most what is left of today's 333, and only once a day
 -- for this word in this language. Returns what was paid.
 v_amount integer;
 v_left integer;
 v_inserted integer;

 -- Wordvault: the streak, and the chest a finished word opens.
 v_streak integer;
 v_tier text;
 v_bonus integer := 0;
 v_item text;
 v_reward jsonb;

 -- Starweaver: the voyages completed, and the relic every seventh brings.
 v_total integer;
 v_relic text;
 v_sw_reward jsonb;

 -- Hangyumi: the words won, and the Nightscale piece every third unlocks.
 v_won integer;
 v_piece text;
 v_ns_reward jsonb;

 -- A word of the reader's own: the review it was.
 v_graded jsonb;
 v_review jsonb;
begin
 if v_user is null then
  raise exception using errcode = '42501', message = 'Authentication is required to play.';
 end if;

 -- Every guess by this reader, in every round and on every device, waits
 -- here for the one before it, so two cannot both read the same "left today".
 insert into public.yumi_wardrobe(user_id) values (v_user) on conflict do nothing;
 perform 1 from public.yumi_wardrobe where user_id = v_user for update;

 select * into r from public.hangyumi_rounds hr where hr.id = p_round_id and hr.user_id = v_user for update;
 if not found then
  raise exception using errcode = 'P0002', message = 'No such round.';
 end if;
 if r.status <> 'playing' or char_length(v_char) <> 1 or not private.hangyumi_is_letter(v_char)
    or v_char = any(r.guessed) or (r.keyboard is not null and v_char <> all(r.keyboard)) then
  return private.hangyumi_round_state(r) || jsonb_build_object('paid', jsonb_build_object('letter', 0, 'word', 0, 'already', false, 'capped', false), 'repeat', true);
 end if;

 w := private.hangyumi_round_word(r);
 select array_agg(distinct lower(ch)) into v_letters
 from regexp_split_to_table(w.answer, '') ch where private.hangyumi_is_letter(ch);

 v_hit := v_char = any(v_letters);
 r.guessed := r.guessed || v_char;
 v_day := public.ai_quota_local_day(v_user);

 if v_hit then
  v_left := greatest(0, 333 - private.hangyumi_today_earned(v_user, v_day));
  v_amount := least(private.hangyumi_letter_reward(w.level), v_left);
  if v_amount > 0 then
   insert into public.hangyumi_awards(user_id, reward_day, language, canonical, event, amount, round_id)
   values (v_user, v_day, w.language, w.canonical, 'letter:' || v_char, v_amount, r.id)
   on conflict do nothing;
   get diagnostics v_inserted = row_count;
   if v_inserted = 1 then
    v_letter_paid := v_amount;
   else
    v_already := true;
   end if;
  end if;
  v_capped := v_capped or v_amount < private.hangyumi_letter_reward(w.level);

  if v_letters <@ r.guessed then
   r.status := 'won';
   v_left := greatest(0, 333 - private.hangyumi_today_earned(v_user, v_day));
   v_amount := least(private.hangyumi_word_reward(w.level), v_left);
   if v_amount > 0 then
    insert into public.hangyumi_awards(user_id, reward_day, language, canonical, event, amount, round_id)
    values (v_user, v_day, w.language, w.canonical, 'complete', v_amount, r.id)
    on conflict do nothing;
    get diagnostics v_inserted = row_count;
    if v_inserted = 1 then
     v_word_paid := v_amount;
    else
     v_already := true;
    end if;
   end if;
   v_capped := v_capped or v_amount < private.hangyumi_word_reward(w.level);
  end if;
 else
  r.misses := r.misses + 1;
  if r.misses >= 3 then r.status := 'lost'; end if;
 end if;

 if v_letter_paid + v_word_paid > 0 then
  -- Played on the page that earned it, so the ledger's own reward toast
  -- never plays it a second time.
  insert into public.yumi_energy_ledger(user_id, kind, amount, source_key, notified_at)
  values (v_user, 'game', v_letter_paid + v_word_paid,
          r.id::text || ':' || cardinality(r.guessed)::text, now());
 end if;

 -- A word of the reader's own, finished, is that word reviewed (Chi,
 -- 2026-12-28: 猜對算記得，猜錯算忘記): the same schedule, the same three once a
 -- day, the same feeding of the little ones. Said on the page that played it,
 -- so the ledger's own toast stays out; and a game is never lost for it. The
 -- wardrobe row is already locked, above, and the word after it, as a review
 -- locks them.
 if r.item_id is not null and r.status <> 'playing' then
  begin
   v_graded := private.apply_review_result_atomic(r.item_id, case r.status when 'won' then 'good' else 'again' end);
   update public.yumi_energy_ledger set notified_at = now()
   where user_id = v_user and kind = 'review' and notified_at is null and source_key = 'word:' || v_day || ':' || r.item_id;
   v_review := jsonb_build_object('itemId', r.item_id, 'energy', v_graded -> 'energy', 'schedule', v_graded - 'energy');
  exception when others then
   raise warning 'No review for a word played: %', sqlerrm;
  end;
 end if;

 -- A Wordvault word, finished. Won at the right streak, its chest pays the
 -- word's whole worth again (medium, x2) or twice again (premium, x3):
 -- every letter and the word bonus, whether or not the round itself was
 -- paid (a word already paid today, or past the 333), straight to the
 -- ledger and so outside today's 333, and gives a piece the reader does not
 -- own yet: from the shop for a medium chest, from the 33 limited pieces
 -- for a premium one. A loss ends the streak; the seventh word starts it
 -- again. The wardrobe row is already locked, above.
 if r.game = 'wordvault' and r.status <> 'playing' then
  insert into public.wordvault_streaks(user_id) values (v_user) on conflict do nothing;
  select streak into v_streak from public.wordvault_streaks where user_id = v_user for update;
  if r.status = 'won' then
   v_tier := case
    when r.chest = 'medium' and v_streak = 3 then 'medium'
    when r.chest = 'premium' and v_streak = 6 then 'premium'
    else 'normal' end;
   if v_tier <> 'normal' then
    v_bonus := (cardinality(v_letters) * private.hangyumi_letter_reward(w.level) + private.hangyumi_word_reward(w.level))
     * (case v_tier when 'medium' then 1 else 2 end);
    if v_bonus > 0 then
     insert into public.yumi_energy_ledger(user_id, kind, amount, source_key, notified_at)
     values (v_user, 'game', v_bonus, 'chest:' || r.id::text, now())
     on conflict do nothing;
    end if;
    select i.id into v_item
    from public.yumi_shop_items i, public.yumi_wardrobe wr
    where wr.user_id = v_user
      -- The Mythic Vault's 33 only: never another game's limited pieces.
      and (case when v_tier = 'premium' then i.reward_pool = 'mythic_vault'
                -- Only what a chest may hold (in_chest): never a living skin, a
                -- companion, an egg or a word locket; those are only bought.
                else not i.limited and i.available and i.in_chest end)
      and not (i.id = any(wr.owned_item_ids))
    order by random() limit 1;
    if v_item is not null then
     update public.yumi_wardrobe
     set owned_item_ids = array_append(owned_item_ids, v_item), updated_at = now()
     where user_id = v_user;
    end if;
   end if;
   v_reward := jsonb_build_object('tier', v_tier, 'cookies', v_bonus, 'item', v_item, 'limited', v_tier = 'premium' and v_item is not null);
   v_streak := v_streak + 1;
   if v_streak >= 7 then v_streak := 0; end if;
  else
   v_reward := jsonb_build_object('tier', coalesce(r.chest, 'normal'), 'cookies', 0, 'item', null, 'limited', false);
   v_streak := 0;
  end if;
  update public.wordvault_streaks set streak = v_streak, updated_at = now() where user_id = v_user;
 end if;

 -- A Starweaver word, finished (Chi, 2026-11-10). Each won round is one
 -- voyage, counted once (its round id is the completion's key, so a guess
 -- sent again finds the round over and counts nothing); every seventh
 -- brings back one of the 17 Starwoven Relics the reader does not own yet,
 -- each equally likely, into the wardrobe in this same transaction. A loss
 -- takes nothing away. No cookies beyond the round's own, inside the 333.
 -- Locks: the wardrobe row (above, first, as every guess), the round, then
 -- the progress row; the same order everywhere, so two devices finishing
 -- their seventh at once wait for each other and cannot share a relic.
 if r.game = 'starweaver' and r.status = 'won' then
  insert into public.starweaver_progress(user_id) values (v_user) on conflict do nothing;
  select completed_total into v_total from public.starweaver_progress where user_id = v_user for update;
  insert into public.starweaver_completions(round_id, user_id, completed_index)
  values (r.id, v_user, v_total + 1)
  on conflict do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 1 then
   v_total := v_total + 1;
   update public.starweaver_progress set completed_total = v_total, updated_at = now() where user_id = v_user;
   if v_total % 7 = 0 then
    select i.id into v_relic
    from public.yumi_shop_items i, public.yumi_wardrobe wr
    where wr.user_id = v_user
      and i.reward_pool = 'starweaver'
      and not (i.id = any(wr.owned_item_ids))
    order by random() limit 1;
    if v_relic is not null then
     insert into public.starweaver_awards(user_id, cycle_index, item_id, round_id)
     values (v_user, v_total / 7, v_relic, r.id)
     on conflict do nothing;
     get diagnostics v_inserted = row_count;
     if v_inserted = 1 then
      update public.yumi_wardrobe
      set owned_item_ids = array_append(owned_item_ids, v_relic), updated_at = now()
      where user_id = v_user;
     else
      v_relic := null;
     end if;
    end if;
   end if;
  end if;
  v_sw_reward := jsonb_build_object(
   'completedIndex', v_total,
   'award', case when v_relic is null then null
     else jsonb_build_object('id', v_total / 7, 'itemId', v_relic) end);
 end if;

 -- A Hangyumi word, finished (Chi, 2026-11-11). Each won round counts
 -- once (its round id is the completion's key); every third unlocks one of
 -- the 24 Nightscale pieces the reader does not own yet, each equally
 -- likely, into the wardrobe in this same transaction. A loss takes nothing
 -- away; no cookies beyond the round's own. Locks in the same order as
 -- Starweaver's: the wardrobe row (above), the round, then the progress row.
 if r.game = 'hangyumi' and r.status = 'won' then
  insert into public.nightscale_progress(user_id) values (v_user) on conflict do nothing;
  select completed_total into v_won from public.nightscale_progress where user_id = v_user for update;
  insert into public.nightscale_completions(round_id, user_id, completed_index)
  values (r.id, v_user, v_won + 1)
  on conflict do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 1 then
   v_won := v_won + 1;
   update public.nightscale_progress set completed_total = v_won, updated_at = now() where user_id = v_user;
   if v_won % 3 = 0 then
    select i.id into v_piece
    from public.yumi_shop_items i, public.yumi_wardrobe wr
    where wr.user_id = v_user
      and i.reward_pool = 'nightscale'
      and not (i.id = any(wr.owned_item_ids))
    order by random() limit 1;
    if v_piece is not null then
     insert into public.nightscale_awards(user_id, cycle_index, item_id, round_id)
     values (v_user, v_won / 3, v_piece, r.id)
     on conflict do nothing;
     get diagnostics v_inserted = row_count;
     if v_inserted = 1 then
      update public.yumi_wardrobe
      set owned_item_ids = array_append(owned_item_ids, v_piece), updated_at = now()
      where user_id = v_user;
     else
      v_piece := null;
     end if;
    end if;
   end if;
  end if;
  v_ns_reward := jsonb_build_object(
   'completedIndex', v_won,
   'award', case when v_piece is null then null
     else jsonb_build_object('id', v_won / 3, 'itemId', v_piece) end);
 end if;

 update public.hangyumi_rounds
 set guessed = r.guessed, misses = r.misses, status = r.status,
     earned = earned + v_letter_paid + v_word_paid,
     finished_at = case when r.status <> 'playing' then now() end,
     review = coalesce(v_review, review),
     chest_reward = coalesce(v_reward, chest_reward),
     starweaver_reward = coalesce(v_sw_reward, starweaver_reward),
     nightscale_reward = coalesce(v_ns_reward, nightscale_reward)
 where id = r.id
 returning * into r;

 return private.hangyumi_round_state(r) || jsonb_build_object(
  'hit', v_hit,
  'paid', jsonb_build_object('letter', v_letter_paid, 'word', v_word_paid, 'already', v_already, 'capped', v_capped,
   'review', coalesce((v_review ->> 'energy')::integer, 0)),
  'balance', (select greatest(0, coalesce(sum(amount),0)) from public.yumi_energy_ledger where user_id = v_user));
end;
$$;
