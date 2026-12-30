import type { SupabaseClient } from "@supabase/supabase-js";

import { detectLanguage } from "@/lib/languageDetection";
import {
  LANGUAGES,
  type LanguageCode,
  type ProfileLanguagePair,
  type WritingScript,
} from "@/lib/languages";

/*
 * Yumi's language layer, client side.
 *
 * Everything here is enrichment: it sits beside a conversation that already
 * works and adds to it when it can. Every read tolerates absence and every
 * failure is logged rather than thrown, because the one rule this layer has to
 * obey is that a model being slow, broken or unpaid-for must not stop two
 * people talking to each other (§45, §52).
 */

export type PhraseType =
  | "expression"
  | "abbreviation"
  | "phrase"
  | "slang"
  | "idiom";

export type AnalysisStatus = "pending" | "ready" | "failed" | "skipped";

export type ToneConfidence = "high" | "medium" | "low";

/*
 * The words Yumi may use for a conversation's tone.
 *
 * A fixed list rather than the model's own label, because the label is
 * interface text: the model wrote it in whatever language it liked (usually
 * English), and a stored sentence cannot follow the reader's display language
 * when they change it. Keys are stored; the card shows each in the display
 * language (messages.decode.tones in lib/i18n).
 */
export const TONE_KEYS = [
  "casual",
  "friendly",
  "warm",
  "playful",
  "teasing",
  "excited",
  "grateful",
  "apologetic",
  "polite",
  "formal",
  "serious",
  "annoyed",
  "worried",
  "sad",
  "sarcastic",
] as const;

export type ToneKey = (typeof TONE_KEYS)[number];

const TONE_KEY_SET = new Set<string>(TONE_KEYS);

/**
 * The tone words in a stored label, in order, without repeats.
 *
 * Stored as "casual,friendly". Rows written before the list existed hold the
 * model's free text ("Casual · Friendly"); the English words in those are
 * recognised the same way, and anything else is dropped rather than shown in
 * a language the reader may not have chosen.
 */
export function readToneKeys(label: string | null | undefined): ToneKey[] {
  if (!label) return [];
  const found: ToneKey[] = [];
  for (const part of label.split(/[,·|/]/)) {
    const key = part.trim().toLowerCase();
    if (TONE_KEY_SET.has(key) && !found.includes(key as ToneKey)) {
      found.push(key as ToneKey);
    }
  }
  return found;
}

export type DetectedPhrase = {
  id: string;
  /** The literal substring, so the bubble can underline the real words. */
  phrase: string;
  phraseType: PhraseType;
  /** In the reader's own language. */
  meaning: string;
  /** Abbreviations only: "lmk" -> "let me know". */
  expanded: string | null;
};

export type MessageAnalysis = {
  messageId: number;
  status: AnalysisStatus;
  /** The whole message, in the reader's language. Null on what was read before 2026-12-29. */
  meaning: string | null;
  tone: string | null;
  toneConfidence: ToneConfidence | null;
  phrases: DetectedPhrase[];
};

export type ReplyDirection = "friendly" | "casual" | "natural";

export type ReplySuggestion = {
  direction: ReplyDirection;
  /** What to send, in the language the user is learning. */
  text: string;
  /** What it means, in the language they already have. */
  gloss: string;
};

type AnalysisRow = {
  message_id: number;
  status: AnalysisStatus;
  meaning: string | null;
  tone: string | null;
  tone_confidence: ToneConfidence | null;
};

type PhraseRow = {
  id: string;
  message_id: number;
  phrase: string;
  phrase_type: PhraseType;
  meaning: string;
  expanded: string | null;
  position: number;
};

/**
 * Load whatever analysis already exists for a window of messages.
 *
 * Two queries rather than a join because the phrase rows are the bulk and are
 * only wanted for messages that actually have an analysis. Called with the
 * visible window rather than the whole history — §43 is explicit that older
 * enrichment should not be bundled by default.
 */
export async function listAnalysisForMessages(
  supabase: SupabaseClient,
  userId: string,
  messageIds: number[],
  [learningLanguage, nativeLanguage]: ProfileLanguagePair,
): Promise<Map<number, MessageAnalysis>> {
  const byMessageId = new Map<number, MessageAnalysis>();
  if (messageIds.length === 0) return byMessageId;

  const { data: analysisRows, error: analysisError } = await supabase
    .from("message_language_analysis")
    .select("message_id, status, meaning, tone, tone_confidence")
    .eq("user_id", userId)
    .eq("learning_language", learningLanguage)
    .eq("native_language", nativeLanguage)
    .in("message_id", messageIds);

  if (analysisError) throw analysisError;

  for (const row of (analysisRows ?? []) as AnalysisRow[]) {
    byMessageId.set(row.message_id, {
      messageId: row.message_id,
      status: row.status,
      meaning: row.meaning,
      tone: row.tone,
      toneConfidence: row.tone_confidence,
      phrases: [],
    });
  }

  const readyIds = [...byMessageId.values()]
    .filter((analysis) => analysis.status === "ready")
    .map((analysis) => analysis.messageId);

  if (readyIds.length === 0) return byMessageId;

  const { data: phraseRows, error: phraseError } = await supabase
    .from("detected_phrases")
    .select("id, message_id, phrase, phrase_type, meaning, expanded, position")
    .eq("user_id", userId)
    .eq("learning_language", learningLanguage)
    .eq("native_language", nativeLanguage)
    .in("message_id", readyIds)
    .order("position", { ascending: true });

  if (phraseError) throw phraseError;

  for (const row of (phraseRows ?? []) as PhraseRow[]) {
    byMessageId.get(row.message_id)?.phrases.push({
      id: row.id,
      phrase: row.phrase,
      phraseType: row.phrase_type,
      meaning: row.meaning,
      expanded: row.expanded,
    });
  }

  return byMessageId;
}

/** Whether there is anything to show: what it says, or a phrase from it. */
export function saysSomething(analysis: MessageAnalysis | undefined): analysis is MessageAnalysis {
  return analysis?.status === "ready" && (analysis.meaning !== null || analysis.phrases.length > 0);
}

export type MessageAnalysisOutcome =
  | { kind: "analysis"; analysis: MessageAnalysis }
  /** `until`: today's allowance is spent, and when there is more. Null: try again. */
  | { kind: "failed"; until: number | null };

/**
 * Ask the server to read a message, because its reader asked
 * (Chi, 2026-12-29: 按了才分析).
 *
 * Never throws: the conversation goes on without a card, and the key that was
 * pressed says it could not be done and can be pressed again.
 */
export async function requestMessageAnalysis(messageId: number): Promise<MessageAnalysisOutcome> {
  try {
    const response = await fetch("/api/messages/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      analysis?: MessageAnalysis;
      until?: unknown;
    };

    if (response.ok && saysSomething(payload.analysis)) {
      return { kind: "analysis", analysis: payload.analysis };
    }

    const until = Number(payload.until);
    return { kind: "failed", until: until > Date.now() ? until : null };
  } catch (error) {
    console.warn("Could not analyse this message:", error);
    return { kind: "failed", until: null };
  }
}

/**
 * Ask for three ways to reply. Null on failure, and the composer stays exactly
 * as usable as it was — §52 names this one specifically.
 */
export async function requestReplySuggestions(
  conversationId: string,
  messageId: number,
): Promise<ReplySuggestion[] | null> {
  try {
    const response = await fetch("/api/messages/reply-coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, messageId }),
    });

    if (!response.ok) return null;

    const payload = (await response.json()) as {
      suggestions?: ReplySuggestion[];
    };

    return payload.suggestions?.length ? payload.suggestions : null;
  } catch (error) {
    console.warn("Could not draft replies:", error);
    return null;
  }
}

/** Text in a script: a letter alone ("I", "A") is not yet a word of Latin. */
const WRITTEN: Record<WritingScript, RegExp> = {
  latin: /\p{Script=Latin}{2}/u,
  han: /\p{Script=Han}/u,
  kana: /[\p{Script=Hiragana}\p{Script=Katakana}]/u,
  hangul: /\p{Script=Hangul}/u,
};

/** Kanji alone, and more of it than one compound word: that is Chinese. */
const HAN_SENTENCE = 5;

/**
 * How a friend's message offers to be explained: by the small key in its
 * bubble ("key"), in words under it as well when it is the newest that can
 * ("words"), or not at all.
 *
 * Two people learning each other's language write in both, and the half
 * written in the reader's own needs no explaining. A different script settles
 * that, and there is no key; between two languages in Latin letters nothing
 * does for certain, so the key stays and only the words are left out. The
 * cards carry their own translations (lib/messages/wordCard.ts).
 */
export function askOffer(
  body: string,
  [learning, own]: readonly [LanguageCode, LanguageCode],
): "none" | "key" | "words" {
  const text = body.trim();
  if (text.startsWith("⟧")) return "none";

  const written = LANGUAGES[learning].scripts.filter((script) => WRITTEN[script].test(text));
  if (written.length === 0) return "none";
  if (written.some((script) => !LANGUAGES[own].scripts.includes(script))) return "words";

  if (written[0] === "latin") {
    const seen = detectLanguage(text, [learning, own]);
    return seen.language === own && !seen.ambiguous ? "key" : "words";
  }

  /* Chinese and Japanese, and only kanji the two share. */
  const plainly = WRITTEN.kana.test(text)
    ? "ja"
    : (text.match(/\p{Script=Han}/gu) ?? []).length >= HAN_SENTENCE ? "zh-TW" : null;
  return plainly === own ? "none" : "words";
}

/** Where a phrase sits in the message text, for underlining it in place. */
export type PhraseSpan = {
  start: number;
  end: number;
  phrase: DetectedPhrase;
};

/**
 * Locate each detected phrase inside the message body.
 *
 * Case-insensitive, first occurrence only, and overlaps are dropped rather
 * than nested — §18 asks for a conversation that still looks like a
 * conversation, and two underlines fighting over the same words is the
 * opposite of subtle. A phrase the model paraphrased instead of quoting simply
 * will not match, and is left to the card alone.
 */
export function findPhraseSpans(
  body: string,
  phrases: DetectedPhrase[],
): PhraseSpan[] {
  const haystack = body.toLowerCase();
  const spans: PhraseSpan[] = [];

  for (const phrase of phrases) {
    const needle = phrase.phrase.trim().toLowerCase();
    if (!needle) continue;

    const start = haystack.indexOf(needle);
    if (start === -1) continue;

    const end = start + needle.length;
    const overlaps = spans.some(
      (existing) => start < existing.end && end > existing.start,
    );
    if (overlaps) continue;

    spans.push({ start, end, phrase });
  }

  return spans.sort((left, right) => left.start - right.start);
}
