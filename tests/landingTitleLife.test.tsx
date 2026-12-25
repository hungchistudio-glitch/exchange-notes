import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { rippleTitle } from "@/components/landing/heroRipple";
import { FocusWords } from "@/components/landing/sections/sectionLife";
import { SECTION_TITLE_WORDS, type SectionTitleKey } from "@/components/landing/sections/titleWords";
import type { InterfaceLanguage } from "@/lib/appPreferences";
import { getTranslations, type TranslationLanguage } from "@/lib/i18n";

/*
 * Every section's title alive as the first screen's (Chi, 2026-12-13:
 * 跟最上面一模一樣): its one word turns into the other languages, and a
 * finger stirs it like water.
 */

const TITLE_OF: Record<SectionTitleKey, (landing: NonNullable<ReturnType<typeof getTranslations>>["landing"]) => string> = {
  pets: (landing) => landing.pets.title,
  notes: (landing) => landing.notes.title,
  exchange: (landing) => landing.exchange.title,
  yumi: (landing) => landing.yumi.title,
  lens: (landing) => landing.lens.title,
  closing: (landing) => landing.closing.title,
};

const LANGUAGES = Object.keys(SECTION_TITLE_WORDS.notes) as InterfaceLanguage[];

describe("each section title's word", () => {
  it("is in all seven languages, and in its own title exactly once", () => {
    expect(LANGUAGES).toHaveLength(7);
    for (const key of Object.keys(SECTION_TITLE_WORDS) as SectionTitleKey[]) {
      for (const language of LANGUAGES) {
        const landing = getTranslations(language as TranslationLanguage)!.landing;
        const title = TITLE_OF[key](landing);
        const { word } = SECTION_TITLE_WORDS[key][language];
        expect(title.split(word).length - 1, `${key} in ${language}: "${word}" in "${title}"`).toBe(1);
      }
    }
  });

  it("is a whole word where the language puts spaces between its words", () => {
    // 말 in 말은 would be cut from its particle, and a line could break between them.
    for (const key of Object.keys(SECTION_TITLE_WORDS) as SectionTitleKey[]) {
      for (const language of ["english", "spanish", "french", "italian", "korean"] as InterfaceLanguage[]) {
        const title = TITLE_OF[key](getTranslations(language as TranslationLanguage)!.landing);
        const { word } = SECTION_TITLE_WORDS[key][language];
        const at = title.indexOf(word);
        const before = title[at - 1] ?? " ";
        const after = title[at + word.length] ?? " ";
        expect(/[\s«“"¿¡]/.test(before), `${key} in ${language}: before "${word}"`).toBe(true);
        expect(/[\s.,;:!?»”"]/.test(after), `${key} in ${language}: after "${word}"`).toBe(true);
      }
    }
  });

  it("stands in another title as itself, never as one word twice", () => {
    for (const key of Object.keys(SECTION_TITLE_WORDS) as SectionTitleKey[]) {
      const shown = LANGUAGES.map((language) => SECTION_TITLE_WORDS[key][language]).map((entry) => entry.guest ?? entry.word);
      // At least four others to turn to, from any language's title.
      expect(new Set(shown).size).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("a section title", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("keeps its word whole and marked, and the mark after it held to it", () => {
    const { container } = render(
      <h2>
        <FocusWords text="Save the sentence, not just the definition." word={{ text: "sentence", lang: "en" }} />
      </h2>,
    );
    const word = container.querySelector<HTMLElement>("[data-title-word]")!;
    expect(word.textContent).toBe("sentence");
    expect(word.dataset.ownWord).toBe("sentence");
    expect(word.lang).toBe("en");
    // The comma is its own unit, in one unbreakable run with the word.
    const run = word.parentElement!;
    expect(run.style.whiteSpace).toBe("nowrap");
    expect(Array.from(run.querySelectorAll("[data-focus-unit]"), (unit) => unit.textContent)).toEqual(["sentence", ","]);
    expect(container.querySelector(".sr-only")!.textContent).toBe("Save the sentence, not just the definition.");
  });

  it("has no word to turn where its title does not hold it", () => {
    const { container } = render(<FocusWords text="Choose your language" word={{ text: "sentence", lang: "en" }} />);
    expect(container.querySelector("[data-title-word]")).toBeNull();
  });

  it("ripples only once it has come in, and is joined again when still", async () => {
    document.body.innerHTML = `
      <h2>
        <span aria-hidden="true">
          <span><span data-focus-unit="">Save</span> </span>
          <span><span data-focus-unit="" data-title-word="">sentence</span></span>
        </span>
      </h2>`;
    const title = document.querySelector("h2")!;
    let arrived = false;
    const stop = rippleTitle(title, "[data-focus-unit]", { ready: () => arrived, rejoin: true });
    title.dispatchEvent(new MouseEvent("pointerdown", { clientX: 10, clientY: 10 }));
    expect(title.querySelectorAll("[data-ripple-letter]")).toHaveLength(0);
    arrived = true;
    title.dispatchEvent(new MouseEvent("pointerdown", { clientX: 10, clientY: 10 }));
    const [save, word] = Array.from(title.querySelectorAll<HTMLElement>("[data-focus-unit]"));
    expect(save.querySelectorAll("[data-ripple-letter]")).toHaveLength(4);
    expect(word.querySelectorAll("[data-ripple-letter]")).toHaveLength(0);
    stop();
    // Whole again: the watermark finds its words as it left them.
    expect(save.childNodes).toHaveLength(1);
    expect(save.textContent).toBe("Save");
    expect(title.querySelectorAll("[data-ripple-split]")).toHaveLength(0);
  });
});
