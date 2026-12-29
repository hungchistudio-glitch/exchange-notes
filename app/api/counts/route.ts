import { NextResponse } from "next/server";

import { FUNNEL_EVENTS, isFunnelEvent, type FunnelEvent, type FunnelNumbers } from "@/lib/analytics/funnel";
import { isLiveSite, isSameOrigin, readSmallJson } from "@/lib/http/sameOrigin";
import { isLanguageCode } from "@/lib/languages";
import { isAppOwner } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/* =========================================================
   The app's own daily totals (lib/analytics/funnel.ts)

   POST  adds one to a step before sign-up. Open to anyone, because the
         people it counts have no account. The request's address, browser
         and cookies are not read, let alone stored. Only the live site's
         count: a build being tried out answers the same and adds nothing.
   GET   the owner reads the last days' totals; anyone else is told no.
   ========================================================= */

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const body = await readSmallJson(request, 200);
  if (!body || !isFunnelEvent(body.event)) return new NextResponse(null, { status: 400 });

  if (!isLiveSite(request)) return new NextResponse(null, { status: 204, headers: NO_STORE });

  const { error } = await createServiceClient().rpc("count_funnel_event", {
    p_event: body.event,
    p_language: isLanguageCode(body.language) ? body.language : "",
  });
  if (error) console.warn("A step was not counted.", { code: error.code });
  return new NextResponse(null, { status: 204, headers: NO_STORE });
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!isAppOwner(user?.id)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  const asked = Number(new URL(request.url).searchParams.get("days"));
  const days = asked === 7 || asked === 90 ? asked : 30;
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const service = createServiceClient();
  const [counts, accounts] = await Promise.all([
    service.from("funnel_daily").select("event, language, count").gte("day", since).limit(5000),
    service.rpc("funnel_accounts", { p_days: days }),
  ]);
  const totals = (accounts.data as Array<Record<string, number>> | null)?.[0];
  if (counts.error || accounts.error || !totals) {
    return NextResponse.json({ error: "failed" }, { status: 500, headers: NO_STORE });
  }

  const steps = Object.fromEntries(FUNNEL_EVENTS.map((event) => [event, 0])) as Record<FunnelEvent, number>;
  const byLanguage = new Map<string, number>();
  for (const row of counts.data ?? []) {
    if (!isFunnelEvent(row.event)) continue;
    steps[row.event] += row.count;
    if (row.event === "landing_view" && row.language) {
      byLanguage.set(row.language, (byLanguage.get(row.language) ?? 0) + row.count);
    }
  }

  const numbers: FunnelNumbers = {
    days,
    steps,
    languages: [...byLanguage].map(([language, count]) => ({ language, count })).sort((a, b) => b.count - a.count),
    accounts: {
      created: Number(totals.created),
      onboarded: Number(totals.onboarded),
      keptWord: Number(totals.kept_word),
      cameBack: Number(totals.came_back),
      stayedWeek: Number(totals.stayed_week),
      oldEnoughForWeek: Number(totals.old_enough_for_week),
    },
  };
  return NextResponse.json(numbers, { headers: NO_STORE });
}
