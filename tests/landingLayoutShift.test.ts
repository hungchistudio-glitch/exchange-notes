import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * The landing's title canvases are placed on their word by a transform. Set by
 * left and top, the print's screen-sized canvas jumping onto the card's word
 * counted as a layout shift of the whole screen: CLS 1.0 on every visit
 * (measured on production, 2026-12-09).
 */
describe("the landing's title canvases never shift the layout", () => {
  for (const file of ["components/landing/heroPrint.ts", "components/landing/heroMaterial.ts"]) {
    it(`${file} moves its canvas by transform`, () => {
      const source = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      expect(source).not.toMatch(/canvas\.style\.(left|top)\s*=/);
      expect(source).not.toMatch(/\b(left|top):\s*`\$\{/);
      expect(source).toMatch(/transform:?\s*=?\s*`translate\(/);
    });
  }
});
