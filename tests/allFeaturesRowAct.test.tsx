import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   A row in All features acts out where it goes before it goes
   (Chi, 2026-11-30: 點到哪個按鈕應該要有所反應). The page changes only
   after the act has had its moment; where nothing plays (Cosmic), at once.
   ========================================================= */

const router = vi.hoisted(() => ({ push: vi.fn() }));
const played = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/foundation/overlays/BottomSheet", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/lib/motion/keyActs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion/keyActs")>()),
  playRowAct: played,
}));

import AllFeaturesSheet from "@/components/foundation/navigation/AllFeaturesSheet";
import { ROW_ACT_MS } from "@/lib/motion/keyActs";
import english from "@/lib/i18n/en";

describe("All features rows", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    router.push.mockClear();
    played.mockClear();
    delete document.documentElement.dataset.interfaceMode;
  });
  afterEach(() => vi.useRealTimers());

  it("plays the row's act, then goes, then closes", () => {
    const onClose = vi.fn();
    render(<AllFeaturesSheet open onClose={onClose} />);

    const row = screen.getByRole("link", { name: english.navigation.vocabulary });
    fireEvent.pointerDown(row, { clientX: 40, clientY: 20 });
    fireEvent.click(row);

    expect(played).toHaveBeenCalledWith(row, "vocabulary", { x: 40, y: 20 });
    expect(router.push).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(ROW_ACT_MS);
    });
    expect(router.push).toHaveBeenCalledWith("/vocabulary");
    expect(onClose).toHaveBeenCalled();
  });

  it("acts in Cosmic too, then goes", () => {
    document.documentElement.dataset.interfaceMode = "yumi-cosmic";
    const onClose = vi.fn();
    render(<AllFeaturesSheet open onClose={onClose} />);

    fireEvent.click(screen.getByRole("link", { name: english.navigation.vocabulary }));

    expect(played).toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(ROW_ACT_MS);
    });
    expect(router.push).toHaveBeenCalledWith("/vocabulary");
  });

  it("goes at once with a modified click, for a new tab", () => {
    const onClose = vi.fn();
    render(<AllFeaturesSheet open onClose={onClose} />);

    fireEvent.click(screen.getByRole("link", { name: english.navigation.vocabulary }), { metaKey: true });

    expect(played).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
