import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HeroPlainLine, HeroTitle, titleUnits } from "@/components/landing/HeroJourney";
import NotesPenArrival from "@/components/notes/NotesPenArrival";

describe("the first screen's journey (Chi, 2026-12-01)", () => {
  it("cuts a spaced title into words and keeps the phrase word whole", () => {
    const units = titleUnits("Exchange a phrase. Discover another way of seeing.", "phrase");
    expect(units.map((unit) => unit.text)).toEqual(["Exchange", "a", "phrase", ".", "Discover", "another", "way", "of", "seeing."]);
    expect(units.find((unit) => unit.word)?.text).toBe("phrase");
    // The full stop after the traded word is held to it, so no line starts with it.
    expect(units[3].held).toBe(true);
  });

  it("cuts a Chinese title by character, holding closing marks to what they close", () => {
    const units = titleUnits("交換一句話，也交換一種看世界的方式。", "一句話");
    expect(units[2]).toMatchObject({ text: "一句話", word: true });
    expect(units[3]).toMatchObject({ text: "，", held: true });
    expect(units.at(-1)?.text).toBe("式。");
    expect(units.map((unit) => unit.text).join("")).toBe("交換一句話，也交換一種看世界的方式。");
  });

  it("is read as one heading, whatever it is cut into", () => {
    render(<HeroTitle id="t" title="交換一句話，也交換一種看世界的方式。" language="traditional-chinese" />);
    expect(screen.getByRole("heading", { level: 1, name: "交換一句話，也交換一種看世界的方式。" })).toBeTruthy();
    const word = document.querySelector<HTMLElement>("[data-title-word]");
    expect(word?.textContent).toBe("一句話");
    expect(word?.lang).toBe("zh-Hant");
  });

  it("makes each word of the plain line a step that can light", () => {
    const { container } = render(<HeroPlainLine text="看到 → 留下 → 讀懂 → 分享" />);
    expect(Array.from(container.querySelectorAll("[data-journey-step]"), (step) => step.textContent)).toEqual(["看到", "留下", "讀懂", "分享"]);
    expect(container.querySelectorAll("[data-journey-arrow]")).toHaveLength(3);
    expect(screen.getByText("看到 → 留下 → 讀懂 → 分享")).toBeTruthy();
  });
});

describe("the notes page written as it arrives", () => {
  it("lets go of the page at once where it cannot animate, so nothing stays hidden", () => {
    const { container } = render(
      <NotesPenArrival ready>
        <h1>Notes</h1>
        <div data-pen-card="">
          <p data-pen-text="">一期一会</p>
        </div>
      </NotesPenArrival>,
    );
    const stage = container.firstElementChild as HTMLElement;
    expect(stage.hasAttribute("data-own-arrival")).toBe(true);
    expect(stage.hasAttribute("data-pen-stage")).toBe(false);
    expect(stage.hasAttribute("data-pen-cards")).toBe(false);
  });
});
