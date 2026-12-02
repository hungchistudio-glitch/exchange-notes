/* =========================================================
   Borrowing React's own text for an animation

   The openings decode words and count numbers by writing to the text nodes
   React rendered, rather than replacing them (React keeps writing to those
   same nodes). Borrowing is only safe while React has not written in the
   meantime: the reader may answer a card, look up another word or the clock
   may turn a minute, and React then puts the new text into the very node
   being decoded. From that moment the node is React's again — the animation
   must not write over it, and must not hand back its old text when it ends.
   (CI caught a review's second card showing the first card's word.)
   ========================================================= */

export type BorrowedText = {
  /** What it said when borrowed. */
  readonly original: string;
  /** Writes, unless React has written since; false once it is React's again. */
  write(value: string): boolean;
  /** Puts the original back, only if what is there is still ours. */
  giveBack(): void;
};

export function borrowText(node: Text): BorrowedText {
  const original = node.nodeValue ?? "";
  let ours = original;
  let lost = false;
  return {
    original,
    write(value) {
      if (lost || node.nodeValue !== ours) {
        lost = true;
        return false;
      }
      node.nodeValue = value;
      ours = value;
      return true;
    },
    giveBack() {
      if (!lost && node.nodeValue === ours) node.nodeValue = original;
      lost = true;
    },
  };
}
