import { LANGUAGE_CODES, type LanguageCode } from "@/lib/languages";
import type { Note } from "@/lib/notes/repository";
import type { VocabularyItem } from "@/lib/types/app";

/* =========================================================
   A reader's words and notes, as files (Chi, 2026-12-21: 匯出我的單字)

   Two shapes. CSV is for a spreadsheet: every field, a header in the
   reader's interface language, and a byte-order mark, without which Excel
   reads Chinese as Latin-1. The other is Anki's plain text: front, back and
   tags, with the header lines Anki reads for itself (Anki 2.1.54 and later),
   so importing asks nothing.
   ========================================================= */

export type WordColumns = {
  word: string;
  translation: string;
  language: string;
  translationLanguage: string;
  partOfSpeech: string;
  example: string;
  translatedExample: string;
  saved: string;
};

export type NoteColumns = {
  note: string;
  language: string;
  meaning: string;
  context: string;
  tags: string;
  source: string;
  saved: string;
};

/**
 * One CSV cell. A spreadsheet runs a cell that begins with one of these as a
 * formula, and a word may have come from someone else's card, so it is
 * written as text.
 */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function csv(rows: string[][]): string {
  return `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}

const day = (iso: string) => iso.slice(0, 10);

/** Both sides of a word, then any other language it is known in. */
export function wordsCsv(items: VocabularyItem[], columns: WordColumns, languageName: (code: LanguageCode) => string): string {
  const others = LANGUAGE_CODES.filter((code) =>
    items.some((item) => code !== item.word_language && code !== item.translation_language && item.texts?.[code]?.trim()),
  );
  return csv([
    [
      columns.word, columns.translation, columns.language, columns.translationLanguage, columns.partOfSpeech,
      columns.example, columns.translatedExample, columns.saved, ...others.map(languageName),
    ],
    ...items.map((item) => [
      item.word, item.translation, languageName(item.word_language), languageName(item.translation_language),
      item.part_of_speech ?? "", item.example_sentence ?? "", item.translated_example ?? "", day(item.created_at),
      ...others.map((code) =>
        code === item.word_language || code === item.translation_language ? "" : item.texts?.[code]?.trim() ?? ""),
    ]),
  ]);
}

export function notesCsv(notes: Note[], columns: NoteColumns, languageName: (code: LanguageCode) => string): string {
  return csv([
    [columns.note, columns.language, columns.meaning, columns.context, columns.tags, columns.source, columns.saved],
    ...notes.map((note) => [
      note.originalText, languageName(note.originalLanguage), note.personalMeaning, note.context,
      note.tags.join(", "), [note.sourceName, note.sourceUrl].filter(Boolean).join(" "), day(note.createdAt),
    ]),
  ]);
}

const html = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\t/g, " ").replace(/\r?\n/g, "<br>").trim();

/** Front: the word. Back: what it means, and the example with its translation. Tag: the word's language. */
export function ankiText(items: VocabularyItem[]): string {
  const lines = items.map((item) => {
    const example = [item.example_sentence, item.translated_example].filter((text): text is string => !!text?.trim()).map(html);
    const back = [html(item.translation), ...(example.length ? ["", ...example] : [])].join("<br>");
    /* A field that opens with a quote is read as a quoted one. */
    const field = (text: string) => (text.startsWith('"') ? `"${text.replace(/"/g, '""')}"` : text);
    return [field(html(item.word)), field(back), `ExchangeNotes::${item.word_language}`].join("\t");
  });
  return ["#separator:tab", "#html:true", "#deck:Exchange Notes", "#tags column:3", ...lines, ""].join("\n");
}
