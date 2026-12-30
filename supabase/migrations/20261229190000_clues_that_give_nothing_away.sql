-- Clues that no longer hand their answer over (Chi, 2026-12-29).
--
-- A Japanese idiom's Chinese clue was often the same idiom in Taiwan's
-- characters (一網打尽: 「一網打盡」), and each character in a clue is a tile
-- handed over. The clue in the other of the two scripts now shares one tile
-- with its answer at most. Besides those, two Spanish words and two pairs of
-- Italian ones had one clue between them, and chausse-trappe's Italian clue
-- said "trappola".
--
-- The bank's own files (supabase/hangyumi/) say the same, word for word
-- (tests/hangyumiBank.test.ts). scripts/hangyumi-seed.mjs never rewrites a
-- clue that has been reviewed, which is why this does. A database with no
-- words in it yet is left alone. Safe at any time.

update public.hangyumi_words w
set clues = w.clues || c.clues::jsonb, updated_at = now()
from (values
  ('ja', '電車', '{"zh-TW": "城市裡每天載著許多人、在軌道上行駛的交通工具"}'),
  ('ja', '曖昧模糊', '{"zh-TW": "不清不楚，什麼都看不明白"}'),
  ('ja', '一期一会', '{"zh-TW": "珍惜每次相遇，錯過就不再有了"}'),
  ('ja', '以心伝心', '{"zh-TW": "不必開口，彼此就明白對方在想什麼"}'),
  ('ja', '温故知新', '{"zh-TW": "回頭研究過去，從中得到不曾有過的見解"}'),
  ('ja', '自業自得', '{"zh-TW": "做了壞事，後果由本人承擔"}'),
  ('ja', '半信半疑', '{"zh-TW": "覺得好像是真的，又覺得不太對，拿不準"}'),
  ('ja', '大器晩成', '{"zh-TW": "真正有才能的人，往往要過很久才出頭"}'),
  ('ja', '言語道断', '{"zh-TW": "過分到讓人說不出話來"}'),
  ('ja', '油断大敵', '{"zh-TW": "一放鬆警戒就最容易出事"}'),
  ('ja', '四苦八苦', '{"zh-TW": "做得非常吃力，怎麼樣都不順利"}'),
  ('ja', '天真爛漫', '{"zh-TW": "單純直率、毫不做作"}'),
  ('ja', '千差万別', '{"zh-TW": "各式各樣，沒有哪兩個是相像的"}'),
  ('ja', '取捨選択', '{"zh-TW": "留下需要的，放掉不需要的"}'),
  ('ja', '意気投合', '{"zh-TW": "才剛認識就很談得來"}'),
  ('ja', '晴耕雨読', '{"zh-TW": "天氣好就下田，天氣不好就在家看書的悠閒生活"}'),
  ('ja', '傍若無人', '{"zh-TW": "不管身邊有誰，想怎樣就怎樣"}'),
  ('ja', '竜頭蛇尾', '{"zh-TW": "起初聲勢浩大，最後草草收場"}'),
  ('ja', '厚顔無恥', '{"zh-TW": "做了丟臉的事也毫不在乎"}'),
  ('ja', '悪戦苦闘', '{"zh-TW": "面對難關，拼命撐下去"}'),
  ('ja', '順風満帆', '{"zh-TW": "事情進行得毫無阻礙"}'),
  ('ja', '風林火山', '{"zh-TW": "該快就快、該靜就靜、該攻就攻、該守就守的用兵之道"}'),
  ('ja', '切磋琢磨', '{"zh-TW": "夥伴互相砥礪、共同進步"}'),
  ('ja', '一喜一憂', '{"zh-TW": "心情隨著每個變化時好時壞"}'),
  ('ja', '一網打尽', '{"zh-TW": "把壞人全數抓到，誰也沒跑掉"}'),
  ('ja', '羊頭狗肉', '{"zh-TW": "看起來很體面，內容卻很差"}'),
  ('ja', '大同小異', '{"zh-TW": "差不多，只有些微的出入"}'),
  ('ja', '品行方正', '{"zh-TW": "為人規矩，讓人挑不出毛病"}'),
  ('zh-TW', '地圖', '{"ja": "道や町などのようすを、上から見て紙にかき表したもの"}'),
  ('zh-TW', '不約而同', '{"ja": "相談もしていないのに、みんながそろって似たことをすること"}'),
  ('zh-TW', '物極必反', '{"ja": "ものごとは行きつくところまで行くと、逆の向きに変わること"}'),
  ('zh-TW', '一舉兩得', '{"ja": "ひとつの行動で、ふたつの良いことが手に入ること"}'),
  ('es', 'fugaz', '{"en": "gone almost as soon as it appears", "es": "que pasa y desaparece enseguida", "fr": "qui passe et disparaît aussitôt", "it": "che passa e svanisce subito", "ja": "現れたと思うと、すぐに消えてしまうようす", "ko": "나타났다가 금세 사라지는"}'),
  ('es', 'efímero', '{"en": "not made to last; over in a day or so", "es": "que vive o dura apenas un día", "fr": "qui ne vit ou ne dure qu''un jour", "it": "che vive o dura appena un giorno", "ja": "長くは続かず、はかないようす", "ko": "오래가지 못하고 덧없는"}'),
  ('it', 'tracotanza', '{"en": "the arrogance of someone who overrates their own strength", "zh-TW": "自以為了不起、目中無人", "es": "arrogancia de quien se cree más fuerte de lo que es", "fr": "arrogance de qui se croit plus fort qu''il n''est", "it": "arroganza di chi si crede più forte di quanto è", "ja": "自分の力を買いかぶって、いばること", "ko": "제 힘을 과신하며 부리는 거만"}'),
  ('it', 'protervia', '{"en": "insolent pride that refuses to give way", "zh-TW": "傲慢無禮、死不認錯", "es": "insolencia soberbia y obstinada", "fr": "orgueil insolent et obstiné", "it": "superbia ostinata e insolente", "ja": "いばって無礼な態度を、がんこに変えないこと", "ko": "고집스럽고 무례한 오만"}'),
  ('it', 'meschino', '{"en": "petty, thinking only of small gains", "es": "ruin, que solo mira su pequeño provecho", "fr": "petit et bas, attaché à de menus intérêts", "it": "basso d''animo, attento solo al proprio piccolo tornaconto", "ja": "小さな得ばかり考えて、いやしいようす", "ko": "작은 이익만 따지는 치사한"}'),
  ('it', 'gretto', '{"en": "tight-fisted and narrow-minded", "fr": "avare et étroit d''esprit", "ja": "けちで、考え方もせまいようす"}'),
  ('fr', 'chausse-trappe', '{"en": "a hidden danger set to catch someone", "it": "insidia nascosta per far cadere qualcuno"}')
) as c(language, answer, clues)
where w.language = c.language
  and w.canonical = private.yumi_word_key(c.answer)
  and w.clues is distinct from w.clues || c.clues::jsonb;
