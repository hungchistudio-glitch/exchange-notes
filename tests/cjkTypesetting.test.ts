import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Chinese and Japanese typesetting rules in app/globals.css (Chi, 2026-12-09:
 * 徹底檢查其他頁面的日文和繁中排版). Each one was measured in Chrome and in
 * desktop Safari before it was written; these hold them in place.
 */
const globals = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");

/** The declarations of the rule whose selector list is exactly `selector`. */
function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/,\s*/g, ",\\s*");
  const match = globals.match(new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`, "m"));
  if (!match) throw new Error(`No rule for ${selector} in app/globals.css`);
  return match[1];
}

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return cssFiles(path);
    return path.endsWith(".css") ? [path] : [];
  });
}

describe("Chinese and Japanese typesetting", () => {
  it("never starts a Japanese line with a small kana or ー", () => {
    // Both engines allow it by default: 325 lines out of 325 in the probe.
    expect(ruleBody(":lang(ja)")).toMatch(/line-break:\s*strict\s*;/);
  });

  it("leaves no character alone on a paragraph's last line", () => {
    const body = ruleBody("html:lang(zh), html:lang(ja)");
    // The longhand: the shorthand would also set text-wrap-mode and undo
    // every white-space: nowrap below it.
    expect(body).toMatch(/text-wrap-style:\s*pretty\s*;/);
    expect(body).not.toMatch(/(^|[^-])text-wrap:/);
  });

  it("never slants a Chinese or Japanese character", () => {
    expect(ruleBody(":lang(zh), :lang(ja)")).toMatch(/font-synthesis-style:\s*none\s*;/);
  });

  it("draws the Latin in a line, and its ’, in the Latin face", () => {
    // Noto Sans TC's own ’ is a whole character wide: "Let’ s begin".
    const stacks = [...globals.matchAll(/--font-(sans|serif|cjk):\s*([^;]+);/g)];
    expect(stacks.map(([, name]) => name).sort()).toEqual(["cjk", "sans", "serif"]);
    for (const [, name, stack] of stacks) expect(stack, name).toMatch(/^var\(--font-latin-face\), var\(--cjk-sans\)$/);
  });

  it("is not undone by another stylesheet", () => {
    const files = [...cssFiles(join(process.cwd(), "app")), ...cssFiles(join(process.cwd(), "components"))];
    for (const file of files) {
      const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(css, file).not.toMatch(/line-break:\s*(normal|loose|anywhere)/);
      expect(css, file).not.toMatch(/font-synthesis(-style)?:\s*[^;]*\bstyle\b/);
    }
  });
});
