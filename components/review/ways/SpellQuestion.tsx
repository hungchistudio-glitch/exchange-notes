"use client";

import { useEffect, useReducer, useRef, type CSSProperties } from "react";
import { flushSync } from "react-dom";

import useTranslation from "@/hooks/i18n/useTranslation";
import { getLanguage } from "@/lib/languages";
import { canAnimate } from "@/lib/motion/canAnimate";
import type { ReviewWord } from "@/lib/review/getTodaysReview";
import type { Answered, SentencePart } from "@/lib/review/question";
import type { Spelling } from "@/lib/review/spelling";
import { interfaceSounds } from "@/lib/sound/interfaceSounds";
import { insertValues } from "@/lib/utils";

import useUnderThumb from "./useUnderThumb";
import styles from "./ReviewWays.module.css";

/* =========================================================
   A word put together out of capsules, on its own or into its sentence

   A tap sends a capsule to the next empty place; a tap on a place sends it
   back. Filled wrong, the ones that are where they belong stay and the rest
   go back, so each try is shorter than the one before: it is being learned,
   not marked. On a keyboard the letters are simply typed.
   ========================================================= */

const RIGHT_MS = 720;
const WRONG_MS = 460;

type State = {
  /** Which capsule is in each place, or null. */
  placed: (number | null)[];
  misses: number;
  said: "open" | "wrong" | "right";
};
type Move = { put: number } | { back: number } | { sweep: readonly boolean[] };

function moved(pieces: readonly string[], tiles: readonly string[]) {
  return (state: State, move: Move): State => {
    if ("sweep" in move) return { ...state, said: "open", misses: state.misses + 1, placed: state.placed.map((tile, at) => (move.sweep[at] ? tile : null)) };
    if (state.said !== "open") return state;
    if ("back" in move) return { ...state, placed: state.placed.map((tile, at) => (at === move.back ? null : tile)) };
    const free = state.placed.indexOf(null);
    if (free < 0 || state.placed.includes(move.put)) return state;
    const placed = state.placed.map((tile, at) => (at === free ? move.put : tile));
    if (placed.includes(null)) return { ...state, placed };
    return { ...state, placed, said: placed.every((tile, at) => tiles[tile!] === pieces[at]) ? "right" : "wrong" };
  };
}

/** From where it was to where it is, in one short arc. */
function fly(to: HTMLElement | null, from: DOMRect | undefined) {
  if (!to || !from || !canAnimate()) return;
  const here = to.getBoundingClientRect();
  const x = from.left + from.width / 2 - here.left - here.width / 2, y = from.top + from.height / 2 - here.top - here.height / 2;
  to.animate(
    [{ transform: `translate(${x}px, ${y}px)` }, { transform: `translate(${x * 0.4}px, ${y * 0.4 - 10}px)`, offset: 0.5 }, { transform: "none" }],
    { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
  );
}

const bare = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();

export default function SpellQuestion({ word, spelling, sentence, onAnswered }: {
  word: ReviewWord;
  spelling: Spelling;
  /** The word's own example, with the gap it goes in; null to be asked by its meaning. */
  sentence: readonly SentencePart[] | null;
  onAnswered: (how: Answered) => void;
}) {
  const { t } = useTranslation();
  const copy = t.review.ways;
  const { cells, tiles, wide } = spelling;
  const pieces = cells.filter((cell) => cell.asked).map((cell) => cell.text);
  const [{ placed, said, misses }, move] = useReducer(moved(pieces, tiles), { placed: pieces.map(() => null), misses: 0, said: "open" });
  const box = useRef<HTMLDivElement>(null);
  const wider = !wide ? undefined : cells.some((cell) => /\s/.test(cell.text)) ? "words" : "pieces";
  const htmlLang = getLanguage(word.termLanguage).htmlLang;

  const at = (what: "tile" | "place", index: number) => box.current?.querySelector<HTMLElement>(`[data-spell-${what}="${index}"]`) ?? null;
  const put = (tile: number) => {
    const place = placed.indexOf(null);
    if (said !== "open" || place < 0 || placed.includes(tile)) return;
    const from = at("tile", tile)?.getBoundingClientRect();
    flushSync(() => move({ put: tile }));
    interfaceSounds.tap();
    fly(at("place", place)?.firstElementChild as HTMLElement | null, from);
  };
  const back = (place: number) => {
    const tile = placed[place];
    if (said !== "open" || tile === null) return;
    const from = at("place", place)?.getBoundingClientRect();
    flushSync(() => move({ back: place }));
    fly(at("tile", tile)?.firstElementChild as HTMLElement | null, from);
  };

  /* Filled: on to the answer, or the ones out of place back to the tray. */
  const latest = useRef({ put, back, placed, misses, onAnswered });
  useEffect(() => { latest.current = { put, back, placed, misses, onAnswered }; });
  useEffect(() => {
    if (said === "open") return;
    if (said === "right") interfaceSounds.formed(false);
    else interfaceSounds.thud(0.5);
    const timer = window.setTimeout(() => {
      const now = latest.current;
      if (said === "right") now.onAnswered(now.misses > 0 ? "later" : "first");
      else move({ sweep: now.placed.map((tile, place) => tile !== null && tiles[tile] === pieces[place]) });
    }, said === "right" ? RIGHT_MS : WRONG_MS);
    return () => window.clearTimeout(timer);
    // Only when it is filled: the pieces are the card's own, and it is a new card's component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [said]);

  useEffect(() => {
    if (wide) return;
    const typed = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing || event.defaultPrevented) return;
      if ((event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable], [role=dialog]")) || document.querySelector("[aria-modal=true]")) return;
      const now = latest.current;
      if (event.key === "Backspace") {
        const last = now.placed.findLastIndex((tile) => tile !== null);
        if (last < 0) return;
        event.preventDefault();
        now.back(last);
        return;
      }
      if ([...event.key].length !== 1 || event.key === " ") return;
      const free = tiles.map((text, index) => ({ text, index })).filter(({ index }) => !now.placed.includes(index));
      const key = event.key.toLocaleLowerCase();
      const tile = free.find(({ text }) => text.toLocaleLowerCase() === key) ?? free.find(({ text }) => bare(text) === bare(key));
      if (!tile) return;
      event.preventDefault();
      now.put(tile.index);
    };
    window.addEventListener("keydown", typed);
    return () => window.removeEventListener("keydown", typed);
  }, [tiles, wide]);

  const tray = useUnderThumb<HTMLDivElement>();

  /* Each place's number among those asked, by its cell. */
  const placeOf = cells.map((cell, index) => (cell.asked ? cells.slice(0, index).filter((before) => before.asked).length : -1));
  const soFar = cells.map((cell, index) => (!cell.asked ? cell.text : placed[placeOf[index]] === null ? "_" : tiles[placed[placeOf[index]]!])).join("");
  const meaning = sentence ? word.translationExample ?? word.translation : word.translation;

  return (
    <div ref={box} className={styles.spell} data-said={said}>
      {sentence ? (
        <p className={styles.sentence} lang={htmlLang} data-review-sentence="">
          {sentence.map((part, index) =>
            part.gap ? (
              <span key={index} className={styles.gap} data-filled={said === "right" ? "" : undefined}>
                {said === "right" ? part.text : <span className="sr-only">{copy.gap}</span>}
              </span>
            ) : (
              <span key={index}>{part.text}</span>
            ),
          )}
        </p>
      ) : null}
      <p className={sentence ? styles.meaning : styles.meaningAlone} lang={getLanguage(word.translationLanguage).htmlLang}>{meaning}</p>

      <div className={styles.places} data-wide={wider} style={{ "--places": cells.length } as CSSProperties} lang={htmlLang} role="group" aria-label={insertValues(copy.places, { letters: soFar })}>
        {cells.map((cell, index) => {
          if (!cell.asked) return <span key={index} className={styles.written} data-space={/^\s+$/.test(cell.text) ? "" : undefined} aria-hidden="true">{cell.text}</span>;
          const place = placeOf[index];
          const tile = placed[place];
          return (
            <button
              key={index}
              type="button"
              className={styles.place}
              data-spell-place={place}
              data-full={tile !== null ? "" : undefined}
              data-out={said === "wrong" && tile !== null && tiles[tile] !== pieces[place] ? "" : undefined}
              disabled={tile === null}
              aria-label={tile === null ? copy.gap : insertValues(copy.takeBack, { letter: tiles[tile] })}
              onClick={() => back(place)}
            >
              <span>{tile === null ? "" : tiles[tile]}</span>
            </button>
          );
        })}
      </div>

      <div ref={tray} className={styles.tray} data-wide={wider} data-spell-tray="" lang={htmlLang} role="group" aria-label={copy.letters}>
        {tiles.map((text, index) => (
          <button
            key={index}
            type="button"
            className={styles.capsule}
            data-spell-tile={index}
            disabled={placed.includes(index)}
            onClick={() => put(index)}
          >
            <span>{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
