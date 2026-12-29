import {
  promptLanguageName,
  whenScriptRuleApplies,
} from "@/lib/ai/languagePrompt";
import { toLearningPair } from "@/lib/profile/languagePair";
import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

import { askText, textQuotaResetAt } from "@/lib/ai/askText";
import { readBoundedInteger } from "@/lib/ai/modelConfig";
import { createClient } from "@/lib/supabase/server";
import { consumeDailyQuota, nextQuotaDayStart, refundDailyQuota } from "@/lib/ai/dailyQuota";
import {
  readToneKeys,
  saysSomething,
  TONE_KEYS,
  type MessageAnalysis,
  type PhraseType,
  type ToneConfidence,
} from "@/lib/messages/decode";

export const runtime = "nodejs";

/*
 * A ceiling of its own, rather than the platform default.
 *
 * Every model call under this route is bounded per attempt now (see
 * lib/ai/modelRequest.ts), so this is the backstop for the sum of them
 * rather than the thing a reader waits out.
 */
export const maxDuration = 60;
/*
 * Read one message on behalf of one reader, because they asked what it means
 * (Chi, 2026-12-29: 聊天的 AI 分析改成按了才做). Until then the conversation
 * screen asked about every message it showed.
 *
 * Enrichment, never a dependency. The message it describes was delivered and
 * rendered before this route was called and is unaffected by anything that
 * happens here.
 *
 * What leaves for the model is this message and the few before it, and that
 * is what the reader was told on their first press (lib/messages/askFirst.ts):
 * a change here is a change to that text and to the privacy page. The words
 * the reader has saved used to go too, so that Yumi would not explain them;
 * the page marks those itself now.
 *
 * Asked twice, it answers with the row it kept the first time.
 */

const MAX_ANALYSES_PER_DAY = readBoundedInteger(
  process.env.DECODE_DAILY_USER_LIMIT,
  120,
  1,
  1000,
);

const MAX_PHRASES = 4;

/** Every candidate, hedged, inside this: someone is waiting now, as they are for a reply. */
const MODEL_BUDGET_MS = 20_000;

/** The longest message there is, and the longest meaning there is a column for:
    a message in Chinese comes out three times as long in English. */
const MAX_MESSAGE = 2000;
const MAX_MEANING = 4000;

/** `until`: the allowance is spent, the models' or the reader's, and when there is more. */
function refused(error: string, until: number | null) {
  return NextResponse.json({ error, until }, { status: 503 });
}

const OPERATION = "message_decode" as const;

const ANALYSIS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    meaning: { type: "string", minLength: 1, maxLength: MAX_MEANING },
    tone: {
      type: "array",
      maxItems: 2,
      items: { type: "string", enum: [...TONE_KEYS] },
    },
    toneConfidence: {
      type: "string",
      enum: ["high", "medium", "low", "unknown"],
    },
    phrases: {
      type: "array",
      maxItems: MAX_PHRASES,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          phrase: { type: "string", minLength: 1, maxLength: 120 },
          type: {
            type: "string",
            enum: ["expression", "abbreviation", "phrase", "slang", "idiom"],
          },
          meaning: { type: "string", minLength: 1, maxLength: 400 },
          expanded: { type: "string", maxLength: 200 },
        },
        required: ["phrase", "type", "meaning", "expanded"],
      },
    },
  },
  required: ["meaning", "tone", "toneConfidence", "phrases"],
};

type ModelPhrase = {
  phrase: string;
  type: PhraseType;
  meaning: string;
  expanded: string;
};

type ModelResult = {
  meaning: string;
  tone: string[];
  toneConfidence: ToneConfidence | "unknown";
  phrases: ModelPhrase[];
};

function stripJsonCodeFence(text: string) {
  return text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}


const SCRIPT_RULE = `\n- Any Chinese you write must be Traditional as written in Taiwan. Never a
  Simplified character, anywhere, for any reason.`;

export async function POST(request: Request) {
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;
  let charged: string | null = null;

  try {
    supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }

    const body = (await request.json()) as { messageId?: unknown };
    const messageId = Number(body.messageId);

    if (!Number.isInteger(messageId) || messageId <= 0) {
      return NextResponse.json(
        { error: "A message id is required." },
        { status: 400 },
      );
    }

    /*
     * RLS is the membership check. A message in someone else's conversation
     * simply is not selectable, so this returning nothing is both "no such
     * message" and "not yours" — which are the same answer to the caller.
     */
    const { data: message, error: messageError } = await supabase
      .from("messages")
      .select("id, conversation_id, sender_id, body, created_at")
      .eq("id", messageId)
      .maybeSingle();

    if (messageError) throw messageError;

    if (!message) {
      return NextResponse.json(
        { error: "This message is not available." },
        { status: 404 },
      );
    }

    // Your own words are not study material, and have no key to ask with.
    if (message.sender_id === user.id) {
      return NextResponse.json({ error: "Only a friend's message is read." }, { status: 400 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("native_language, learning_language")
      .eq("id", user.id)
      .maybeSingle();

    const [learningCode, nativeCode] = toLearningPair(
      profile?.learning_language,
      profile?.native_language,
    );

    // Cache identity includes the directed pair. A stored French meaning is
    // not an Italian meaning just because it belongs to the same reader and
    // message; switching profile languages must regenerate the enrichment.
    const existing = await readStoredAnalysis(
      supabase,
      user.id,
      messageId,
      learningCode,
      nativeCode,
    );
    // Read unasked and found plain ("skipped"), it has no answer to give.
    if (saysSomething(existing)) {
      return NextResponse.json({ analysis: existing }, { status: 200 });
    }

    const learningLanguage = promptLanguageName(learningCode);
    const nativeLanguage = promptLanguageName(nativeCode);

    const scriptRule = whenScriptRuleApplies([learningCode, nativeCode], SCRIPT_RULE);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Language help is not configured." },
        { status: 503 },
      );
    }

    /*
     * Every model already out for the day: say so without asking one, and
     * without spending the reader's own allowance on a request that cannot
     * be answered.
     */
    const outUntil = await textQuotaResetAt();
    if (outUntil) {
      return refused("Language help is resting until the quota resets.", outUntil);
    }

    if (
      !(await consumeDailyQuota(
        user.id,
        OPERATION,
        MAX_ANALYSES_PER_DAY,
      ))
    ) {
      // Their allowance renews at their own midnight, not UTC's.
      const { data: zone } = await supabase
        .from("notification_preferences")
        .select("time_zone")
        .eq("user_id", user.id)
        .maybeSingle();
      return refused("Daily language-help limit reached.", nextQuotaDayStart(zone?.time_zone));
    }

    // Spent; handed back below if the model never answers.
    charged = user.id;

    /*
     * The messages around it are what §22 means by reading tone from the
     * conversation rather than the sentence — "fine" alone has no tone.
     */
    const { data: recentMessages } = await supabase
      .from("messages")
      .select("sender_id, body, created_at")
      .eq("conversation_id", message.conversation_id)
      .lte("created_at", message.created_at)
      .order("created_at", { ascending: false })
      .limit(6);

    const context = (recentMessages ?? [])
      .slice()
      .reverse()
      .map((row) => {
        const who = row.sender_id === user.id ? "the learner" : "their partner";
        return `${who}: ${String(row.body).slice(0, 300)}`;
      })
      .join("\n");

    const client = new GoogleGenAI({ apiKey });

    const answer = await askText(client, {
      purpose: "message-analyze",
      budgetMs: MODEL_BUDGET_MS,
      input: `
Someone learning ${learningLanguage} has asked what a message from a friend
means. Explain in ${nativeLanguage}.

The message to read:
"${String(message.body).slice(0, MAX_MESSAGE)}"

The conversation it arrived in, oldest first:
${context || "(no earlier messages)"}

First, "meaning": what the whole message says, in ${nativeLanguage}, put as a
friend would put it rather than word for word. Keep names, links and emoji as
they are, and do not add anything the message does not say. If part of it is
already in ${nativeLanguage}, keep that part as it is.

Then at most ${MAX_PHRASES} phrases from it, and usually fewer. Rules:

- Pick only expressions a ${learningLanguage} learner would genuinely stumble
  on: idioms, slang, abbreviations, phrasal verbs, set phrases. Ordinary words
  they can look up are not worth a card.
- "phrase" MUST be copied exactly from the message, character for character,
  so it can be found in the original text. Never paraphrase it.
- A phrase's "meaning" is written in ${nativeLanguage}.
- "expanded" is only for abbreviations — "lmk" -> "let me know". Use an empty
  string for everything else.
- If nothing in it is worth explaining beyond its meaning, return an empty
  phrases array. Most ordinary messages are like this. Do not invent a lesson.
- "tone" is one or two words from this list, read from the whole
  conversation, not the one sentence: ${TONE_KEYS.join(", ")}. For example
  ["casual", "friendly"]. If you cannot tell, return an empty array and set
  toneConfidence to "unknown". Do not guess at feelings.
${scriptRule}
      `.trim(),
      schema: ANALYSIS_SCHEMA,
    });

    if (answer.text === null) {
      await refundDailyQuota(user.id, OPERATION);
      charged = null;

      return refused("Couldn't read this message right now.", answer.quotaResetsAt);
    }

    const outputText = answer.text;

    const result = JSON.parse(stripJsonCodeFence(outputText)) as ModelResult;

    /*
     * Only phrases that are actually in the message survive.
     *
     * A paraphrased "phrase" cannot be underlined in the bubble, and a card
     * quoting words the message does not contain is worse than no card — it
     * teaches the wrong thing about what was said.
     */
    const haystack = String(message.body).toLowerCase();
    const phrases = (result.phrases ?? [])
      .filter((phrase) => phrase?.phrase?.trim())
      .filter((phrase) => haystack.includes(phrase.phrase.trim().toLowerCase()))
      .slice(0, MAX_PHRASES);

    const meaning = result.meaning?.trim().slice(0, MAX_MEANING) || null;
    if (!meaning && phrases.length === 0) throw new Error("The model said nothing about the message.");

    // The model answered. Everything after this is the app's own storage.
    charged = null;

    const toneConfidence =
      result.toneConfidence === "unknown" ? null : result.toneConfidence ?? null;
    // Keys only (see TONE_KEYS); the card writes them in the display language.
    const toneKeys = readToneKeys(
      Array.isArray(result.tone) ? result.tone.join(",") : result.tone,
    );
    const tone = toneKeys.length > 0 ? toneKeys.join(",") : null;

    const { error: upsertError } = await supabase
      .from("message_language_analysis")
      .upsert(
        {
          message_id: messageId,
          user_id: user.id,
          conversation_id: message.conversation_id,
          learning_language: learningCode,
          native_language: nativeCode,
          status: "ready",
          meaning,
          tone,
          tone_confidence: toneConfidence,
          model: answer.model,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict:
            "message_id,user_id,learning_language,native_language",
        },
      );

    if (upsertError) throw upsertError;

    // Replace rather than append, so a retry after a failure cannot leave two
    // generations of phrases stacked on one message. Scoped to this pair:
    // another pairing's phrases are a different cache entry, not a stale one.
    await supabase
      .from("detected_phrases")
      .delete()
      .eq("message_id", messageId)
      .eq("user_id", user.id)
      .eq("learning_language", learningCode)
      .eq("native_language", nativeCode);

    if (phrases.length > 0) {
      const { error: phraseError } = await supabase
        .from("detected_phrases")
        .insert(
          phrases.map((phrase, index) => ({
            message_id: messageId,
            user_id: user.id,
            learning_language: learningCode,
            native_language: nativeCode,
            phrase: phrase.phrase.trim().slice(0, 120),
            phrase_type: phrase.type,
            meaning: phrase.meaning.trim().slice(0, 400),
            expanded: phrase.expanded?.trim()
              ? phrase.expanded.trim().slice(0, 200)
              : null,
            position: index,
          })),
        );

      if (phraseError) throw phraseError;
    }

    const analysis = await readStoredAnalysis(
      supabase,
      user.id,
      messageId,
      learningCode,
      nativeCode,
    );
    return NextResponse.json({ analysis }, { status: 200 });
  } catch (error) {
    if (supabase && charged) {
      await refundDailyQuota(charged, OPERATION);
    }

    console.error("Message analysis failed:", error);

    return NextResponse.json(
      { error: "Couldn't read this message right now." },
      { status: 500 },
    );
  }
}

async function readStoredAnalysis(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  messageId: number,
  learningLanguage: string,
  nativeLanguage: string,
): Promise<MessageAnalysis | undefined> {
  const { data: row } = await supabase
    .from("message_language_analysis")
    .select("message_id, status, meaning, tone, tone_confidence")
    .eq("user_id", userId)
    .eq("message_id", messageId)
    .eq("learning_language", learningLanguage)
    .eq("native_language", nativeLanguage)
    .maybeSingle();

  if (!row) return undefined;

  const analysis: MessageAnalysis = {
    messageId: row.message_id,
    status: row.status,
    meaning: row.meaning,
    tone: row.tone,
    toneConfidence: row.tone_confidence,
    phrases: [],
  };

  if (analysis.status !== "ready") return analysis;

  const { data: phraseRows } = await supabase
    .from("detected_phrases")
    .select("id, phrase, phrase_type, meaning, expanded")
    .eq("user_id", userId)
    .eq("message_id", messageId)
    .eq("learning_language", learningLanguage)
    .eq("native_language", nativeLanguage)
    .order("position", { ascending: true });

  analysis.phrases = (phraseRows ?? []).map((row) => ({
    id: row.id,
    phrase: row.phrase,
    phraseType: row.phrase_type,
    meaning: row.meaning,
    expanded: row.expanded,
  }));

  return analysis;
}
