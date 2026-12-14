import { NextResponse } from "next/server";

import { isLanguageCode } from "@/lib/languages";
import { wordsToBring } from "@/lib/shop/companionNewWords";
import type { GrowthStage } from "@/lib/shop/growth";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/*
 * 寵物帶新字來 (Chi, 2026-12-11): a handful of words a companion of this size
 * may bring, from the built-in dictionary (lib/shop/companionNewWords.ts).
 *
 *   ?learning=es&support=zh-TW&stage=0&count=12[&seed=2026-12-11:pal-fox]
 *
 * Signed-in only, like every route that reads the dictionary: it is the
 * app's own work, not a public word list. Nothing is written and no model
 * is asked, so there is no quota.
 */

const MAX_COUNT = 24;
const MAX_SEED = 80;

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const learning = params.get("learning"), support = params.get("support");
  const stage = Number(params.get("stage") ?? 0);
  const count = Math.min(MAX_COUNT, Math.max(1, Math.floor(Number(params.get("count") ?? 12)) || 12));
  const seed = params.get("seed") ?? undefined;
  if (!isLanguageCode(learning) || !isLanguageCode(support) || ![0, 1, 2, 3, 4].includes(stage) || (seed && seed.length > MAX_SEED)) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const words = wordsToBring({ learning, support, stage: stage as GrowthStage, count, seed });
  return NextResponse.json({ words }, { headers: { "Cache-Control": "private, no-store" } });
}
