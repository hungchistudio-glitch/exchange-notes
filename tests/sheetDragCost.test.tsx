import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import BottomSheet from "@/components/foundation/overlays/BottomSheet";
import useSheetMotion from "@/components/foundation/overlays/useSheetMotion";

/*
 * What a drag costs.
 *
 * The sheet's position under the finger used to be React state, set on every
 * pointermove. A finger on a phone produces those at up to 120Hz, so dragging
 * a sheet re-rendered everything inside it a hundred-odd times a second — for
 * a settings sheet, every choice card; for the vocabulary detail, the whole
 * card — to move one element by a few pixels.
 *
 * It is the panel's own transform, written straight onto the node. Not a
 * custom property either (2026-11-21): one is inherited, so writing it on the
 * panel restyled every element inside the sheet on every pointermove. This
 * holds both: the contents render once for the gesture, the transform still
 * follows the finger, and no variable is set on the panel to carry it.
 */

/*
 * jsdom implements none of the pointer-capture API, and the sheet takes the
 * capture as the first thing it does on pointerdown — so without these the
 * drag never starts and this file would pass by testing nothing.
 */
beforeAll(() => {
  Object.assign(HTMLElement.prototype, {
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
    hasPointerCapture: () => true,
  });
});

function Counted({ onRender }: { onRender: () => void }) {
  onRender();
  return <p>Sheet contents</p>;
}

function Harness({ onRender }: { onRender: () => void }) {
  return (
    <BottomSheet open onClose={() => undefined} title="Daily goal">
      <Counted onRender={onRender} />
    </BottomSheet>
  );
}

function drag(handle: HTMLElement, from: number, to: number) {
  fireEvent.pointerDown(handle, { pointerId: 1, clientY: from, isPrimary: true });

  for (let y = from; y <= to; y += 8) {
    fireEvent.pointerMove(handle, { pointerId: 1, clientY: y });
  }
}

describe("dragging a sheet", () => {
  it("moves the panel without re-rendering what is inside it", () => {
    const onRender = vi.fn();
    render(<Harness onRender={onRender} />);

    const panel = screen.getByRole("dialog");
    const handle = screen.getByText("Daily goal").closest("header")!;

    const beforeDrag = onRender.mock.calls.length;
    drag(handle, 100, 220);

    /*
     * One render for the gesture at most: `dragging` flips to true, and that
     * is a real state change several things read. The sixteen pointermoves
     * in between contribute nothing.
     */
    expect(onRender.mock.calls.length - beforeDrag).toBeLessThanOrEqual(1);

    // And the panel actually followed the finger, on its own transform.
    const moved = /translate3d\(0(?:px)?, (-?[\d.]+)px, 0(?:px)?\)/.exec(panel.style.transform);
    expect(moved).not.toBeNull();
    expect(Number.parseFloat(moved![1])).toBeGreaterThan(0);
    // Nothing inherited carries the drag.
    expect(panel.style.getPropertyValue("--sheet-drag-y")).toBe("");
  });

  it("puts the panel back where the stylesheet wants it when the finger lifts", () => {
    render(<Harness onRender={() => undefined} />);

    const panel = screen.getByRole("dialog");
    const handle = screen.getByText("Daily goal").closest("header")!;

    drag(handle, 100, 140);
    expect(panel.style.transform).not.toBe("");

    fireEvent.pointerUp(handle, { pointerId: 1, clientY: 140 });

    // Cleared rather than set to zero: the resting value is the stylesheet's.
    expect(panel.style.transform).toBe("");
  });
});

/*
 * A window that belongs to the screen it opened over, as the conversation's
 * "delete?" does. That screen is drawn again as the drag begins, with a new
 * `onClose`, and the finger's listeners were replaced while it was down: every
 * other pull did nothing, and the sheet stayed "dragging" after it.
 */
function Room() {
  const motion = useSheetMotion({ onClose: () => undefined });
  return (
    <>
      <div data-testid="veil" className={motion.backdropClassName} {...motion.backdropProps} />
      <div role="dialog" {...motion.panelProps}>Delete one message?</div>
    </>
  );
}

describe("a finger on a window that is part of its screen", () => {
  it("is followed from the first pull, and let go of", () => {
    render(<Room />);
    const [panel, veil] = [screen.getByRole("dialog"), screen.getByTestId("veil")];
    const at = (clientY: number) => ({ touches: [{ clientX: 195, clientY }] });

    for (const pull of ["first", "second", "third"]) {
      fireEvent.touchStart(panel, at(500));
      for (let y = 510; y <= 560; y += 10) fireEvent.touchMove(panel, at(y));
      expect(panel.style.transform, `${pull} pull`).toBe("translate3d(0, 50px, 0)");
      expect(Number(veil.style.getPropertyValue("--sheet-drag-progress"))).toBeGreaterThan(0);

      // Back up, and off the glass where it began.
      for (let y = 550; y >= 510; y -= 10) fireEvent.touchMove(panel, at(y));
      fireEvent.touchEnd(panel, { touches: [] });
      expect(panel).toHaveAttribute("data-dragging", "false");
      expect(panel.style.transform).toBe("");
    }
  });
});
