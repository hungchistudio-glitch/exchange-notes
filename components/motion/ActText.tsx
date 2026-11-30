/**
 * A key's words, one span a letter, for its act to move
 * (lib/motion/keyActs.ts). Read aloud as the whole word: the letters are
 * hidden from assistive technology and the text is said once.
 */
export default function ActText({ text }: { text: string }) {
  const letters = Array.from(text);
  return (
    <span className="inline-flex whitespace-pre">
      <span className="sr-only">{text}</span>
      {letters.map((letter, i) => (
        <span
          key={i}
          aria-hidden="true"
          data-act-letter=""
          className="inline-block will-change-auto"
        >
          {letter}
        </span>
      ))}
    </span>
  );
}
