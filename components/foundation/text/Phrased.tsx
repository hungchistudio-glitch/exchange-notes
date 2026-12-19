import { Fragment } from "react";

import { phrasesOf } from "@/lib/i18n/phrases";

/**
 * Japanese or Chinese text that breaks only between its phrases
 * (`lib/i18n/phrases.ts`): 「毎日の｜ニュース」, never 「毎日のニュー｜ス」.
 * Other text is returned as it is. The phrases are joined by <wbr>, and
 * `.phrased` (app/globals.css) keeps each one whole unless it alone is wider
 * than the line. The text content is unchanged, so a title's decode and a
 * screen reader read the same words.
 */
export default function Phrased({ text }: { text: string }) {
  const pieces = phrasesOf(text);
  if (pieces.length < 2) return <>{text}</>;
  return (
    <span className="phrased">
      {pieces.map((piece, index) => (
        <Fragment key={index}>
          {index > 0 ? <wbr /> : null}
          {piece}
        </Fragment>
      ))}
    </span>
  );
}
