import { describe, expect, it } from "vitest";

import { ankiText, notesCsv, wordsCsv } from "@/lib/export/files";
import english from "@/lib/i18n/en";
import type { Note } from "@/lib/notes/repository";
import type { VocabularyItem } from "@/lib/types/app";

/* Chi, 2026-12-21: 匯出我的單字. */
const word = (over: Partial<VocabularyItem>) => ({
  id: "1", word: "海豚", translation: "dolphin", word_language: "zh-TW", translation_language: "en",
  texts: { "zh-TW": "海豚", en: "dolphin", ja: "イルカ" }, examples: {}, part_of_speech: "noun",
  example_sentence: "海豚,跳了", translated_example: 'It "jumped"', created_at: "2026-12-21T09:00:00Z", ...over,
}) as VocabularyItem;
const columns = english.settings.exportWords;

describe("the words a reader takes away", () => {
  it("is a CSV Excel reads, with the other languages after the pair", () => {
    const [head, row] = wordsCsv([word({})], columns.wordColumns, (code) => code).replace("\uFEFF", "").split("\r\n");
    expect(wordsCsv([word({})], columns.wordColumns, (code) => code).startsWith("\uFEFF")).toBe(true);
    expect(head).toBe("Word,Translation,Language,Translation language,Part of speech,Example,Example translation,Saved on,ja");
    expect(row).toBe('海豚,dolphin,zh-TW,en,noun,"海豚,跳了","It ""jumped""",2026-12-21,イルカ');
  });

  it("never hands a spreadsheet a formula", () => {
    const csv = wordsCsv([word({ word: "=HYPERLINK(1)", translation: "-ing" })], columns.wordColumns, (code) => code);
    expect(csv).toContain("'=HYPERLINK(1),'-ing");
  });

  it("is a file Anki reads without being asked anything", () => {
    const lines = ankiText([word({ word: "a<b\tc", translation: '"so"' })]).split("\n");
    expect(lines.slice(0, 4)).toEqual(["#separator:tab", "#html:true", "#deck:Exchange Notes", "#tags column:3"]);
    const fields = lines[4].split("\t");
    expect(fields).toHaveLength(3);
    expect(fields[0]).toBe("a&lt;b c");
    expect(fields[1].startsWith('"""so""')).toBe(true);
    expect(fields[2]).toBe("ExchangeNotes::zh-TW");
  });

  it("keeps a note's own words on one row", () => {
    const note = { originalText: "one\ntwo", originalLanguage: "en", personalMeaning: "", context: "", tags: ["a", "b"], sourceName: null, sourceUrl: null, createdAt: "2026-12-21T09:00:00Z" } as unknown as Note;
    expect(notesCsv([note], columns.noteColumns, (code) => code)).toContain('"one\ntwo",en,,,"a, b",,2026-12-21');
  });
});
