import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FocusWords, scramble } from "@/components/landing/sections/sectionLife";

describe("the landing's sections, alive (Chi, 2026-12-01)", () => {
  it("cuts a heading into words that come into focus, read whole", () => {
    const { container } = render(
      <h2>
        <FocusWords text="You do not have to learn everything today." second="Keep one word worth finding again." />
      </h2>,
    );
    expect(screen.getByRole("heading", { name: "You do not have to learn everything today. Keep one word worth finding again." })).toBeTruthy();
    expect(container.querySelectorAll("[data-focus-unit]")).toHaveLength(14);
  });

  it("scrambles only what is not yet revealed, keeping spaces and punctuation", () => {
    const text = "Por fin encontré la palabra.";
    expect(scramble(text, 1)).toBe(text);
    const half = scramble(text, 0.5);
    expect(Array.from(half)).toHaveLength(Array.from(text).length);
    expect(half.slice(0, 7)).toBe(text.slice(0, 7));
    expect(half.endsWith(".")).toBe(true);
    expect(half.split(" ")).toHaveLength(text.split(" ").length);
    // Chinese stays Chinese while it decodes.
    expect(scramble("苦樂參半", 0)).toMatch(/^[一-鿿]{4}$/);
  });
});
