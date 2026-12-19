import { describe, expect, it } from "vitest";

import { fillLanguage } from "@/lib/i18n/format";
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
