-- The dragon is warm now (Chi, 2026-12-16: 龍想換暖色系): what its egg lets
-- through the shell is red, not the green it was (lib/shop/companionCollection.ts,
-- EGG_CLUES). A redder red than its own coral, so it is not taken for the
-- phoenix's orange through a white shell.
--
-- Only that one colour changes; the other six lines are as
-- 20261212090000_yumi_shop_seventh_egg.sql has them.
--
-- Apply it just AFTER the deploy with the red dragon: the page before it would
-- show a red egg and a green dragon out of it. The other way round, for the
-- minutes between, is no worse. Nothing else reads the colour.
create or replace function private.yumi_egg_clue(p_item_id text) returns table(tone text, voice text)
 language sql immutable security definer set search_path = '' as $$
 select c.tone, c.voice from (values
  ('hatch-dragon', '#cf2f3c', 'puff'),
  ('hatch-phoenix', '#f2662c', 'cheep'),
  ('hatch-star-whale', '#2d4fa8', 'song'),
  ('hatch-cloud-lamb', '#9fd2f7', 'bleat'),
  ('hatch-forest-fawn', '#c98a52', 'leaves'),
  ('hatch-axolotl', '#f58fb0', 'bubbles'),
  ('hatch-parrot', '#8f7be8', 'chatter')
 ) as c(id, tone, voice) where c.id = p_item_id;
$$;
revoke all on function private.yumi_egg_clue(text) from public, anon, authenticated;
