import { render } from "@testing-library/react";
import { useRef } from "react";
import { expect, it, vi } from "vitest";

import YumiRingOverlay from "@/components/home/yumi/YumiRingOverlay";

vi.mock("@/lib/yumi3d/scene", () => ({ createYumiScene: vi.fn(() => new Promise(() => {})) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/contexts/LexiconSearchContext", () => ({ useLexiconSearchSheet: () => ({ openSearch: vi.fn() }) }));

function Home() {
  const stageRef = useRef<HTMLDivElement>(null);
  return (
    <div ref={stageRef}>
      <YumiRingOverlay
        stageRef={stageRef}
        meta={{ greeting: "Buenas noches", place: "Ciudad de México", date: "mar, 29 dic", time: "19:07" }}
      ><div data-yumi-figure="" /></YumiRingOverlay>
    </div>
  );
}

/* Each letter is a box of its own, and a line may break between any two boxes:
   on an iPhone the place ended "Méxic", with an "o" under it (2026-12-29). */
it("greets by name of a place that is never cut in the middle of a word", () => {
  render(<Home />);
  const written = document.querySelector("[data-home-when]")!.previousElementSibling!.querySelector("[aria-hidden]")!;
  const [buenas, noches, dot, place] = [...written.children];

  expect([buenas, noches, dot].map((each) => each.textContent)).toEqual(["Buenas ", "noches", "·"]);
  // The place is one box, which goes to the next line whole, and each of its words is another.
  expect([...place.children].map((each) => each.textContent)).toEqual(["Ciudad ", "de ", "México"]);
  for (const word of [buenas, noches, ...place.children]) expect(word.className).toMatch(/inkWord/);

  // Still written letter after letter, on through the words.
  const letters = [...written.querySelectorAll<HTMLElement>('[class*="inkGlyph"]')];
  expect(letters.map((each) => each.textContent).join("")).toBe("Buenas noches·Ciudad de México");
  const waits = letters.map((each) => parseFloat(each.style.getPropertyValue("--ink-delay")));
  expect(waits).toEqual([...waits].sort((a, b) => a - b));
  expect(waits[0]).toBe(220);
});
