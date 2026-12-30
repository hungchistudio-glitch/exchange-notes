import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import useSheetMotion from "@/components/foundation/overlays/useSheetMotion";

/* =========================================================
   Dark behind every window, in both looks (2026-12-30)

   In Yumi Cosmic black is the ink, and a pale one: a veil written
   `bg-black/35` came out as a light fog. Nine windows opened over one, and an
   imported photograph lay on a pale ground. The night's own veil comes with
   `useSheetMotion`; what lies on a picture stands in `.over-lens`. That the
   browser paints it is asked by the walk (tests/walk/flows.ts).
   ========================================================= */

const ROOT = process.cwd();

function Window() {
  const motion = useSheetMotion({ onClose: () => undefined });
  return (
    <>
      <div data-testid="veil" className={`bg-black/35 ${motion.backdropClassName}`} {...motion.backdropProps} />
      <div role="dialog" {...motion.panelProps}>A window</div>
    </>
  );
}

describe("what lies between a page and the window over it", () => {
  it("is the night's own for every window, without its asking", () => {
    render(<Window />);
    expect(screen.getByTestId("veil")).toHaveClass("cosmic-sheet-scrim");
  });

  it("is dark in Cosmic", () => {
    const css = readFileSync(join(ROOT, "app/cosmic.css"), "utf8");
    const rule = /\.cosmic-sheet-scrim \{\s*background-color: rgb\((\d+) (\d+) (\d+) \/ var\(--night-veil, ([\d.]+)\)\);/.exec(css);
    expect(rule, "the veil's rule in app/cosmic.css").not.toBeNull();
    const [red, green, blue, hides] = rule!.slice(1).map(Number);
    expect(Math.max(red, green, blue)).toBeLessThan(24);
    expect(hides).toBeGreaterThanOrEqual(0.6);
  });

  it("is never the page's black alone, which is pale in Cosmic", () => {
    const pale = ["app", "components"].flatMap((folder) => readdirSync(join(ROOT, folder), { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".tsx"))
      .flatMap((file) => {
        const text = readFileSync(join(ROOT, folder, file), "utf8");
        // Each run of classes, whole, that covers what is under it with that black.
        return [...text.matchAll(/(["`])((?:(?!\1)[^\n])*)\1/g)]
          .filter(([, , classes]) => /(^|\s)inset-0(\s|$)/.test(classes) && /(^|\s)bg-black(\/\S+)?(\s|$)/.test(classes))
          .filter(([, , classes]) => !/\bbackdropClassName\b/.test(classes) && !/(^|\s)over-lens(\s|$)/.test(classes))
          .map((found) => `${folder}/${file}:${text.slice(0, found.index).split("\n").length}`);
      }));
    expect(pale).toEqual([]);
  });
});
