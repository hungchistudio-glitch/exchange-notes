import { NextResponse } from "next/server";

import { FUNNEL_EVENTS, isFunnelEvent, type FunnelEvent, type FunnelNumbers } from "@/lib/analytics/funnel";
import { isSource } from "@/lib/analytics/source";
import { isLiveSite, isSameOrigin, readSmallJson } from "@/lib/http/sameOrigin";
import { isLanguageCode } from "@/lib/languages";
import { isAppOwner } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/* =========================================================
   The app's own daily totals (lib/analytics/funnel.ts)

   POST  adds one to a step before sign-up, and to the place the visit came
         from, by name. Open to anyone, because the people it counts have no
         account. The request's address, browser and cookies are not read,
         let alone stored. Only the live site's count: a build being tried
         out answers the same and adds nothing.
   GET   the owner reads the last days' totals; anyone else is told no.
   ========================================================= */

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const body = await readSmallJson(request, 200);
  if (!body || !isFunnelEvent(body.event)) return new NextResponse(null, { status: 400 });

  if (!isLiveSite(request)) return new NextResponse(null, { status: 204, headers: NO_STORE });

  const service = createServiceClient();
  const [step, source] = await Promise.all([
    service.rpc("count_funnel_event", {
      p_event: body.event,
      p_language: isLanguageCode(body.language) ? body.language : "",
    }),
    isSource(body.source)
      ? service.rpc("count_visit_source", {
          p_source: body.source,
          p_arrived: body.arrived === true,
          p_signing_in: body.event === "google_pressed",
        })
      : null,
  ]);
  const error = step.error ?? source?.error;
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
  const service = createServiceClient();
  const [counts, accounts] = await Promise.all([
    // Added up in the database: ninety days are more rows than the API hands over.
    service.rpc("funnel_totals", { p_days: days }),
    service.rpc("funnel_accounts", { p_days: days }),
  ]);
  const counted = counts.data as Pick<FunnelNumbers, "languages" | "sources"> & { steps: Partial<Record<FunnelEvent, number>> } | null;
  const totals = (accounts.data as Array<Record<string, number>> | null)?.[0];
  if (counts.error || accounts.error || !counted || !totals) {
    return NextResponse.json({ error: "failed" }, { status: 500, headers: NO_STORE });
  }

  const numbers: FunnelNumbers = {
    days,
    steps: Object.fromEntries(FUNNEL_EVENTS.map((event) => [event, counted.steps[event] ?? 0])) as Record<FunnelEvent, number>,
    languages: counted.languages,
    sources: counted.sources,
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
