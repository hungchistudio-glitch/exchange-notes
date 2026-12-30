import { NextResponse, type NextRequest } from "next/server";

import { runBackup } from "@/lib/backup/nightly";
import { supabaseSource } from "@/lib/backup/source";
import { connectedStore } from "@/lib/backup/store";
import { noteRun } from "@/lib/owner/watch";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/* The first night copies every reader's picture; later ones only the new. */
export const maxDuration = 300;

/**
 * The nightly copy (lib/backup/nightly.ts; Chi, 2026-12-29: 每晚自動加密備份).
 *
 * Knocked on by the database's scheduler at 18:10, 18:40, 19:10 and 19:40 UTC
 * (private.dispatch_backup): the first makes the copy, the rest find it made
 * or go on with it. Until the owner has opened a store and made a key it
 * answers that, and reads nothing.
 *
 * Protected by CRON_SECRET, as the other jobs are.
 */
export async function GET(request: NextRequest) {
  const expected = process.env.CRON_SECRET;
  if (!expected || request.headers.get("authorization") !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = connectedStore();
  if (!store) return NextResponse.json({ ok: true, outcome: "no-store" });

  try {
    const done = await runBackup({ store, source: supabaseSource(), app: process.env.VERCEL_GIT_COMMIT_SHA });
    if (done.outcome === "unfinished") {
      console.warn("Backup: out of time, the next knock goes on.", done);
      return NextResponse.json({ ok: false, ...done }, { status: 503 });
    }
    if (done.outcome !== "copied") return NextResponse.json({ ok: true, ...done });

    const { rows, files, lost, bytes, fell } = done.about;
    const summary = { outcome: done.outcome, night: done.night, seconds: done.seconds, rows, files, lost, bytes, fell };
    if (fell) console.error("Backup: far fewer rows than the night before; older copies are kept.", summary);
    await noteRun(createServiceClient(), "backup", Date.now(), fell);
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    console.error("Backup failed:", error);
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "failed" }, { status: 500 });
  }
}
