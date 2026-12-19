import { readFileSync } from "node:fs";
import { join } from "node:path";

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SaidWords } from "@/components/info/AboutLife";
import { HeroTitle, mayBreakBetween, titleUnits } from "@/components/landing/HeroJourney";
import { FocusWords } from "@/components/landing/sections/sectionLife";

/* =========================================================
   Chinese and Japanese titles may break between their characters
   (Chi's recording, 2026-12-09: 繁體中文及日文版排版有誤).

   The landing's titles are cut into characters, each an inline-block,
   with no space between them. WebKit (every iPhone browser) found no
   break there when measuring the narrowest a title could be. The first
   screen's one-column grid was widened to fit the whole title as one
   line, and the title, the intro, the Google key and the trial were cut
   off at the right edge. Held here: a <wbr> between characters wherever
   the script allows a break, none inside a Latin word or where the rules
   forbid one, and phone grids that never grow past the screen.
   ========================================================= */

const unit = (text: string, extra: Partial<ReturnType<typeof titleUnits>[number]> = {}) => ({ text, space: false, ...extra });

describe("where a Chinese or Japanese title may break", () => {
  it("breaks between characters", () => {
    expect(mayBreakBetween(unit("交"), unit("換"))).toBe(true);
    expect(mayBreakBetween(unit("話，"), unit("也"))).toBe(true);
    expect(mayBreakBetween(unit("を"), unit("交"))).toBe(true);
  });

  it("never after an opening mark, before a closing mark, small kana or a long-vowel mark", () => {
    expect(mayBreakBetween(unit("「"), unit("海"))).toBe(false);
    expect(mayBreakBetween(unit("海"), unit("」"))).toBe(false);
    expect(mayBreakBetween(unit("ち"), unit("ょ"))).toBe(false);
    expect(mayBreakBetween(unit("ノ"), unit("ー"))).toBe(false);
    expect(mayBreakBetween(unit("一句話", { word: true }), unit("，", { held: true }))).toBe(false);
  });

  it("never inside a Latin word set in the title, but beside one", () => {
    expect(mayBreakBetween(unit("Y"), unit("u"))).toBe(false);
    expect(mayBreakBetween(unit("是"), unit("Y"))).toBe(true);
    expect(mayBreakBetween(unit("i"), unit("陪"))).toBe(true);
  });

  it("leaves a spaced title to its spaces", () => {
    const units = titleUnits("Exchange a phrase. Discover another way of seeing.", "phrase");
    for (let index = 1; index < units.length; index += 1) {
      expect(mayBreakBetween(units[index - 1], units[index])).toBe(false);
    }
  });
});

describe("the titles carry their breaks", () => {
  it("in the first screen's title, Chinese and Japanese, and none in English", () => {
    const zh = render(<HeroTitle id="zh" title="交換一句話，也交換一種看世界的方式。" language="traditional-chinese" />);
    // Fourteen groups (交 換 一句話， 也 交 換 一 種 看 世 界 的 方 式。) and thirteen places between them.
    expect(zh.container.querySelectorAll("wbr")).toHaveLength(13);
    zh.unmount();
    const ja = render(<HeroTitle id="ja" title="ひとことを交換して、別の見方に出会う。" language="japanese" />);
    expect(ja.container.querySelectorAll("wbr").length).toBeGreaterThan(10);
    ja.unmount();
    const en = render(<HeroTitle id="en" title="Exchange a phrase. Discover another way of seeing." language="english" />);
    expect(en.container.querySelectorAll("wbr")).toHaveLength(0);
  });

  it("in the sections' headings and the About page's words", () => {
    const focus = render(<FocusWords text="你不必今天學會所有事情。" />);
    expect(focus.container.querySelectorAll("wbr").length).toBeGreaterThan(8);
    focus.unmount();
    // About's words break between Japanese phrases only (breakGroups, the
    // 2026-12-17 audit's 「っ」 at a line's start): ひとことを｜交換して、｜別の｜見方に｜出会う。
    const said = render(<SaidWords text="ひとことを交換して、別の見方に出会う。" mark="focus" />);
    expect(said.container.querySelectorAll("wbr")).toHaveLength(4);
    said.unmount();
    const small = render(<SaidWords text="探ってみましょう。" mark="say" />);
    expect(small.container.querySelectorAll("wbr")).toHaveLength(0);
  });
});

describe("the landing's phone grids", () => {
  it("never grow past the screen for a child that cannot break", () => {
    for (const file of ["components/landing/LandingPage.module.css", "components/landing/sections/LandingSections.module.css"]) {
      const css = readFileSync(join(process.cwd(), file), "utf8");
      // A plain 1fr track is as wide as its widest unbreakable child; minmax(0, 1fr) is not.
      expect(css, file).not.toMatch(/grid-template-columns:\s*1fr\s*;/);
    }
  });
});
