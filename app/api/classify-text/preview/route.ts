import { NextResponse } from "next/server";

import { tidyChineseDeep } from "@/lib/chinese/tidyChinese";
import { isLanguageCode } from "@/lib/languages";
import { ownLanguages } from "@/lib/lexicon/languageRouting";
import { normalizeQuery } from "@/lib/lexicon/normalize";
import type { LexiconPreview } from "@/lib/lexicon/types";
import { readLanguageRoles } from "@/lib/profile/languagePair";
import { createClient } from "@/lib/supabase/server";
import { isListedWord, languageOfSpelling } from "@/lib/vocabulary/handWritten";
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
 * This never calls Gemini. It asks the dictionaries on this server
 * (lib/vocabulary/offlineLookup.ts) and returns only the parts they actually
 * know — the word, its translation and its part of speech — so the card can
 * render while the real lookup is still in flight.
 *
 * CC-CEDICT's answers come with fabricated example sentences ("Today I
 * learned the word X"), and those are deliberately stripped rather than sent:
 * showing one would flash invented content that the real result then
 * overwrites. The client renders the example area as a skeleton instead.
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
    const asked = normalizeQuery(body.text ?? "");

    if (!asked || asked.length > MAX_QUERY_LENGTH) {
      return NextResponse.json({ error: "Invalid query." }, { status: 400 });
    }

    /*
     * The pair matters even here. Most of what these dictionaries have is
     * between English and Chinese, so for a reader studying French the honest
     * preview of a rare word is the one that says it has no translation — not
     * a Chinese gloss they cannot read, which is what an index consulted
     * without knowing the pair would hand back.
     */
    const roles = await readLanguageRoles(supabase, user.id);
    // Again, now that it is known whether this reader's 学校 is Japanese.
    const query = normalizeQuery(body.text ?? "", ownLanguages(roles));

    /*
     * The answer without the AI, for a lookup that has kept the reader
     * waiting (useLexiconSearch asks for it after seven seconds; Chi,
     * 2026-12-27: 8 秒後先給離線答案，AI 回來再換上). Here the basic
     * translation service is worth its seconds: it is what the lookup
     * itself falls back on, only sooner. The made-up examples stay out,
     * because the real ones may still be coming.
     */
    if (body.full === true) {
      const entry = await lookupOffline(query, {
        source: languageOfSpelling(query, roles),
        head: isLanguageCode(body.headLanguage) ? body.headLanguage : null,
        roles,
      });
      const queryListed = entry.queryLanguage ? isListedWord(query, entry.queryLanguage) : false;

      return NextResponse.json({
        ...tidyChineseDeep({ ...entry, termExample: "", translationExample: "", highlight: null }),
        ...(queryListed ? { queryListed } : {}),
      });
    }

    /*
     * The dictionaries on this server only: neither the basic translation
     * service nor the dictionary API that has an English word's examples.
     * This runs beside every lookup: measured on 2026-10-01 the services
     * turned the instant half into a four-to-five-second one, spent the
     * server's shared MyMemory allowance while Gemini was answering perfectly
     * well, and once showed raw markup ("<g>粒線體 (Mitochondria)</g>"). A
     * preview with nothing to say is a skeleton; that is what it was for.
     */
    const offline = await lookupOffline(query, { roles, instant: true });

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
