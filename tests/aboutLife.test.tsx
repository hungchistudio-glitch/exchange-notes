import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SaidWords, WarnedText } from "@/components/info/AboutLife";
import en from "@/lib/i18n/info/en";
import es from "@/lib/i18n/info/es";
import fr from "@/lib/i18n/info/fr";
import italian from "@/lib/i18n/info/it";
import ja from "@/lib/i18n/info/ja";
import ko from "@/lib/i18n/info/ko";
import zh from "@/lib/i18n/info/zh-TW";

describe("the About page, told (Chi, 2026-12-01)", () => {
  it.each([["en", en], ["es", es], ["fr", fr], ["it", italian], ["ja", ja], ["ko", ko], ["zh-TW", zh]])(
    "underlines that the AI can be wrong, in %s",
    (_, copy) => {
      const { container } = render(<p><WarnedText text={copy.about.ai.body} /></p>);
      expect(container.querySelector("[data-wavy]")?.textContent).toBeTruthy();
      expect(container.textContent).toBe(copy.about.ai.body);
    },
  );

  it("says Yumi's greeting a word at a time, read whole", () => {
    const { container } = render(<p><SaidWords text={zh.about.greeting} mark="say" /></p>);
    expect(container.querySelector(".sr-only")?.textContent).toBe(zh.about.greeting);
    expect(container.querySelectorAll("[data-about-unit='say']").length).toBeGreaterThan(20);
  });
});
