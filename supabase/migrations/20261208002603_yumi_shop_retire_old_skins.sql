-- Living Specimens, the restrictive half (Chi, 2026-12-07): the 72 skins the
-- sixteen living ones replace come off sale, now that the client that no
-- longer shows them is live (PR #347). Whoever owns one keeps it and can
-- still wear it: private.wear_yumi_outfit never reads `available`; only
-- buying and a Wordvault medium chest do.
update public.yumi_shop_items
set available = false
where slot = 'material' and not limited and id not like 'lv-%' and available;
