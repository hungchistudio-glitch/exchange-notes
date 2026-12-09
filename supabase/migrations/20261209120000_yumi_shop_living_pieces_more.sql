-- More living pieces: fifty-five shop pieces whose new motion is plain to see
-- (lib/shop/livingPieces.ts). Chi asked for more pieces with life
-- (把商店裡更多商品改成有生命的, 2026-12-09) and chose to raise the price only of
-- those that move plainly (只漲動得明顯的): half as much again, rounded to a
-- multiple of three. Every other piece keeps its price. Whoever owns one keeps it.
--
-- Apply after the deploy that shows the new prices. private.buy_yumi_item
-- charges what this table says, never what the page showed, so until this is
-- applied a reader is charged the old, lower price for a moment, never more
-- than the page asked.
insert into public.yumi_shop_items (id, slot, price) values
  ('s33v4-orbital-mango-lassi', 'mouth', 45),
  ('s33v4-space-luma-nectar', 'mouth', 45),
  ('s33v4-space-titan-cocoa', 'mouth', 45),
  ('s33v3-snow-ice', 'mouth', 45),
  ('flamenco-fan', 'mouth', 54),
  ('pancakes', 'mouth', 54),
  ('s33v4-orbital-teapot', 'charm', 60),
  ('s33v4-space-aether', 'charm', 60),
  ('s33-shuttle-pod', 'charm', 60),
  ('s33v3-probe-pod', 'charm', 69),
  ('skateboard', 'charm', 54),
  ('moka-charm', 'charm', 45),
  ('s33v4-orbital-origami', 'earrings', 54),
  ('s33v4-orbital-kiln', 'earrings', 54),
  ('s33v4-orbital-marimba', 'earrings', 54),
  ('s33v4-space-mars-dust', 'earrings', 54),
  ('s33v4-space-uranus', 'earrings', 54),
  ('s33v4-space-io', 'earrings', 54),
  ('s33v4-space-luma', 'earrings', 54),
  ('s33v3-black-tuning', 'earrings', 63),
  ('steamer-hat', 'head', 69),
  ('s33-flight-cap', 'head', 69),
  ('s33-fan-crown', 'head', 69),
  ('s33v3-folded-headset', 'head', 78),
  ('s33v4-orbital-observatory', 'head', 69),
  ('s33v4-space-venus', 'head', 69),
  ('s33v4-space-elysian', 'head', 69),
  ('s33v4-space-saturn-ribbon', 'neck', 54),
  ('s33v3-carbon-collar', 'neck', 63),
  ('s33-fan-pendant', 'necklace', 60),
  ('s33v3-checksum', 'necklace', 72),
  ('s33v4-orbital-astrolabe', 'necklace', 60),
  ('s33v4-orbital-abacus', 'necklace', 60),
  ('s33v4-orbital-desertwell', 'necklace', 60),
  ('s33v4-space-europa', 'necklace', 60),
  ('s33v4-space-jupiter', 'necklace', 60),
  ('s33v4-space-nyx', 'necklace', 60),
  ('s33-compass-arrow', 'pupil', 33),
  ('s33-six-blade', 'pupil', 33),
  ('sparkle-pupil', 'pupil', 33),
  ('s33v4-space-eclipse', 'pupil', 33),
  ('s33v3-telemetry-iris', 'iris', 51),
  ('venetian-mask', 'eyewear', 60),
  ('s33v3-smoked-gimbal', 'eyewear', 72),
  ('s33v4-orbital-loupe', 'eyewear', 54),
  ('s33v4-space-prism-world', 'eyewear', 54),
  ('sun-brooch', 'pin', 36),
  ('lavender-brooch', 'pin', 36),
  ('s33v3-singularity-seal', 'pin', 51),
  ('s33v4-orbital-tram', 'pin', 36),
  ('s33v4-space-enceladus', 'pin', 36),
  ('s33v4-space-umbra', 'pin', 36),
  ('s33v4-space-binary', 'brow', 45),
  ('s33v4-space-magnetar', 'brow', 45),
  ('s33v4-orbital-wavecrest', 'brow', 45)
on conflict (id) do update set price = excluded.price;
