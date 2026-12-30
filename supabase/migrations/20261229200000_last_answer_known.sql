-- What each word was last answered with, for the words answered before their
-- rows kept it (Chi, 2026-12-29: 弱點雷達：算進剛答「困難」和「忘記」的字).
--
-- From *_late_reviews.sql on, every answer leaves it on its word
-- (private.apply_review_result_atomic). The older ones are in review_events,
-- a row an answer: the newest is the word's last. A word whose answers were
-- never written down keeps nothing here, and the radar goes by the rest.
--
-- Nothing fires on it (the library's one trigger is for a word being kept),
-- and `updated_at` stays, since the reader changed nothing. Run again, it
-- changes no row. After *_late_reviews.sql, or an answer given in between
-- would be missing.

update public.vocabulary_items as item
set last_review_grade = newest.grade
from (
  select distinct on (event.vocabulary_item_id) event.vocabulary_item_id, event.grade
  from public.review_events as event
  order by event.vocabulary_item_id, event.created_at desc, event.id
) as newest
where item.id = newest.vocabulary_item_id
  and item.last_review_grade is distinct from newest.grade;
