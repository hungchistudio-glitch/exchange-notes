-- What was done for a little one is counted for the day it was done
-- (2027-01-01: 沒網路時照顧，隔天默契從 9 掉回 7).
--
-- Looking after them works with no signal: the device shows the bond a step
-- further and tells the account when it can. But a day was believed only to
-- within one of the account's own, so three days on a mountain came home as
-- one step, and the bond the reader had seen went down. It only ever grows.
--
-- So a care is believed for the two weeks before today, each day once as
-- before (a day is counted only if it is later than the last one counted, and
-- the device tells them in order). Anything further off is still today. The
-- bond pays no energy and feeds nobody, so there is nothing to gain by saying
-- otherwise. Postcards keep their own rule (private.yumi_care_day): one a day.
--
-- The function is the one of *_yumi_pet_care.sql but for the one line that
-- says the day, and the page before this is answered as it was: it goes in
-- before the merge or after it.

create or replace function private.yumi_deed_day(p_user_id uuid, p_day date) returns date
 language sql stable security definer set search_path = '' as $$
 select case when p_day between d.day - 14 and d.day + 1 then p_day else d.day end
 from (select public.ai_quota_local_day(p_user_id) as day) d;
$$;
revoke all on function private.yumi_deed_day(uuid, date) from public, anon, authenticated;

create or replace function private.care_for_yumi_pet(p_item text, p_kind text, p_detail text, p_day date) returns jsonb
 language plpgsql volatile security definer set search_path = '' as $$
declare
 v_user uuid := auth.uid();
 v_row private.yumi_pet_care;
 v_day date;
 v_closer boolean := false;
begin
 if p_kind is null or p_kind not in ('help', 'stroke', 'spot', 'card') or (p_item = 'egg-yumi' and p_kind <> 'stroke') then
  raise exception using errcode = '22023', message = 'That is not a way to look after it.';
 end if;
 if p_kind in ('help', 'spot') and coalesce(p_detail, '') !~ '^[a-z-]{1,24}$' then
  raise exception using errcode = '22023', message = 'What was done has to be said.';
 end if;
 v_row := private.hold_yumi_pet(v_user, p_item);
 v_day := private.yumi_deed_day(v_user, p_day);

 if p_kind = 'help' and (v_row.helped_on is null or v_row.helped_on < v_day) then
  v_closer := true;
  update private.yumi_pet_care c set helped_on = v_day, helped_with = p_detail where c.user_id = v_user and c.item_id = p_item;
 elsif p_kind = 'stroke' and (v_row.stroked_on is null or v_row.stroked_on < v_day) then
  v_closer := true;
  update private.yumi_pet_care c set stroked_on = v_day where c.user_id = v_user and c.item_id = p_item;
 elsif p_kind = 'spot' and cardinality(v_row.spots) < 3 and not p_detail = any(v_row.spots) then
  v_closer := true;
  update private.yumi_pet_care c set spots = array_append(c.spots, p_detail) where c.user_id = v_user and c.item_id = p_item;
 elsif p_kind = 'card' then
  update private.yumi_postcards p set read_at = clock_timestamp()
  where p.user_id = v_user and p.card_id = p_detail and p.item_id = p_item and p.read_at is null;
  v_closer := found;
 end if;

 if v_closer then
  update private.yumi_pet_care c set bond = c.bond + 1, updated_at = clock_timestamp() where c.user_id = v_user and c.item_id = p_item;
 end if;
 return jsonb_build_object('closer', v_closer, 'care', private.yumi_care_state(v_user));
end;
$$;
