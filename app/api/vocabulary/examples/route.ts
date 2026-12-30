import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

import { consumeDailyQuota, refundDailyQuota } from "@/lib/ai/dailyQuota";
import { getTextModelCandidates, readBoundedInteger } from "@/lib/ai/modelConfig";
import { backgroundAllowed } from "@/lib/ai/modelHealth";
import { generateJson } from "@/lib/ai/modelRequest";
import {
  buildExamplesPrompt,
  cleanExampleSentence,
  examplesSchema,
  type WordToExemplify,
} from "@/lib/ai/prompts/exampleSentence";
import { promptId } from "@/lib/ai/prompts/translateVocabulary";
import { tryModels } from "@/lib/ai/tryModels";
import { tidyChinese } from "@/lib/chinese/tidyChinese";
import {
  LANGUAGE_CODES,
  LANGUAGES,
  type ByLanguage,
  type LanguageCode,
  type WritingScript,
} from "@/lib/languages";
import { createClient } from "@/lib/supabase/server";
import type { LanguageFill } from "@/lib/vocabulary/applyLanguageFill";
import {
  EXAMPLE_BATCH,
  lacksExample,
  languagesWithoutExample,
  type ExampleSides,
} from "@/lib/vocabulary/missingExample";
import { sentenceUses } from "@/lib/vocabulary/sentenceUses";

/* =========================================================
   Example sentences for words that were kept without one
   (Chi, 2026-12-30: AI 有空時，替沒有例句的字補上例句)

   A word is kept without a sentence whenever the AI was not the one to
   answer. The library fill beside this one never saw them: it looks for a
   word that lacks a language (app/api/vocabulary/translate), and these have
   both of theirs.

   The rules are that route's. Only while the models have room to spare
   (backgroundAllowed; Chi, 2026-09-28: 只在額度充足時), a daily allowance,
   and never over anything: a sentence goes into a place that is empty, in a
   row that is still what the model was asked about.

   Who asks, and how seldom, is hooks/useVocabularyExampleFill.ts.
   ========================================================= */

export const runtime = "nodejs";
export const maxDuration = 60;

/** Requests to the model, each for EXAMPLE_BATCH words at most. */
const MAX_FILL_BATCHES_PER_DAY = readBoundedInteger(
  process.env.EXAMPLE_FILL_DAILY_USER_LIMIT,
  30,
  1,
  1000,
);

const OPERATION = "example_fill" as const;

/*
 * Twice what a reader's own lookup is given: nobody is waiting, and an
 * attempt cut off at fifteen seconds has spent its request all the same.
 */
const ATTEMPT_MS = 30_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const COLUMNS =
  "id, word, word_language, translation_language, part_of_speech, texts, examples, example_sentence, translated_example";

type Row = ExampleSides & { id: string; part_of_speech: string | null };

/** Nothing written, and nothing to be read into it. */
const NOTHING = { updated: [], unanswered: [] };

/** Not now: the caller leaves it for another day. */
const later = () => NextResponse.json({ ...NOTHING, later: true });

function toRequest(row: Row, index: number): WordToExemplify {
  return {
    id: promptId(index),
    known: LANGUAGE_CODES.flatMap((language) => {
      const text = row.texts[language]?.trim();
      if (!text) return [];
      const example = row.examples?.[language]?.trim();
      return [{ language, text, ...(example ? { example } : {}) }];
    }),
    wanted: languagesWithoutExample(row),
    // "other" names none, and the rule is to keep to the one given.
    partOfSpeech: row.part_of_speech === "other" ? null : row.part_of_speech,
  };
}

const LETTERS: Record<WritingScript, RegExp> = {
  latin: /\p{Script=Latin}/u,
  han: /\p{Script=Han}/u,
  kana: /[\p{Script=Hiragana}\p{Script=Katakana}]/u,
  hangul: /\p{Script=Hangul}/u,
};

/** One sentence as it is kept, or nothing where it is not in its language's letters. */
function usable(sentence: unknown, language: LanguageCode): string | undefined {
  if (typeof sentence !== "string") return undefined;

  const cleaned = cleanExampleSentence(tidyChinese(sentence, language));
  if (!cleaned) return undefined;

  return LANGUAGES[language].scripts.some((script) => LETTERS[script].test(cleaned))
    ? cleaned
    : undefined;
}

/**
 * The examples a word gets from its answer, or null.
 *
 * The card's two sides come together or not at all: they are one sentence
 * said twice, and a card holding half of it would never be asked about again.
 */
function examplesFrom(row: Row, answer: unknown): ByLanguage | null {
  const fresh: ByLanguage = {};

  for (const language of languagesWithoutExample(row)) {
    const sentence = usable(
      (answer as Record<string, unknown> | null | undefined)?.[language],
      language,
    );
    const word = row.texts[language];

    if (sentence && word && sentenceUses(sentence, word, language, row.part_of_speech)) {
      fresh[language] = sentence;
    }
  }

  return fresh[row.word_language] && fresh[row.translation_language] ? fresh : null;
}

/** The sentences the model gave, by the label each word was asked under. */
async function askModel(apiKey: string, rows: Row[]) {
  const client = new GoogleGenAI({ apiKey });
  const words = rows.map(toRequest);

  const { value } = await tryModels(
    getTextModelCandidates(),
    (model, timeoutMs) =>
      generateJson(client, {
        purpose: "vocabulary-examples",
        model,
        input: buildExamplesPrompt(words),
        schema: examplesSchema(words),
        timeoutMs,
        // Slow at this is no reason to keep the model from a reader's lookup.
        shareTimeouts: false,
      }),
    { background: true, timeoutMs: ATTEMPT_MS },
  );

  return (JSON.parse(value.replace(/^```json\s*|```$/g, "").trim()) ?? {}) as Record<
    string,
    unknown
  >;
}

export async function POST(request: Request) {
  let charged: string | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as { ids?: unknown } | null;
    const ids = [
      ...new Set(
        (Array.isArray(body?.ids) ? body.ids : []).filter(
          (id): id is string => typeof id === "string" && UUID.test(id),
        ),
      ),
    ].slice(0, EXAMPLE_BATCH);

    if (ids.length === 0) return NextResponse.json(NOTHING);

    const { data, error } = await supabase
      .from("vocabulary_items")
      .select(COLUMNS)
      .eq("user_id", user.id)
      .in("id", ids);

    if (error) throw error;

    /* The row itself decides, whatever the device still shows. */
    const rows = ((data ?? []) as unknown as Row[]).filter(lacksExample);

    if (rows.length === 0) return NextResponse.json(NOTHING);

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey || !(await backgroundAllowed(getTextModelCandidates()))) return later();
    if (!(await consumeDailyQuota(user.id, OPERATION, MAX_FILL_BATCHES_PER_DAY))) return later();

    charged = user.id;

    let answers: Awaited<ReturnType<typeof askModel>>;

    try {
      answers = await askModel(apiKey, rows);
    } catch (modelError) {
      console.error("No example sentences this time:", modelError);
      await refundDailyQuota(user.id, OPERATION);
      return later();
    }

    const updated: LanguageFill[] = [];
    const unanswered: string[] = [];

    for (const [index, row] of rows.entries()) {
      const fresh = examplesFrom(row, answers[promptId(index)]);

      if (!fresh) {
        unanswered.push(row.id);
        continue;
      }

      const patch = {
        examples: { ...row.examples, ...fresh },
        /*
         * Still what an export and a word sent to a friend are written from,
         * so they have to say what the map says.
         */
        example_sentence: fresh[row.word_language],
        translated_example: fresh[row.translation_language],
      };

      /*
       * Only into the row the model was asked about: one the reader changed
       * meanwhile keeps every word of theirs, and is asked about another day.
       */
      const { data: written, error: updateError } = await supabase
        .from("vocabulary_items")
        .update(patch)
        .eq("id", row.id)
        .eq("user_id", user.id)
        .eq("texts", JSON.stringify(row.texts))
        .eq("examples", JSON.stringify(row.examples ?? {}))
        .select("id");

      if (updateError || !written?.length) continue;

      updated.push({
        id: row.id,
        texts: row.texts,
        ...patch,
        basedOnTexts: row.texts,
        basedOnExamples: row.examples ?? {},
      });
    }

    /* A request that gave the reader nothing is not counted against them. */
    if (updated.length === 0) await refundDailyQuota(user.id, OPERATION);

    return NextResponse.json({ updated, unanswered });
  } catch (error) {
    console.error("Filling in example sentences failed:", error);

    if (charged) await refundDailyQuota(charged, OPERATION);

    return NextResponse.json(
      { error: "Those sentences could not be written." },
      { status: 500 },
    );
  }
}
