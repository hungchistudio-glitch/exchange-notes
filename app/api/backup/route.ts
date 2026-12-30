import { NextResponse } from "next/server";

import { nightsIn, PUBLIC_KEY, runBackup } from "@/lib/backup/nightly";
import { isRecipient } from "@/lib/backup/seal";
import { supabaseSource } from "@/lib/backup/source";
import { connectedStore } from "@/lib/backup/store";
import { noteRun } from "@/lib/owner/watch";
import type { BackupState } from "@/lib/backup/state";
import { isAppOwner } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/* =========================================================
   The owner's side of the backups (components/reports/BackupPanel.tsx)

   GET            how it stands: a store, a key, the nights there are
   GET ?night=    that night's copy, still sealed, for the key to be tried on
                  in the owner's own browser
   POST {seal}    the closing half of a new restore key
   POST {now}     a copy now

   Owner only (NEWS_OWNER_USER_ID, fails closed). The opening half of the key
   never comes here: it is made in the browser, and a body that carries one
   is refused unread.
   ========================================================= */

export const maxDuration = 300;

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const answer = (body: object, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

async function refusal() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return answer({ error: "unauthorized" }, 401);
  return isAppOwner(user.id) ? null : answer({ error: "forbidden" }, 403);
}

/** The store's own words, for the owner: a public store or a lost connection says so there. */
function storeFailed(error: unknown) {
  console.error("Backup store:", error);
  return answer({ error: "store", says: error instanceof Error ? error.message.slice(0, 300) : "" }, 502);
}

export async function GET(request: Request) {
  const refused = await refusal();
  if (refused) return refused;

  const store = connectedStore();
  if (!store) return answer({ store: false, sealed: false, nights: [] } satisfies BackupState);

  try {
    const night = new URL(request.url).searchParams.get("night");
    if (night) {
      if (!/^[\dTZ-]{20}$/.test(night)) return answer({ error: "invalid" }, 400);
      const copy = await store.get(`nights/${night}/copy.age`);
      if (!copy) return answer({ error: "not-found" }, 404);
      return new Response(Buffer.from(copy), { headers: { ...NO_STORE, "Content-Type": "application/octet-stream" } });
    }

    const [key, nights] = await Promise.all([store.get(PUBLIC_KEY), nightsIn(store)]);
    return answer({
      store: true,
      sealed: key !== null,
      nights: nights.flatMap(({ night: name, about }) => {
        if (!about) return [];
        const { takenAt, rows, files, lost, bytes, fell } = about;
        return [{ night: name, takenAt, rows, files, lost, bytes, fell }];
      }),
    } satisfies BackupState);
  } catch (error) {
    return storeFailed(error);
  }
}

export async function POST(request: Request) {
  const refused = await refusal();
  if (refused) return refused;

  const store = connectedStore();
  if (!store) return answer({ error: "no-store" }, 409);

  const text = await request.text();
  if (/AGE-SECRET-KEY/i.test(text)) return answer({ error: "keep-it-yourself" }, 400);
  let body: { seal?: unknown; now?: unknown };
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    return answer({ error: "invalid" }, 400);
  }

  try {
    if (isRecipient(body.seal)) {
      await store.put(PUBLIC_KEY, body.seal);
      return answer({ ok: true });
    }
    if (body.now === true) {
      const done = await runBackup({ store, source: supabaseSource(), app: process.env.VERCEL_GIT_COMMIT_SHA, again: true });
      if (done.outcome === "copied") await noteRun(createServiceClient(), "backup", Date.now(), done.about.fell);
      return answer({ ok: done.outcome === "copied", outcome: done.outcome }, done.outcome === "copied" ? 200 : 503);
    }
  } catch (error) {
    return storeFailed(error);
  }
  return answer({ error: "invalid" }, 400);
}
