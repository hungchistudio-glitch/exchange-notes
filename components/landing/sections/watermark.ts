/* =========================================================
   The landing's words, shown like a watermark as they are scrolled to
   (Chi, 2026-12-07: 往下滑還有很多內容，畫下去時，文字應該像水印般顯現;
   she chose all four ways, on the headings and the paragraphs, following
   the scroll both ways)

   Each heading, eyebrow and paragraph below the first screen marked
   `data-watermark="a|b|c|d"` is drawn from one number, `--wm`, 0 (a
   watermark) to 1 (ink), by where it stands on the screen: it comes up
   to ink as it rises to the reading height, and goes back to a watermark
   if the page is scrolled back. A heading's words ([data-focus-unit])
   each have their own, so its lower line is still coming as its upper
   one is whole. The look of each is in app/arrivals.css:

   - a 對光浮水印 (the film's opening, Yumi): pressed into the paper, the
     paper's own colour with only its emboss; held to the light, the
     letters lighter than the paper, an ice-blue glow through them; then
     the ink comes into the watermark.
   - b 字從水下浮出 (the trial, the lens): under water, sea blue and
     swaying, a little low; at the surface, a narrow band two thirds down
     the screen, it comes up dry, a sea-glass line glinting under it.
   - c 宣紙水痕暈墨 (留下, the closing): first the letter's water stain, a
     faint fill with a cobalt rim as a drying stain has; then the ink
     soaks in, bled at first and tightening.
   - d 鈔票細線浮水印 (交換, an exchange like a banknote's): drawn in fine
     lines, as a note's guilloche is; the lines thicken until they meet
     into the letter, from cobalt to ink.

   What a piece's ink is, is read from it once (`--wm-ink`), so every
   colour in the page keeps its own; once whole (`data-wm-done`) nothing
   of this is applied. Only the pieces near the screen are read, on a
   scroll, in one frame: all their places first, then their numbers. Each
   new number paints its letters again, so a page flicked past moves them in
   a few large steps rather than many small ones (`stepAt`; Chi, 2026-12-15:
   很卡), and the last is put right once it rests.
   Reduced motion and forced colours: none of it (SectionsLife, the CSS).
   ========================================================= */

export type WatermarkStyle = "a" | "b" | "c" | "d";

/**
 * Where on the screen (a share of its height, from the top) a piece's
 * middle is when it starts to come up, and when it is whole. b's is the
 * water's surface: narrow.
 */
export const WATERMARK_BAND: Record<WatermarkStyle, { from: number; to: number }> = {
  a: { from: 0.94, to: 0.56 },
  b: { from: 0.8, to: 0.64 },
  c: { from: 0.94, to: 0.56 },
  d: { from: 0.94, to: 0.54 },
};

export function isWatermarkStyle(value: string | null | undefined): value is WatermarkStyle {
  return value === "a" || value === "b" || value === "c" || value === "d";
}

/** How far (0 a watermark, 1 ink) a piece whose middle is `middle` px from the screen's top has come, on a screen `viewport` px high. */
export function watermarkProgress(middle: number, viewport: number, style: WatermarkStyle): number {
  const { from, to } = WATERMARK_BAND[style];
  const span = (from - to) * viewport;
  if (!(span > 0)) return 1;
  const t = Math.max(0, Math.min(1, (from * viewport - middle) / span));
  return t * t * (3 - 2 * t);
}

/** Whether a colour (as getComputedStyle gives it) is light: its ground is then dark. */
export function isLightInk(colour: string): boolean {
  const parts = colour.match(/[\d.]+/g)?.map(Number);
  if (!parts || parts.length < 3) return false;
  const [r, g, b] = parts;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150;
}

/** How far a number must move to be drawn again, at `speed` px a ms: what nobody could see at that speed is not painted. */
export function stepAt(speed: number): number {
  return speed > 1 ? 0.16 : speed > 0.4 ? 0.06 : 0.01;
}
/** This long without a scroll and the page is at rest. */
const REST_MS = 120;

type Piece = { el: HTMLElement; style: WatermarkStyle; shown: number };

/** The pieces under `root`: each marked element, or each of its words where it has them. */
export function watermarkPieces(root: ParentNode): Piece[] {
  const pieces: Piece[] = [];
  for (const marked of Array.from(root.querySelectorAll<HTMLElement>("[data-watermark]"))) {
    const style = marked.getAttribute("data-watermark");
    if (!isWatermarkStyle(style)) continue;
    const words = Array.from(marked.querySelectorAll<HTMLElement>("[data-focus-unit]"));
    for (const el of words.length ? words : [marked]) pieces.push({ el, style, shown: -1 });
  }
  return pieces;
}

/** Draws the marked words under `root` as watermarks that come up to ink as they are scrolled to. Returns a stop. */
export function startWatermarks(root: ParentNode, view: Window = window): () => void {
  const pieces = watermarkPieces(root);
  if (!pieces.length) return () => {};
  const doc = view.document;

  // Every ink read before any is changed, so the page's style is worked out once.
  const inks = pieces.map((piece) => view.getComputedStyle(piece.el).color);
  pieces.forEach((piece, i) => {
    const ink = inks[i];
    piece.el.style.setProperty("--wm-ink", ink);
    piece.el.setAttribute("data-wm-piece", "");
    piece.el.setAttribute("data-wm-style", piece.style);
    if (isLightInk(ink)) piece.el.setAttribute("data-wm-ground", "dark");
  });

  const write = (piece: Piece, value: number, step = 0.002) => {
    if (value === piece.shown) return;
    if (Math.abs(value - piece.shown) < step && value !== 1 && value !== 0) return;
    piece.shown = value;
    const el = piece.el;
    if (value >= 0.999) {
      el.setAttribute("data-wm-done", "");
      el.style.removeProperty("--wm");
    } else {
      el.removeAttribute("data-wm-done");
      el.style.setProperty("--wm", value.toFixed(3));
    }
    // Only what is under the water sways.
    if (piece.style === "b" && value > 0.002 && value < 0.998) el.setAttribute("data-wm-under", "");
    else el.removeAttribute("data-wm-under");
  };

  // Which pieces are near the screen: only those are read on a scroll.
  const near = new Set<Piece>();
  const byEl = new Map(pieces.map((piece) => [piece.el, piece] as const));
  let frame = 0;
  let rest = 0;
  let last = { at: view.scrollY, now: 0 };

  const update = () => {
    frame = 0;
    const now = view.performance.now(), at = view.scrollY;
    const speed = now - last.now < REST_MS ? Math.abs(at - last.at) / Math.max(1, now - last.now) : 0;
    last = { at, now };
    const step = stepAt(speed);
    view.clearTimeout(rest);
    // Put right once it rests, after the last scroll has come and gone.
    if (speed > 0) rest = view.setTimeout(schedule, REST_MS);
    const viewport = view.innerHeight || doc.documentElement.clientHeight || 1;
    const list = near.size ? Array.from(near) : [];
    // All the places first, then the numbers, so the page is laid out once.
    const middles = list.map((piece) => {
      const box = piece.el.getBoundingClientRect();
      return box.top + box.height / 2;
    });
    list.forEach((piece, i) => write(piece, watermarkProgress(middles[i], viewport, piece.style), step));
  };
  const schedule = () => {
    if (!frame) frame = view.requestAnimationFrame(update);
  };

  // Every piece's first state, read once.
  {
    const viewport = view.innerHeight || 1;
    const middles = pieces.map((piece) => {
      const box = piece.el.getBoundingClientRect();
      return box.top + box.height / 2;
    });
    pieces.forEach((piece, i) => write(piece, watermarkProgress(middles[i], viewport, piece.style)));
  }

  let watch: IntersectionObserver | null = null;
  const Observer = (view as Window & { IntersectionObserver?: typeof IntersectionObserver }).IntersectionObserver;
  if (typeof Observer === "function") {
    const seen = new Observer(
      (entries: IntersectionObserverEntry[]) => {
        for (const entry of entries) {
          const piece = byEl.get(entry.target as HTMLElement);
          if (!piece) continue;
          if (entry.isIntersecting) near.add(piece);
          else {
            near.delete(piece);
            // Gone off the screen: settled where it went (whole above, a watermark below).
            write(piece, entry.boundingClientRect.top < 0 ? 1 : 0);
          }
        }
        schedule();
      },
      { rootMargin: "25% 0px 25% 0px" },
    );
    for (const piece of pieces) seen.observe(piece.el);
    watch = seen;
  } else {
    for (const piece of pieces) near.add(piece);
  }

  view.addEventListener("scroll", schedule, { passive: true });
  view.addEventListener("resize", schedule);

  return () => {
    watch?.disconnect();
    view.removeEventListener("scroll", schedule);
    view.removeEventListener("resize", schedule);
    if (frame) view.cancelAnimationFrame(frame);
    view.clearTimeout(rest);
    for (const piece of pieces) {
      const el = piece.el;
      el.style.removeProperty("--wm");
      el.style.removeProperty("--wm-ink");
      for (const name of ["data-wm-piece", "data-wm-style", "data-wm-ground", "data-wm-done", "data-wm-under"]) el.removeAttribute(name);
    }
  };
}
