import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

import { askText } from "@/lib/ai/askText";
import { consumeDailyQuota, refundDailyQuota } from "@/lib/ai/dailyQuota";
import { readBoundedInteger } from "@/lib/ai/modelConfig";
import { buildDailyStoryPrompt, STORY_SCHEMA } from "@/lib/ai/prompts/dailyStory";
import { aiOffHere } from "@/lib/ai/region";
import { isLanguageCode, type LanguageCode } from "@/lib/languages";
import { composeStory } from "@/lib/story/compose";
import { storyFromRow } from "@/lib/story/row";
import { FEWEST_WORDS, MOST_WORDS } from "@/lib/story/types";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/* =========================================================
   Today's short story (Chi, 2026-12-31: 今天的小故事。每天一篇，用 AI 免費額度)

   The device says which of its words are due, in the order it would ask
   them; what they are is read from the reader's own rows here. One story a
   day: one that is written already is given back without asking the model,
   and two asked for at once are one (keep_daily_story).

   Reading it is not this route's: the page says it was read, and each word
   is answered like any card (save_review_answer).
   ========================================================= */

export const runtime = "nodejs";
export const maxDuration = 60;

/* One is delivered a day; the rest are for answers that could not be used. */
const TRIES_A_DAY = readBoundedInteger(process.env.DAILY_STORY_USER_LIMIT, 4, 1, 50);
const OPERATION = "daily_story" as const;
/*
 * Somebody is watching her write. It takes the model seven to twelve seconds
 * to think the story through, which is what makes its sentences right (asked
 * to answer at once, 2026-12-31, it wrote "the sugar ran out of something"):
 * long enough for a second one, and no longer.
 */
const BUDGET_MS = 45_000;
const AGAIN_WITH_MS = 14_000;
const ONE_ANSWER_MS = 26_000;
const ASK_ANOTHER_AFTER_MS = 15_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LONGEST_WORD = 60;

type Row = { id: string; word: string | null; translation: string | null; word_language: string | null; translation_language: string | null; texts: Partial<Record<LanguageCode, string>> | null };

const refuse = (code: "sign-in" | "words" | "region" | "limit" | "busy", status: number) => NextResponse.json({ error: code }, { status });

/** The words as they were asked for, all in the first one's two languages. */
function wordsOf(rows: readonly Row[], ids: readonly string[]) {
  const read = ids.flatMap((id) => {
    const row = rows.find((each) => each.id === id);
    if (!row || !isLanguageCode(row.word_language) || !isLanguageCode(row.translation_language)) return [];
    const term = (row.texts?.[row.word_language] ?? row.word ?? "").trim();
    const meaning = (row.texts?.[row.translation_language] ?? row.translation ?? "").trim();
    if (!term || !meaning || term.length > LONGEST_WORD) return [];
    return [{ id, term, meaning: meaning.slice(0, 120), language: row.word_language, meaningLanguage: row.translation_language }];
  });
  return read.filter((word) => word.language === read[0].language && word.meaningLanguage === read[0].meaningLanguage).slice(0, MOST_WORDS);
}

export async function POST(request: Request) {
  let charged: string | null = null;
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return refuse("sign-in", 401);

    const { data: written, error: readError } = await supabase.rpc("todays_story");
    if (readError) throw readError;
    const today = storyFromRow((written as unknown[] | null)?.[0]);
    if (today) return NextResponse.json({ story: today });

    if (await aiOffHere()) return refuse("region", 403);

    const body = (await request.json().catch(() => null)) as { ids?: unknown } | null;
    const ids = [...new Set((Array.isArray(body?.ids) ? body.ids : []).filter((id): id is string => typeof id === "string" && UUID.test(id)))].slice(0, 20);
    if (ids.length < FEWEST_WORDS) return refuse("words", 400);

    const { data: rows, error } = await supabase
      .from("vocabulary_items")
      .select("id, word, translation, word_language, translation_language, texts")
      .eq("user_id", user.id)
      .in("id", ids);
    if (error) throw error;
    const words = wordsOf((rows ?? []) as Row[], ids);
    if (words.length < FEWEST_WORDS) return refuse("words", 400);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return refuse("busy", 503);
    if (!(await consumeDailyQuota(user.id, OPERATION, TRIES_A_DAY))) return refuse("limit", 429);
    charged = user.id;

    const [{ language, meaningLanguage }] = words;
    const client = new GoogleGenAI({ apiKey });
    const input = buildDailyStoryPrompt(words, language, meaningLanguage);
    const until = Date.now() + BUDGET_MS;
    let story: ReturnType<typeof composeStory> = null;
    /* An answer that is no story is asked for once more, while there is time. */
    for (let tries = 0; tries < 2 && !story && (tries === 0 || until - Date.now() > AGAIN_WITH_MS); tries += 1) {
      const answer = await askText(client, { purpose: "daily-story", input, schema: STORY_SCHEMA, thinking: "HIGH", budgetMs: until - Date.now(), maxAttemptMs: ONE_ANSWER_MS, hedgeAfterMs: ASK_ANOTHER_AFTER_MS });
      if (!answer.text) break;
      try {
        story = composeStory(JSON.parse(answer.text.replace(/^```(?:json)?\s*|\s*```$/gi, "").trim()), words, language, meaningLanguage);
      } catch {
        story = null;
      }
    }
    if (!story) {
      await refundDailyQuota(user.id, OPERATION);
      return refuse("busy", 503);
    }

    const { data: kept, error: keepError } = await createServiceClient().rpc("keep_daily_story", {
      p_user_id: user.id,
      p_language: language,
      p_meaning_language: meaningLanguage,
      p_title: story.title,
      p_title_meaning: story.titleMeaning,
      p_sentences: story.sentences,
      p_words: story.words,
    });
    if (keepError) throw keepError;
    const row = storyFromRow((kept as unknown[] | null)?.[0]);
    if (!row) throw new Error("The story was not kept.");
    return NextResponse.json({ story: row });
  } catch (error) {
    console.error("Today's story could not be written:", error);
    if (charged) await refundDailyQuota(charged, OPERATION);
    return refuse("busy", 500);
  }
}
