import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { parseCrash } from "@/lib/crash/report";
import { isLiveSite, isSameOrigin, readSmallJson } from "@/lib/http/sameOrigin";
import { isAppOwner, type ClientCrash } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/* =========================================================
   Crashes on readers' screens (lib/crash/report.ts)

   POST   any page of the site sends one, signed in or not. No account is
          looked up and none is stored, and only the live site's are kept.
   GET    the owner reads the open ones, latest first.
   PATCH  the owner marks one done. It opens again by itself if it turns up
          in a newer build.
   ========================================================= */

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

async function ownerIsAsking() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return isAppOwner(user?.id);
}

const forbidden = () => NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 403 });
  const body = await readSmallJson(request, 8_000);
  const crash = body && parseCrash(body);
  if (!crash) return new NextResponse(null, { status: 400 });
  if (!isLiveSite(request)) return new NextResponse(null, { status: 204, headers: NO_STORE });

  /* The same crash in the next build has other line numbers, so it is told
     by its message and the shape of its stack, not by where exactly. */
  const shape = crash.stack.replace(/[\w.-]+\.js/g, "").replace(/\d+/g, "");
  const fingerprint = createHash("sha256").update(`${crash.message}\n${shape}`).digest("hex").slice(0, 32);

  const { error } = await createServiceClient().rpc("record_client_crash", {
    p_fingerprint: fingerprint,
    p_kind: crash.kind,
    p_message: crash.message,
    p_stack: crash.stack,
    p_page: crash.page,
    p_version: crash.version,
    p_browser: crash.browser,
  });
  if (error) console.warn("A crash was not recorded.", { code: error.code });
  return new NextResponse(null, { status: 204, headers: NO_STORE });
}

export async function GET() {
  if (!(await ownerIsAsking())) return forbidden();
  const { data, error } = await createServiceClient()
    .from("client_crashes")
    .select("fingerprint, first_seen, last_seen, count, kind, message, stack, page, version, browser")
    .is("resolved_at", null)
    .order("last_seen", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: "failed" }, { status: 500, headers: NO_STORE });

  const crashes: ClientCrash[] = (data ?? []).map((row) => ({
    id: row.fingerprint,
    firstSeen: row.first_seen,
    lastSeen: row.last_seen,
    count: row.count,
    message: row.message,
    stack: row.stack,
    page: row.page,
    version: row.version,
    browser: row.browser,
  }));
  return NextResponse.json({ crashes }, { headers: NO_STORE });
}

export async function PATCH(request: Request) {
  if (!(await ownerIsAsking())) return forbidden();
  const body = await readSmallJson(request, 200);
  const id = typeof body?.id === "string" && /^[0-9a-f]{32}$/.test(body.id) ? body.id : null;
  if (!id) return NextResponse.json({ error: "invalid" }, { status: 400, headers: NO_STORE });

  const { error } = await createServiceClient()
    .from("client_crashes")
    .update({ resolved_at: new Date().toISOString() })
    .eq("fingerprint", id);
  if (error) return NextResponse.json({ error: "failed" }, { status: 500, headers: NO_STORE });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
