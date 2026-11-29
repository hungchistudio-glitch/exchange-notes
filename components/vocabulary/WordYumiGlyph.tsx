/**
 * Word Yumi's mark: her three parts in line, the U of the shell (a C open to
 * the right, as she is), the I of the rod and the O of her eye, drawn to her
 * proportions (lib/yumi3d/anatomy.ts: shell 1.6, eye 0.6, the opening ±37.5°).
 * Plain SVG: the homes' entries build no renderer.
 *
 * The parts carry data-part so a press can move them on their own (each
 * home's stylesheet decides how).
 */
export default function WordYumiGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path data-part="U" d="M18.35 7.13A8 8 0 1 0 18.35 16.87" />
      <path data-part="I" d="M4 12H9.4" />
      <circle data-part="O" cx="12.5" cy="12" r="3" />
    </svg>
  );
}
