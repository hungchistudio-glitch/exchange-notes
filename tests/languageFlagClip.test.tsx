import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import LanguageFlag from "@/components/language/LanguageFlag";

/* The library drew nine American flags with one clip id between them
   (flag-clip-US ×9, 2026-12-09); a url(#…) finds the first. */
describe("LanguageFlag", () => {
  it("gives every flag its own clip", () => {
    const { container } = render(
      <>
        <LanguageFlag region="US" />
        <LanguageFlag region="US" />
      </>,
    );
    const clips = Array.from(container.querySelectorAll("clipPath")).map((clip) => clip.id);
    expect(clips).toHaveLength(2);
    expect(new Set(clips).size).toBe(2);
    for (const id of clips) {
      expect(id).toMatch(/^flag-clip-US-[A-Za-z0-9_-]+$/);
      expect(container.querySelector(`[clip-path="url(#${id})"]`)).not.toBeNull();
    }
  });
});
