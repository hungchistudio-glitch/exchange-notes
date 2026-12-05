import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import en from "@/lib/i18n/en";

/* =========================================================
   Review with nothing to review (Chi, 2026-12-05)

   Pressed in Yumi's halo on a library with no words, Review used to fly to
   a page of zeros. Now Yumi answers in place — "feed me a word first" — and
   nothing navigates. With words, the key flies to the page as before.
   ========================================================= */

const flight = vi.hoisted(() => ({ flyIntoFeature: vi.fn() }));
vi.mock("@/lib/motion/featureFlight", () => ({ flyIntoFeature: flight.flyIntoFeature }));

const { default: YumiOrbitMenu } = await import("@/components/vocabulary/pet/YumiOrbitMenu");

function renderHalo(onReviewEmpty?: () => void) {
  const handlers = {
    onClose: vi.fn(),
    onReview: vi.fn(),
  };
  render(
    <YumiOrbitMenu
      phase="open"
      copy={en.vocabulary.mascot}
      surface="vocabulary"
      onClose={handlers.onClose}
      onLook={() => {}}
      onReview={handlers.onReview}
      onAddWord={() => {}}
      onCamera={() => {}}
      onSpeak={() => {}}
      onCollect={() => {}}
      onReviewEmpty={onReviewEmpty}
    />,
  );
  return handlers;
}

describe("Yumi's Review key", () => {
  it("is answered in place when there is nothing to review", () => {
    flight.flyIntoFeature.mockReset();
    const onReviewEmpty = vi.fn();
    const { onClose, onReview } = renderHalo(onReviewEmpty);

    fireEvent.click(screen.getByRole("button", { name: en.vocabulary.mascot.reviewActionLabel }));

    expect(onReviewEmpty).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onReview).not.toHaveBeenCalled();
    expect(flight.flyIntoFeature).not.toHaveBeenCalled();
  });

  it("flies to the review page once there are words", () => {
    flight.flyIntoFeature.mockReset();
    const { onReview } = renderHalo();

    fireEvent.click(screen.getByRole("button", { name: en.vocabulary.mascot.reviewActionLabel }));

    expect(flight.flyIntoFeature).toHaveBeenCalledWith(
      expect.objectContaining({ feature: "review", go: onReview, into: "page" }),
    );
  });

  it("opens the camera over the library rather than flying to a page", () => {
    flight.flyIntoFeature.mockReset();
    renderHalo();

    fireEvent.click(screen.getByRole("button", { name: en.vocabulary.mascot.cameraActionLabel }));

    expect(flight.flyIntoFeature).toHaveBeenCalledWith(
      expect.objectContaining({ feature: "camera", into: "sheet" }),
    );
  });
});
