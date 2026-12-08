-- Living Specimens: the shop's skins from 2026-12-07 (lib/shop/livingSkinCollection.ts).
-- Chi replaced every skin on sale with four living textures in four
-- colourways each (透視標本玻璃, 點陣掃描, 虹膜纖維, 電顯白瓷絨毛), priced far
-- above anything before them ("這些新的特殊skin想要特別貴"): 150 to 273.
--
-- The additive half of two. Here: the sixteen go on sale, and a Wordvault
-- medium chest never hands one out (a chest draws any unowned piece on sale;
-- these are only bought). The 72 skins they replace stay on sale until the
-- client that no longer shows them is live; the restrictive half then takes
-- them off sale (available = false). Whoever owns one keeps it either way.
--
-- private.hangyumi_guess below is 20261111185814_hangyumi_nightscale.sql's,
-- whose source matched production (md5 21f6a913dd908668165b9eb7ece1a5c3)
-- when this was written, with one line added to the medium chest's draw.

-- 1. The sixteen, on sale.
insert into public.yumi_shop_items (id, slot, price) values
  ('lv-xray-mint', 'material', 243),
  ('lv-xray-amber', 'material', 210),
  ('lv-xray-rose', 'material', 210),
  ('lv-xray-ice', 'material', 210),
  ('lv-scan-abyss', 'material', 183),
  ('lv-scan-ember', 'material', 150),
  ('lv-scan-sonar', 'material', 150),
  ('lv-scan-gilt', 'material', 150),
  ('lv-iris-coral', 'material', 213),
  ('lv-iris-hazel', 'material', 180),
  ('lv-iris-glacier', 'material', 180),
  ('lv-iris-amethyst', 'material', 180),
  ('lv-sem-bone', 'material', 273),
  ('lv-sem-obsidian', 'material', 240),
  ('lv-sem-gold', 'material', 240),
  ('lv-sem-frost', 'material', 240)
on conflict (id) do update set slot = excluded.slot, price = excluded.price, available = true, limited = false, reward_pool = null;

-- 2. A medium chest never gives a living skin.
create or replace function private.hangyumi_guess(p_round_id uuid, p_char text) returns jsonb
 language plpgsql volatile security definer set search_path = '' as $$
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

 select * into w from public.hangyumi_words where id = r.word_id;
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
                -- Never a living skin: those are only bought (2026-12-07).
                else not i.limited and i.available and i.id not like 'lv-%' end)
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
     chest_reward = coalesce(v_reward, chest_reward),
     starweaver_reward = coalesce(v_sw_reward, starweaver_reward),
     nightscale_reward = coalesce(v_ns_reward, nightscale_reward)
 where id = r.id
 returning * into r;

 return private.hangyumi_round_state(r) || jsonb_build_object(
  'hit', v_hit,
  'paid', jsonb_build_object('letter', v_letter_paid, 'word', v_word_paid, 'already', v_already, 'capped', v_capped),
  'balance', (select greatest(0, coalesce(sum(amount),0)) from public.yumi_energy_ledger where user_id = v_user));
end;
$$;
