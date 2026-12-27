import { NextResponse } from "next/server";

import { tidyChineseDeep } from "@/lib/chinese/tidyChinese";
import { DETECTION_CONFIDENCE_FLOOR, detectLanguage } from "@/lib/languageDetection";
import { isLanguageCode } from "@/lib/languages";
import { normalizeQuery } from "@/lib/lexicon/normalize";
import type { LexiconPreview } from "@/lib/lexicon/types";
import { readLanguageRoles } from "@/lib/profile/languagePair";
import { createClient } from "@/lib/supabase/server";
import { lookupOffline } from "@/lib/vocabulary/offlineLookup";

export const runtime = "nodejs";

/*
 * A ceiling of its own, rather than the platform default.
 *
 * Every model call under this route is bounded per attempt now (see
 * lib/ai/modelRequest.ts), so this is the backstop for the sum of them
 * rather than the thing a reader waits out.
 */
export const maxDuration = 30;
const MAX_QUERY_LENGTH = 240;

/**
 * Instant half of a two-phase lookup.
 *
 * This never calls Gemini. It reads the bundled CC-CEDICT index and returns
 * only the parts that dictionary actually knows — the word, its translation
 * and its part of speech — so the card can render while the real lookup is
 * still in flight.
 *
 * The offline index fabricates example sentences ("Today I learned the word
 * X"), and those are deliberately stripped rather than sent: showing one
 * would flash invented content that the real result then overwrites. The
 * client renders the example area as a skeleton instead.
 *
 * Deliberately a separate route from /api/classify-text so the existing
 * lookup path is untouched. A failure here costs a skeleton, not a lookup.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in before looking up a word." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as { text?: string; full?: unknown; headLanguage?: unknown };
    const query = normalizeQuery(body.text ?? "");

    if (!query || query.length > MAX_QUERY_LENGTH) {
      return NextResponse.json({ error: "Invalid query." }, { status: 400 });
    }

    /*
     * The pair matters even here. This index only speaks English and Chinese,
     * so for a reader studying French the honest preview is the one that says
     * it has no translation — not a Chinese gloss they cannot read, which is
     * what an index consulted without knowing the pair would hand back.
     */
    const roles = await readLanguageRoles(supabase, user.id);

    /*
     * The answer without the AI, for a lookup that has kept the reader
     * waiting (useLexiconSearch asks for it after seven seconds; Chi,
     * 2026-12-27: 8 秒後先給離線答案，AI 回來再換上). Here the basic
     * translation service is worth its seconds: it is what the lookup
     * itself falls back on, only sooner. The made-up examples stay out,
     * because the real ones may still be coming.
     */
    if (body.full === true) {
      const detection = detectLanguage(query);
      const entry = await lookupOffline(query, {
        source: detection.language && detection.confidence >= DETECTION_CONFIDENCE_FLOOR ? detection.language : null,
        head: isLanguageCode(body.headLanguage) ? body.headLanguage : null,
        roles,
      });
      return NextResponse.json(tidyChineseDeep({ ...entry, termExample: "", translationExample: "", highlight: null }));
    }

    /*
     * The dictionaries on this server only — never the basic translation
     * service. Since 2026-09-28 lookupOffline asks MyMemory for anything the
     * dictionaries miss, and this preview runs beside every lookup: measured
     * on 2026-10-01 it turned the instant half into a four-to-five-second
     * one, spent the server's shared MyMemory allowance while Gemini was
     * answering perfectly well, and once showed raw markup
     * ("<g>粒線體 (Mitochondria)</g>"). A preview with nothing to say is a
     * skeleton; that is what it was for.
     */
    const offline = await lookupOffline(query, { roles }, async () => null);

    const preview: LexiconPreview = {
      term: offline.term,
      translation: offline.translation,
      partOfSpeech: offline.partOfSpeech,
      category: offline.category,
      // Without this the preview would render one side blank with nothing to
      // explain it, which is the same misleading gap in a quieter form.
      translationUnavailable: offline.translationUnavailable,
    };

    return NextResponse.json(preview);
  } catch {
    // The caller treats any failure as "no preview available".
    return NextResponse.json({ error: "No preview available." }, { status: 503 });
  }
}
