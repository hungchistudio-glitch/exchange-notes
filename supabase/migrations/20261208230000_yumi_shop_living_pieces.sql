-- Living pieces: thirty-nine shop pieces that move on Yumi (lib/shop/livingPieces.ts).
-- Chi asked for at least twenty-nine pieces with life (生命感的飾品), chose all
-- thirty-nine, and chose to raise their price for it (漲價): half as much again,
-- rounded to a multiple of three. Whoever owns one keeps it; nothing else changes.
--
-- Apply after the deploy that shows the new prices. private.buy_yumi_item
-- charges what this table says, never what the page showed, so until this is
-- applied a reader is charged the old, lower price for a moment, never more
-- than the page asked.
insert into public.yumi_shop_items (id, slot, price) values
  ('bubble-tea', 'mouth', 69),
  ('soup-dumpling', 'mouth', 45),
  ('espresso', 'mouth', 36),
  ('cafe-cup', 'mouth', 45),
  ('s33v4-orbital-matcha', 'mouth', 45),
  ('gelato', 'mouth', 45),
  ('pasta-twirl', 'mouth', 54),
  ('paella-pan', 'mouth', 60),
  ('s33v3-diner-shake', 'mouth', 45),
  ('sky-lantern', 'charm', 60),
  ('teapot-charm', 'charm', 54),
  ('jazz-mic', 'charm', 54),
  ('guitar-charm', 'charm', 54),
  ('perfume', 'charm', 54),
  ('s33v3-gondola', 'charm', 60),
  ('s33v4-orbital-windtower', 'charm', 60),
  ('s33v4-space-voyager-seed', 'charm', 60),
  ('s33v4-orbital-compass-case', 'charm', 60),
  ('s33v4-space-saturn', 'earrings', 54),
  ('s33-glass-drop', 'earrings', 54),
  ('s33-tea-leaf-drop', 'earrings', 54),
  ('s33v3-levitation-ear', 'earrings', 63),
  ('s33v4-orbital-coral', 'earrings', 54),
  ('s33v3-vinyl-disc', 'earrings', 54),
  ('s33v3-castanet', 'earrings', 54),
  ('solar-fan-earrings', 'earrings', 54),
  ('headphones', 'head', 78),
  ('s33v3-market-canopy', 'head', 69),
  ('s33v4-orbital-market-awning', 'head', 69),
  ('s33v4-space-neptune-sail', 'head', 69),
  ('s33v4-orbital-tulip', 'head', 69),
  ('s33v4-space-aurora', 'neck', 54),
  ('s33v4-space-comet', 'neck', 54),
  ('spiral-pupil', 'pupil', 33),
  ('s33v4-space-jovian-bands', 'iris', 36),
  ('s33v4-space-aurora-ocean', 'iris', 36),
  ('s33v4-orbital-tidepool', 'pin', 36),
  ('s33v3-sundial', 'pin', 42),
  ('s33v4-orbital-postal-globe', 'pin', 36)
on conflict (id) do update set price = excluded.price;
