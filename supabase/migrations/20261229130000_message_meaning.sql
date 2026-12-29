-- What a friend's message says, in the reader's language (Chi, 2026-12-29:
-- 聊天的 AI 分析改成按了才做，第一次按會說明內容送去哪).
--
-- Yumi used to read every message as it came, and a card appeared only under
-- the few she found something to explain in. Now she reads one when its reader
-- asks "what did this mean?", and that question has to have an answer: the
-- whole message in the reader's language, and under it the phrases worth
-- keeping, if there are any.
--
-- Additive: one column, null on every row there is, under the policies and
-- grants the table has. It goes in BEFORE the merge; the page live now
-- neither reads it nor writes it.

alter table public.message_language_analysis
  add column if not exists meaning text
    check (meaning is null or char_length(meaning) between 1 and 4000);
