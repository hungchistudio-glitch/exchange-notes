"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/* =========================================================
   Yumi's eye, moved by the compositor (2026-12-04)

   Chi, 2026-12-04: the library felt 卡卡的 on the iPhone, every look kept.
   A browser never hands an SVG child's animation to the GPU: Yumi's pupil,
   lids, iris, gleam and sweep moved inside the mark's one <svg>, so every
   frame of an idle page was a main-thread frame that restyled the SVG and
   painted the whole mark again, both blur filters and the body mask
   included, and the library's two hundred layers were committed with it.

   So a mark whose eye moves is drawn twice over, at the same place:
   `body`, the SVG without the moving parts, painted once; and `layers`,
   each moving part an HTML box of its own, which the compositor moves.
   The layers sit on a 400px stage in the mark's own units (one CSS px is
   one unit of the view box), scaled to the mark's size, so every class a
   screen passes keeps working as written: `translateY(-82px)` is still 82
   units, and a part's box is its old fill-box, so `transform-origin:
   center` is the same point.

   The scale is measured, so until then (the server's HTML, a test, a mark
   not yet laid out) the mark is drawn `whole`, exactly as before. It is
   measured by a resize observer, whose sizes come from the layout the
   browser makes anyway: read from the element in a layout effect, every
   mark forced a layout of the whole page in the middle of its arrival (the
   library's, 141 ms at a phone's speed). The frame or two drawn `whole`
   until then looks the same.
   ========================================================= */

/** The mark's view box is 400 units square. */
const UNITS = 400;

type Fit = { scale: number; x: number; y: number };

export default function MarkEyeLayers({
  className,
  whole,
  body,
  layers,
}: {
  className?: string;
  /** The mark with its eye, as before: until the size is known. */
  whole: ReactNode;
  /** The mark without its moving parts. */
  body: ReactNode;
  /** The moving parts, in view-box units. */
  layers: ReactNode;
}) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState<Fit | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver((entries) => {
      /* The content box the drawing fills, in layout sizes, not the box on
         screen: the mark is often inside a scaled or floating parent, and
         the stage scales with it anyway. */
      const box = entries[entries.length - 1]?.contentRect;
      if (!box) return;
      const side = Math.min(box.width, box.height);
      // Hidden (another mode's mark, display: none): keep the last fit.
      if (!(side > 0)) return;
      // The view box is centred in a box that is not square, as the SVG's
      // own preserveAspectRatio does; left and top are the padding.
      const next = {
        scale: side / UNITS,
        x: box.left + (box.width - side) / 2,
        y: box.top + (box.height - side) / 2,
      };
      setFit((last) =>
        last && last.scale === next.scale && last.x === next.x && last.y === next.y ? last : next,
      );
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={rootRef} className={className} data-yumi-mark="" style={{ position: "relative" }}>
      {fit ? body : whole}
      {fit ? (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: UNITS,
            height: UNITS,
            transformOrigin: "0 0",
            transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})`,
            pointerEvents: "none",
          }}
        >
          {layers}
        </span>
      ) : null}
    </span>
  );
}
