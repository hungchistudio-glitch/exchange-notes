import * as THREE from "three";

import { cjkSansFor } from "@/lib/fonts/cjkFaces";

/* =========================================================
   The words on Word Yumi's cards, each drawn when it can be read
   (Chi, 2026-12-31: 遠看是細格子，放大才出現文字)

   Every word was drawn before she opened, 300 of them, and read back from
   the canvas: a quarter of a second of a slow phone's time, and it happened
   twice. Now a card near enough to be read asks for its word, a few words
   are drawn in each frame into one of a fixed number of cells, and when the
   cells are all taken the picture longest unwanted makes room. So the cost
   is that of what is on the screen, not of the library: a thousand words
   open as fast as ten.

   One channel (how much of the word covers each pixel), a quarter of the
   memory of colour. Rows run down from the top, as a canvas's do: the
   shader turns them (wordSculptureShaders.ts).
   ========================================================= */

/** One word's picture: about the shape of a card (lib/vocabulary/wordSculpture.ts), sharp on one 90 px wide on a phone. */
export const CELL_W = 192;
export const CELL_H = 80;
/** Clear on either side, so a word never touches the card's edge, nor the next cell. */
const MARGIN = 9;
/**
 * Every word is written at one size and made smaller by the pen. A new size
 * has the browser find its faces again among some four hundred: a slow
 * phone stood still 15 ms for each, all through her arrival (2026-12-31).
 */
const SIZE = 42;
/** Smaller than this it is cut instead. */
const SMALLEST = 21 / SIZE;

export type Written = { label: string; lang: string };

export type WordAtlas = {
  texture: THREE.Texture;
  /** A cell's share of the texture, across and down. */
  cell: THREE.Vector2;
  /** The cards whose words can be read now, the most wanted first. */
  want(cards: readonly number[]): void;
  /** Draws some of those asked for, for about `ms`; says whether any are still to draw. */
  draw(words: readonly Written[], ms: number): boolean;
  /** A card's word is another now. */
  forget(card: number): void;
  /** Other cards: nothing drawn is theirs. */
  clear(): void;
  dispose(): void;
};

export function createWordAtlas(
  renderer: THREE.WebGLRenderer,
  { width, height }: { width: number; height: number },
  /** Where a card's word is now: its cell's corner; or null, it had to make room. */
  placed: (card: number, corner: { u: number; v: number } | null) => void,
): WordAtlas {
  const columns = Math.floor(width / CELL_W);
  const capacity = columns * Math.floor(height / CELL_H);
  const texture = new THREE.DataTexture(null, width, height, THREE.RedFormat, THREE.UnsignedByteType);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  // Its smaller copies are made once for all the words of a frame, not for each.
  texture.mipmapsAutoUpdate = false;
  texture.unpackAlignment = 1;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  // Room on the graphics card and nothing sent to it: WebGL hands it over clear.
  texture.source.dataReady = false;
  texture.needsUpdate = true;

  const cellPixels = new Uint8Array(CELL_W * CELL_H);
  const one = new THREE.DataTexture(cellPixels, CELL_W, CELL_H, THREE.RedFormat, THREE.UnsignedByteType);
  const whole = new THREE.Box2(new THREE.Vector2(0, 0), new THREE.Vector2(CELL_W, CELL_H));
  const corner = new THREE.Vector2();
  // Drawn and read back at once, so kept where the page can read it.
  const paper = document.createElement("canvas");
  paper.width = CELL_W;
  paper.height = CELL_H;
  const pen = paper.getContext("2d", { willReadFrequently: true });

  /** Which card each cell's word is (-1: none), and the last round it was wanted in. */
  const owner = new Int32Array(capacity).fill(-1);
  const wantedIn = new Float64Array(capacity);
  let cellOf = new Map<number, number>();
  let queue: number[] = [];
  let round = 0;

  const write = ({ label, lang }: Written) => {
    if (!pen) return;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, CELL_W, CELL_H);
    // The Latin face first, as everywhere in the app: a Chinese one gives the apostrophe of aujourd’hui a whole character's width.
    pen.font = `650 ${SIZE}px "Noto Sans", ${cjkSansFor(label, lang)}, ui-sans-serif, system-ui, sans-serif`;
    const room = CELL_W - MARGIN * 2;
    const scale = Math.min(1, Math.max(SMALLEST, room / Math.max(1, pen.measureText(label).width)));
    // Its whole word, never split into code units; smaller to fit, then cut.
    let letters = Array.from(label);
    let text = label;
    while (letters.length > 1 && pen.measureText(text).width * scale > room + 0.5) {
      letters = letters.slice(0, -1);
      text = `${letters.join("")}…`;
    }
    pen.fillStyle = "#fff";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.setTransform(scale, 0, 0, scale, CELL_W / 2, CELL_H / 2 + 1);
    pen.fillText(text, 0, 0);
    const drawn = pen.getImageData(0, 0, CELL_W, CELL_H).data;
    for (let i = 0; i < cellPixels.length; i += 1) cellPixels[i] = drawn[i * 4 + 3];
  };
  /* The first thing a page ever draws this way costs a slow phone a fifth of a second:
     paid here, before she is there to be seen, and not in her first moments (2026-12-31). */
  write({ label: "Yumi", lang: "en" });

  /** An empty cell, else the one longest unwanted; -1 when every one of them is wanted now. */
  const room = () => {
    let found = -1;
    for (let cell = 0; cell < capacity; cell += 1) {
      if (owner[cell] < 0) return cell;
      if (wantedIn[cell] < round && (found < 0 || wantedIn[cell] < wantedIn[found])) found = cell;
    }
    return found;
  };

  return {
    texture,
    cell: new THREE.Vector2(CELL_W / width, CELL_H / height),
    want(cards) {
      round += 1;
      queue = [];
      for (const card of cards.slice(0, capacity)) {
        const cell = cellOf.get(card);
        if (cell === undefined) queue.push(card);
        else wantedIn[cell] = round;
      }
    },
    draw(words, ms) {
      if (queue.length === 0) return false;
      const until = performance.now() + ms;
      let drew = false;
      do {
        const card = queue.shift()!;
        const word = words[card];
        const cell = word ? room() : -1;
        if (cell < 0) continue;
        const before = owner[cell];
        if (before >= 0) {
          cellOf.delete(before);
          placed(before, null);
        }
        owner[cell] = card;
        cellOf.set(card, cell);
        wantedIn[cell] = round;
        write(word);
        corner.set((cell % columns) * CELL_W, Math.floor(cell / columns) * CELL_H);
        renderer.copyTextureToTexture(one, texture, whole, corner);
        placed(card, { u: corner.x / width, v: corner.y / height });
        drew = true;
      } while (queue.length > 0 && performance.now() < until);
      if (drew) {
        // The last of them once more, and with it the smaller copies of them all.
        texture.mipmapsAutoUpdate = true;
        renderer.copyTextureToTexture(one, texture, whole, corner);
        texture.mipmapsAutoUpdate = false;
      }
      return queue.length > 0;
    },
    forget(card) {
      const cell = cellOf.get(card);
      if (cell === undefined) return;
      cellOf.delete(card);
      owner[cell] = -1;
      placed(card, null);
    },
    clear() {
      owner.fill(-1);
      cellOf = new Map();
      queue = [];
    },
    dispose() {
      texture.dispose();
      one.dispose();
    },
  };
}
