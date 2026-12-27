-- The landing's egg is counted too (Chi, 2026-12-27: 先加上孵蛋、餵食、進化的
-- 匿名計數): three more steps for public.funnel_daily, and nothing else about
-- it changes. Still a number per day and language, never a visitor.
--
-- Additive: until this runs, the new steps are refused and simply not counted.

alter table public.funnel_daily drop constraint if exists funnel_daily_event_check;
alter table public.funnel_daily add constraint funnel_daily_event_check check (event in (
  'landing_view', 'trial_kept', 'egg_opened', 'pet_fed', 'pet_evolved', 'start_pressed', 'login_view', 'google_pressed'
));
