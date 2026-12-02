import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ReviewOpening from "@/components/review/ReviewOpening";

function Session({ total = 12 }: { total?: number }) {
  const cardRef = useRef<HTMLDivElement>(null);
  return (
    <main>
      <p data-review-count="">
        {1} / {total}
      </p>
      <div ref={cardRef} data-testid="card">
        <p data-review-word="">蝴蝶</p>
      </div>
      <ReviewOpening cardRef={cardRef} total={total} cosmic={false} />
    </main>
  );
}

describe("a review beginning", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lays the deck under the card and leaves the page as it was once it ends", () => {
    const view = render(<Session />);
    const card = view.getByTestId("card");
    const deck = () => card.parentElement!.querySelector(":scope > div[aria-hidden]");
    // The deck lies beside the card, under it.
    expect(deck()).not.toBeNull();
    expect(card.style.zIndex).toBe("1");
    window.dispatchEvent(new Event("pointerdown"));
    expect(deck()).toBeNull();
    expect(card.style.zIndex).toBe("");
    expect(view.getByText("蝴蝶")).toBeTruthy();
    expect(view.getByText(/12/)).toBeTruthy();
  }, 20_000);

  it("draws nothing for a reader who asked for less motion", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} }));
    const view = render(<Session />);
    expect(view.getByTestId("card").parentElement!.querySelector(":scope > div[aria-hidden]")).toBeNull();
    expect((document.querySelector("[data-review-opening]") as HTMLElement).style.display).toBe("none");
  });
});
