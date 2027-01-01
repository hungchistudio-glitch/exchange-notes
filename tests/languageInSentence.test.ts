import { describe, expect, it } from "vitest";

import { fill, fillLanguage } from "@/lib/i18n/format";
import { getLanguageName } from "@/lib/languages";
import es from "@/lib/i18n/es";
import fr from "@/lib/i18n/fr";
import it_ from "@/lib/i18n/it";
import en from "@/lib/i18n/en";

/*
 * The 2026-12-17 audit: "Du Anglais que vous avez entendu ?", "Pronunciación
 * en Inglés", "Del Inglese che hai sentito?". Spanish, French and Italian
 * write a language's name in lower case inside a sentence.
 */
describe("a language named inside a sentence", () => {
  it("is lower case in Spanish, French and Italian", () => {
    expect(fillLanguage(es.speakPage.eyebrow, getLanguageName("en", "spanish"), "spanish")).toBe("Pronunciación en inglés");
    expect(fillLanguage(fr.cosmic.omni.placeholderHeard, getLanguageName("en", "french"), "french")).toBe(
      "Quelque chose en anglais que vous avez entendu\u202f?",
    );
    expect(fillLanguage(it_.cosmic.omni.placeholderHeard, getLanguageName("en", "italian"), "italian")).toBe(
      "Qualcosa in inglese che hai sentito?",
    );
    expect(fillLanguage(es.lexicon.fieldPlaceholderLanguage, getLanguageName("zh-TW", "spanish"), "spanish")).toBe(
      "Palabra o frase en chino tradicional…",
    );
  });

  it("keeps its capital where it opens the sentence", () => {
    expect(fillLanguage(es.discover.subtitle, getLanguageName("en", "spanish"), "spanish")).toMatch(/^Inglés: /);
    expect(fillLanguage(fr.discover.subtitle, getLanguageName("ja", "french"), "french")).toMatch(/^Japonais\u202f: /);
  });

  it("keeps its capital in English", () => {
    expect(fillLanguage(en.speakPage.eyebrow, getLanguageName("fr", "english"), "english")).toContain("French");
  });

  it("fills the other placeholders too", () => {
    const filled = fillLanguage("{gender} voice in {language}, using {fallback}", "Inglés", "spanish", {
      gender: "female",
      fallback: "Mónica",
    });
    expect(filled).toBe("female voice in inglés, using Mónica");
  });

  it("no French or Italian sentence puts an article straight before the name", () => {
    const dictionaries = { fr, it: it_ };
    const offenders: string[] = [];
    const walk = (value: unknown, path: string) => {
      if (typeof value === "string") {
        if (/\b(du|des|del|dello|della|le|la|il|lo)\s+\{language\}/i.test(value)) offenders.push(`${path}: ${value}`);
        return;
      }
      if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value)) walk(child, `${path}.${key}`);
      }
    };
    for (const [name, dictionary] of Object.entries(dictionaries)) walk(dictionary, name);
    expect(offenders).toEqual([]);
  });
});

describe("a Korean particle", () => {
  it.each([
    ["{word}을(를) 추가", "곰", "곰을 추가"],
    ["{word}을(를) 추가", "여우", "여우를 추가"],
    ["‘{word}’이(가) 없어요", "물", "‘물’이 없어요"],
    ["{word}은(는) 이미 있어요", "사과", "사과는 이미 있어요"],
    ["{word}와(과) 예문", "책", "책과 예문"],
    ["{word}와(과) 예문", "나무", "나무와 예문"],
    ["{word}(으)로 나와요", "한국어", "한국어로 나와요"],
    ["{word}(으)로 저장됨", "연필", "연필로 저장됨"],
    ["{word}(으)로 저장됨", "집", "집으로 저장됨"],
    ["{word}은(는) 3보다", "7", "7은 3보다"],
    ["{word}이(가) 있어요", "2", "2가 있어요"],
  ])("%s with %s", (template, word, said) => {
    expect(fill(template, { word })).toBe(said);
  });

  it("keeps both after a word whose sound cannot be read off it", () => {
    expect(fill("{word}을(를) 추가", { word: "bella" })).toBe("bella을(를) 추가");
    expect(fill("{word}을(를) 추가", {})).toBe("{word}을(를) 추가");
  });
});
