-- The night's news run has five minutes now (Chi, 2026-12-09: 徹底檢查整個app).
--
-- The route allowed sixty seconds, and each batch's answer twenty: batches in
-- seven languages ran past it (ai_call_log: ten timeouts on 2026-12-08, a
-- night that ended on eight cards of twelve). Vercel's Hobby plan allows 300
-- seconds with Fluid Compute, and app/api/cron/daily-news/route.ts asks for
-- them (lib/dailyNews.ts, BATCH_DEADLINE_MS).
--
-- This knock waited 65 seconds for the answer; a longer run would be written
-- to net._http_response as a timeout, hiding the 200 or 503 that says how the
-- run went. It now waits a little past the route's five minutes. Nothing else
-- changes, so it is safe before and after the deploy.

create or replace function private.dispatch_daily_news()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  select decrypted_secret
    into v_secret
    from vault.decrypted_secrets
   where name = 'yumi_reminders_cron_secret';

  if v_secret is null or pg_catalog.btrim(v_secret) = '' then
    raise warning
      'yumi_reminders_cron_secret is not in the vault; no news catch-up was requested.';
    return;
  end if;

  /*
   * Fire-and-forget, as the reminders' knock is. A run takes up to its five
   * minutes; the reply lands in net._http_response, where a status other than
   * 200 is the thing to look for.
   */
  perform net.http_get(
    url := 'https://exchange-notes-app.vercel.app/api/cron/daily-news',
    headers := pg_catalog.jsonb_build_object(
      'Authorization', 'Bearer ' || v_secret
    ),
    timeout_milliseconds := 310000
  );
end;
$$;

revoke all on function private.dispatch_daily_news() from public;
revoke all on function private.dispatch_daily_news() from anon;
revoke all on function private.dispatch_daily_news() from authenticated;
