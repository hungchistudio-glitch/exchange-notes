import * as THREE from "three";
import type { MouthBeat } from "@/lib/shop/petMouth";
import { buildCulturalPiece, buildCulturalScarf, CULTURAL_FINISHES } from "./culturalOutfit";
import {
  STATION33_BROW as BASE_BROW, STATION33_BUILDABLE, STATION33_CHARM as BASE_CHARM, STATION33_EARRINGS as BASE_EARRINGS, STATION33_EYEWEAR as BASE_EYEWEAR, STATION33_FINISHES as BASE_FINISHES,
  STATION33_HEAD as BASE_HEAD, STATION33_IRISES as BASE_IRISES, STATION33_MOUTH as BASE_MOUTH, STATION33_NECK as BASE_NECK, STATION33_NECKLACE as BASE_NECKLACE, STATION33_PIN as BASE_PIN, STATION33_PUPILS as BASE_PUPILS,
} from "./station33Outfit";
import { COLLECTION03_BROW, COLLECTION03_CHARM, COLLECTION03_EARRINGS, COLLECTION03_EYEWEAR, COLLECTION03_HEAD, COLLECTION03_IRISES, COLLECTION03_MOUTH, COLLECTION03_NECK, COLLECTION03_NECKLACE, COLLECTION03_PIN, COLLECTION03_PUPILS } from "./collection03Outfit";
import { COLLECTION03_FINISHES } from "./collection03Finishes";
import { COLLECTION04_BROW, COLLECTION04_CHARM, COLLECTION04_EARRINGS, COLLECTION04_EYEWEAR, COLLECTION04_HEAD, COLLECTION04_IRISES, COLLECTION04_MOUTH, COLLECTION04_NECK, COLLECTION04_NECKLACE, COLLECTION04_PIN, COLLECTION04_PUPILS } from "./collection04Outfit";
import { COLLECTION04_FINISHES } from "./collection04Finishes";
import { collectCollection03Motion, updateCollection03Motion } from "./collection03Motion";
import { shapes } from "./shapes";
import { soulWorld } from "./souls/world";
import { drawnTogether, drawTogether } from "./drawTogether";
import { gather } from "./gather";
import { growUp } from "./keepsakes";
import { coating, making, realise, realising } from "./realism";
import { runOut, type Making } from "./realism/making";
import { floorShade } from "./realism/floorShade";
import { lightPet } from "./realism/light";
import { spinning, yarn } from "./realism/yarn";
import { formFor } from "./forms";
import { standAlone } from "./forms/stand";
import type { FormPiece } from "./forms/crystal";
import { bringPieceToLife, life, type HangSpec, type LifeMark, type PieceLife, type PieceSound } from "./livingPieces";
import { arrange, Seat, type Place, type Stage, type Taken } from "./crowd";
import { Gathering, shake, tremor, type Ripe } from "./ripe";
import { End } from "./souls/ends";
import { friendsAmong, hasFriend, type Friendship } from "./souls/friends";
import { MOVE_SECONDS, type Mood, type PetMove } from "./souls/moves";
import type { Show } from "./souls/shows";
import type { Sight } from "./souls/soul";
import { hasSoul } from "./souls/registry";
import { buildLivingSkin, isLivingSkin, LIVING_SKIN_IDS, type LivingSkin } from "./livingSkins";
import {
  MYTHIC_BROW, MYTHIC_BUILDABLE, MYTHIC_CHARM, MYTHIC_EARRINGS, MYTHIC_EYEWEAR, MYTHIC_FINISHES, MYTHIC_HEAD, MYTHIC_IRISES,
  MYTHIC_MOUTH, MYTHIC_NECK, MYTHIC_NECKLACE, MYTHIC_PIN, MYTHIC_PUPILS,
} from "./mythicOutfit";
import {
  STARWEAVER_BROW, STARWEAVER_BUILDABLE, STARWEAVER_EARRINGS, STARWEAVER_FINISHES, STARWEAVER_HEAD, STARWEAVER_NECKLACE,
} from "./starweaverOutfit";
import {
  COMPANION_BROW, COMPANION_BUILDABLE, COMPANION_CHARM, COMPANION_EARRINGS, COMPANION_HEAD, COMPANION_MOUTH, COMPANION_NECK, COMPANION_NECKLACE,
  COMPANION_PIN,
} from "./companions";
import { HATCH_BROW, HATCH_BUILDABLE, HATCH_CHARM, HATCH_EARRINGS, HATCH_HEAD, HATCH_NECKLACE, HATCH_PIN } from "./hatchlings";
import { HATCH_NECK } from "./parrot";
import { JOURNEY_NECKLACE } from "./journeyGift";
import { LOCKET_NECKLACE } from "./wordLocket";
import {
  NIGHTSCALE_BROW, NIGHTSCALE_BUILDABLE, NIGHTSCALE_CHARM, NIGHTSCALE_EARRINGS, NIGHTSCALE_EYEWEAR, NIGHTSCALE_FINISHES, NIGHTSCALE_HEAD,
  NIGHTSCALE_IRISES, NIGHTSCALE_MOUTH, NIGHTSCALE_NECK, NIGHTSCALE_NECKLACE, NIGHTSCALE_PIN, NIGHTSCALE_PUPILS,
} from "./nightscaleOutfit";
import { isLittleOne } from "@/lib/shop/companionCollection";
import { takeWalk } from "@/lib/shop/walks";
import { CULTURAL_ITEMS } from "@/lib/shop/culturalCollection";

import { cleanOutfit, shopItem, type ShopSlot, type YumiOutfit } from "@/lib/shop/catalog";

import {
  bake, bendToEye, brass, chain, chrome, clothBand, ellipseRing, extrude, feltTexture, glaze, group, heartPath, irisCap, irisTexture, lathe, mesh, named, paint, phys, radialShape, ringFrame, roundedRect, seeded, std, stripes, tail, taperedTube, tintedLens,
  SHELL_REPEAT, type NeckPiece, type Rand, type ShellFinish,
} from "./outfitKit";
import {
  ARM_RADIUS, EYE_RADIUS, GAP_HALF, SHELL_DEPTH, SHELL_RADIUS, TUBE_FRONT, TUBE_RADIUS,
  tubeCentre,
} from "./anatomy";

const STATION33_BROW = { ...BASE_BROW, ...COLLECTION03_BROW, ...COLLECTION04_BROW, ...MYTHIC_BROW, ...STARWEAVER_BROW, ...NIGHTSCALE_BROW, ...COMPANION_BROW, ...HATCH_BROW };
const STATION33_CHARM = { ...BASE_CHARM, ...COLLECTION03_CHARM, ...COLLECTION04_CHARM, ...MYTHIC_CHARM, ...NIGHTSCALE_CHARM, ...COMPANION_CHARM, ...HATCH_CHARM };
const STATION33_EARRINGS = { ...BASE_EARRINGS, ...COLLECTION03_EARRINGS, ...COLLECTION04_EARRINGS, ...MYTHIC_EARRINGS, ...STARWEAVER_EARRINGS, ...NIGHTSCALE_EARRINGS, ...COMPANION_EARRINGS, ...HATCH_EARRINGS };
const STATION33_EYEWEAR = { ...BASE_EYEWEAR, ...COLLECTION03_EYEWEAR, ...COLLECTION04_EYEWEAR, ...MYTHIC_EYEWEAR, ...NIGHTSCALE_EYEWEAR };
const STATION33_HEAD = { ...BASE_HEAD, ...COLLECTION03_HEAD, ...COLLECTION04_HEAD, ...MYTHIC_HEAD, ...STARWEAVER_HEAD, ...NIGHTSCALE_HEAD, ...COMPANION_HEAD, ...HATCH_HEAD };
const STATION33_IRISES = { ...BASE_IRISES, ...COLLECTION03_IRISES, ...COLLECTION04_IRISES, ...MYTHIC_IRISES, ...NIGHTSCALE_IRISES };
const STATION33_MOUTH = { ...BASE_MOUTH, ...COLLECTION03_MOUTH, ...COLLECTION04_MOUTH, ...MYTHIC_MOUTH, ...NIGHTSCALE_MOUTH, ...COMPANION_MOUTH };
const STATION33_NECK = { ...BASE_NECK, ...COLLECTION03_NECK, ...COLLECTION04_NECK, ...MYTHIC_NECK, ...NIGHTSCALE_NECK, ...COMPANION_NECK, ...HATCH_NECK };
const STATION33_NECKLACE = { ...BASE_NECKLACE, ...COLLECTION03_NECKLACE, ...COLLECTION04_NECKLACE, ...MYTHIC_NECKLACE, ...STARWEAVER_NECKLACE, ...NIGHTSCALE_NECKLACE, ...COMPANION_NECKLACE, ...HATCH_NECKLACE, ...LOCKET_NECKLACE, ...JOURNEY_NECKLACE };
const STATION33_PIN = { ...BASE_PIN, ...COLLECTION03_PIN, ...COLLECTION04_PIN, ...MYTHIC_PIN, ...NIGHTSCALE_PIN, ...COMPANION_PIN, ...HATCH_PIN };
const STATION33_PUPILS = { ...BASE_PUPILS, ...COLLECTION03_PUPILS, ...COLLECTION04_PUPILS, ...MYTHIC_PUPILS, ...NIGHTSCALE_PUPILS };
const STATION33_FINISHES = { ...BASE_FINISHES, ...COLLECTION03_FINISHES, ...COLLECTION04_FINISHES, ...MYTHIC_FINISHES, ...STARWEAVER_FINISHES, ...NIGHTSCALE_FINISHES };

/* =========================================================
   What Yumi wears

   Every piece in the shop (lib/shop/catalog.ts), built from primitives the
   way she is: no model files, nothing to download, and the same piece on
   the shop's stand, in its thumbnail and on the home screen.

   A piece is authored in its own small frame and put on at one of a few
   places that belong to her shape rather than to a body she does not have:

     head    on top of the shell, a little left of centre, upright
     neck    a band around the tube at the lower left
     pin     flat on the front face of the shell, upper left
     mouth   hanging from a brass collar at the tip of the lower jaw
     charm   hanging from a band under the shell, lower left
     eyewear in front of the eye, turning with her gaze but not her blink
     pupil   in place of the round pupil

   Shell materials are not pieces: they repaint the shell's own material, and
   the scene stops recolouring it for Cosmic while one is on (scene.ts). The
   lights still change with the mode; jade stays jade.

   Everything here is created per piece and disposed when it comes off, so
   trying on sixty things in a row leaves the GPU where it started.
   ========================================================= */

// ------------------------------------------------------------------ helpers


// ---------------------------------------------------------------- materials

const SHELL_FINISHES: Record<string, ShellFinish> = {
  ...CULTURAL_FINISHES,
  ...STATION33_FINISHES,
  jade: {
    color: 0xffffff, metalness: 0.02, roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.08,
    map: () => paint(512, 256, 11, (ctx, rand, w, h) => {
      ctx.fillStyle = "#6c9a76";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i += 1) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 18 + rand() * 70;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const light = rand() > 0.45;
        g.addColorStop(0, light ? "rgba(172,208,170,0.55)" : "rgba(52,96,66,0.5)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      ctx.lineCap = "round";
      for (let i = 0; i < 16; i += 1) {
        ctx.strokeStyle = `rgba(226,240,220,${0.18 + rand() * 0.25})`;
        ctx.lineWidth = 0.8 + rand() * 1.6;
        ctx.beginPath();
        let x = rand() * w;
        let y = rand() * h;
        ctx.moveTo(x, y);
        for (let k = 0; k < 5; k += 1) {
          x += (rand() - 0.3) * 70;
          y += (rand() - 0.5) * 40;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }, SHELL_REPEAT),
  },
  celadon: {
    color: 0xffffff, metalness: 0, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06,
    map: () => paint(512, 256, 23, (ctx, rand, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#b6d2c6");
      g.addColorStop(1, "#9dbdb0");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Crackle: short random walks, joined like a glaze that has crazed.
      ctx.strokeStyle = "rgba(78,110,99,0.45)";
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 140; i += 1) {
        let x = rand() * w;
        let y = rand() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 4; k += 1) {
          const a = rand() * Math.PI * 2;
          x += Math.cos(a) * (10 + rand() * 22);
          y += Math.sin(a) * (10 + rand() * 22);
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }, SHELL_REPEAT),
  },
  terrazzo: {
    color: 0xffffff, metalness: 0, roughness: 0.42, clearcoat: 0.35,
    map: () => paint(512, 256, 37, (ctx, rand, w, h) => {
      ctx.fillStyle = "#efe6d8";
      ctx.fillRect(0, 0, w, h);
      const chips = ["#c2483a", "#d9826a", "#a9a39b", "#f8f4ec", "#8e3a2f", "#e3c9b2", "#4a4642"];
      for (let i = 0; i < 260; i += 1) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 3 + rand() * (rand() > 0.85 ? 16 : 8);
        ctx.fillStyle = chips[Math.floor(rand() * chips.length) % chips.length];
        ctx.beginPath();
        const sides = 4 + Math.floor(rand() * 4);
        for (let k = 0; k < sides; k += 1) {
          const a = (k / sides) * Math.PI * 2 + rand() * 0.6;
          const rr = r * (0.6 + rand() * 0.5);
          if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
          else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
      }
    }, SHELL_REPEAT),
  },
  denim: {
    color: 0xffffff, metalness: 0, roughness: 0.94,
    map: () => paint(512, 256, 41, (ctx, rand, w, h) => {
      ctx.fillStyle = "#2f4a72";
      ctx.fillRect(0, 0, w, h);
      // Twill: a diagonal weave, then wear, then two seams of orange thread.
      for (let i = -h; i < w; i += 3) {
        ctx.strokeStyle = i % 2 ? "rgba(92,122,168,0.55)" : "rgba(24,40,66,0.5)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
      for (let i = 0; i < 26; i += 1) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 20 + rand() * 50;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(190,210,235,0.16)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      ctx.strokeStyle = "#d98a3a";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      for (const y of [h * 0.18, h * 0.24]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }, SHELL_REPEAT),
  },
  "brushed-silver": {
    color: 0xffffff, metalness: 0.95, roughness: 0.3, envMapIntensity: 1.1,
    map: () => paint(512, 256, 53, (ctx, rand, w, h) => {
      ctx.fillStyle = "#b9bfc4";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 1) {
        ctx.fillStyle = `rgba(${rand() > 0.5 ? "255,255,255" : "70,76,82"},${rand() * 0.12})`;
        ctx.fillRect(0, y, w, 1);
      }
    }, SHELL_REPEAT),
  },
  "cherry-enamel": { color: 0xa3192f, metalness: 0.08, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04 },
  porcelain: { color: 0xf3eee5, metalness: 0, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 },
  "champagne-brass": { color: 0xd4bd8f, metalness: 0.9, roughness: 0.26, envMapIntensity: 1.15 },
  "burgundy-lacquer": { color: 0x5c1a2d, metalness: 0.12, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.05 },
  "amber-glass": {
    color: 0xffffff, metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02,
    opacity: 0.88, emissive: 0x7a3f0a, emissiveIntensity: 0.25,
    map: () => paint(512, 256, 61, (ctx, rand, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#c27a1f");
      g.addColorStop(0.5, "#9c5814");
      g.addColorStop(1, "#d08a2a");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.lineCap = "round";
      for (let i = 0; i < 22; i += 1) {
        ctx.strokeStyle = `rgba(255,226,160,${0.15 + rand() * 0.25})`;
        ctx.lineWidth = 2 + rand() * 6;
        ctx.beginPath();
        const y = rand() * h;
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + (rand() - 0.5) * 120, w * 0.6, y + (rand() - 0.5) * 120, w, y);
        ctx.stroke();
      }
    }, SHELL_REPEAT),
  },
  "carrara-marble": {
    color: 0xffffff, metalness: 0, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.1,
    map: () => paint(512, 256, 71, (ctx, rand, w, h) => {
      ctx.fillStyle = "#eeede9";
      ctx.fillRect(0, 0, w, h);
      ctx.lineCap = "round";
      for (let i = 0; i < 26; i += 1) {
        ctx.strokeStyle = `rgba(84,88,96,${0.4 + rand() * 0.45})`;
        ctx.lineWidth = 1 + rand() * (rand() > 0.75 ? 4.5 : 2);
        ctx.beginPath();
        let x = rand() * w;
        let y = rand() * h;
        ctx.moveTo(x, y);
        for (let k = 0; k < 7; k += 1) {
          const nx = x + 20 + rand() * 60;
          const ny = y + (rand() - 0.5) * 60;
          ctx.quadraticCurveTo((x + nx) / 2 + (rand() - 0.5) * 30, (y + ny) / 2, nx, ny);
          x = nx;
          y = ny;
        }
        ctx.stroke();
      }
    }, SHELL_REPEAT),
  },
  terracotta: {
    color: 0xffffff, metalness: 0, roughness: 0.92,
    map: () => paint(512, 256, 83, (ctx, rand, w, h) => {
      ctx.fillStyle = "#b8714f";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i += 1) {
        ctx.fillStyle = rand() > 0.5 ? "rgba(214,150,112,0.35)" : "rgba(120,62,38,0.3)";
        ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
      }
    }, SHELL_REPEAT),
  },
  trencadis: {
    color: 0xffffff, metalness: 0, roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.06,
    /* Half size: a nearest-cell pass over every pixel is the one costly
       texture here, and on a phone it ran once per wear and once per
       thumbnail. The tiles are large enough not to need the detail. */
    map: () => paint(256, 128, 97, (ctx, rand, w, h) => {
      // Broken tile: nearest-point cells, with grout where two cells meet.
      const points = Array.from({ length: 60 }, () => [rand() * w, rand() * h]);
      const palette = [[44, 88, 160], [243, 241, 234], [127, 168, 216], [36, 70, 132], [233, 194, 74]];
      const colours = points.map(() => palette[rand() > 0.93 ? 4 : Math.floor(rand() * 4)]);
      const image = ctx.createImageData(w, h);
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          let best = Infinity;
          let second = Infinity;
          let index = 0;
          for (let i = 0; i < points.length; i += 1) {
            let dx = Math.abs(points[i][0] - x);
            dx = Math.min(dx, w - dx);
            let dy = Math.abs(points[i][1] - y);
            dy = Math.min(dy, h - dy);
            const d = dx * dx + dy * dy;
            if (d < best) { second = best; best = d; index = i; } else if (d < second) second = d;
          }
          const grout = Math.sqrt(second) - Math.sqrt(best) < 1.4;
          const c = grout ? [214, 210, 200] : colours[index];
          const o = (y * w + x) * 4;
          image.data[o] = c[0]; image.data[o + 1] = c[1]; image.data[o + 2] = c[2]; image.data[o + 3] = 255;
        }
      }
      ctx.putImageData(image, 0, 0);
    }, SHELL_REPEAT),
  },
  azulejo: {
    color: 0xffffff, metalness: 0, roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.06,
    map: () => paint(512, 256, 101, (ctx, _rand, w, h) => {
      ctx.fillStyle = "#f4f1ea";
      ctx.fillRect(0, 0, w, h);
      const size = 64;
      for (let ty = 0; ty < h; ty += size) {
        for (let tx = 0; tx < w; tx += size) {
          const cx = tx + size / 2;
          const cy = ty + size / 2;
          ctx.fillStyle = "#24519a";
          for (let k = 0; k < 4; k += 1) {
            const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
            ctx.beginPath();
            ctx.ellipse(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14, 14, 8, a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#24519a";
          for (const [x, y] of [[tx + 6, ty + 6], [tx + size - 6, ty + 6], [tx + 6, ty + size - 6], [tx + size - 6, ty + size - 6]]) {
            ctx.beginPath();
            ctx.arc(x, y, 7, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#e3b23c";
          ctx.beginPath();
          ctx.arc(cx, cy, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#5f84bf";
          ctx.lineWidth = 3;
          for (const [x, y] of [[tx, ty], [tx + size, ty], [tx, ty + size], [tx + size, ty + size]]) {
            ctx.beginPath();
            ctx.arc(x, y, 14, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.strokeStyle = "rgba(120,130,140,0.4)";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(tx, ty, size, size);
        }
      }
    }, [2, 1]),
  },
  "sun-brass": {
    color: 0xffffff, metalness: 0.9, roughness: 0.34, envMapIntensity: 1.15,
    map: () => paint(256, 128, 107, (ctx, rand, w, h) => {
      ctx.fillStyle = "#c2a158";
      ctx.fillRect(0, 0, w, h);
      // Hammered: soft dimples catching the light.
      for (let i = 0; i < 220; i += 1) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 3 + rand() * 6;
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
        g.addColorStop(0, "rgba(255,236,180,0.35)");
        g.addColorStop(1, "rgba(120,90,30,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }, SHELL_REPEAT),
  },
};

/**
 * Yielded by `dress` once, just before the first of her little ones is
 * begun: empty, so a reader that does not know it sees an ordinary pause.
 * The scene waits there for their skins (skin/baked.ts) without holding
 * back what she wears herself.
 */
export const LITTLE_ONES_NEXT: readonly THREE.Object3D[] = Object.freeze([]);
/**
 * Yielded once by a `dress` that is made behind what she has on, when all of
 * it is made: what comes after it, to the end, belongs in one piece of work.
 */
export const ALL_AT_ONCE: readonly THREE.Object3D[] = Object.freeze([]);
/** What a `dress` stops at: what it has just put on, nothing, or something being worked out elsewhere (realism/elsewhere.ts), which only somebody who drives it `patiently` is told of, and waits for. */
export type Step = readonly THREE.Object3D[] | Promise<void>;

export function isShellMaterial(id: string | undefined): boolean {
  return !!id && (id in SHELL_FINISHES || isLivingSkin(id));
}

/** The shell as it ships: obsidian black, a little metal, a little gloss,
    and (Chi, 2026-11-22) a thin clear coat that takes the studio's softboxes
    as soft rectangles of light. A finish sets its own coat. */
export const SHELL_DEFAULT = {
  color: 0x040507, metalness: 0.5, roughness: 0.4, envMapIntensity: 0.38,
  clearcoat: 0.42, clearcoatRoughness: 0.2,
};

export function applyShellFinish(material: THREE.MeshPhysicalMaterial, id: string | undefined, keepTextures = false) {
  const finish = id ? SHELL_FINISHES[id] : undefined;
  /* Kept when a copy of the old look still wears them (the shop's scan). */
  if (!keepTextures) material.map?.dispose();
  material.map = finish?.map ? finish.map() : null;
  // One texture serves both channels, so it is disposed once.
  if (!keepTextures) material.roughnessMap?.dispose();
  const surface = finish?.surface ? finish.surface() : null;
  material.roughnessMap = surface;
  material.metalnessMap = surface;
  material.color.set(finish ? finish.color : SHELL_DEFAULT.color);
  material.metalness = finish ? finish.metalness : SHELL_DEFAULT.metalness;
  material.roughness = finish ? finish.roughness : SHELL_DEFAULT.roughness;
  material.iridescence = finish?.iridescence ?? 0;
  material.sheen = finish?.sheen ?? 0;
  material.sheenColor.set(finish?.sheenColor ?? 0xffffff);
  material.sheenRoughness = finish?.sheenRoughness ?? 1;
  material.clearcoat = finish ? finish.clearcoat ?? 0 : SHELL_DEFAULT.clearcoat;
  material.clearcoatRoughness = finish ? finish.clearcoatRoughness ?? 0 : SHELL_DEFAULT.clearcoatRoughness;
  material.envMapIntensity = finish?.envMapIntensity ?? (finish ? 0.9 : SHELL_DEFAULT.envMapIntensity);
  material.emissive.set(finish?.emissive ?? 0x000000);
  material.emissiveIntensity = finish?.emissiveIntensity ?? 0;
  material.userData.finishOpacity = finish?.opacity ?? 1;
  material.opacity = finish?.opacity ?? 1;
  material.needsUpdate = true;
}

// ------------------------------------------------------------------ pupils

/* Pupils and irises live in the eye's look frame: they turn with her gaze
   and close with her blink. +Z is out through the middle of the eye, and
   the eyeball's surface there is at EYE_RADIUS. */


function pupilShape(id: string): THREE.Shape {
  if (id === "heart-pupil") return heartPath(new THREE.Shape()) as THREE.Shape;
  if (id === "star-pupil") return radialShape(10, i => (i % 2 ? 0.13 : 0.31));
  if (id === "moon-pupil") {
    /* A crescent: the outer circle's arc, then back along the inside of a
       second circle set off to the right. */
    const s = new THREE.Shape();
    const R = 0.29;
    const d = 0.15;
    const r = 0.25;
    const alpha = Math.acos((d * d + R * R - r * r) / (2 * d * R));
    const beta = Math.atan2(R * Math.sin(alpha), R * Math.cos(alpha) - d);
    s.moveTo(Math.cos(alpha) * R, Math.sin(alpha) * R);
    s.absarc(0, 0, R, alpha, Math.PI * 2 - alpha, false);
    s.absarc(d, 0, r, -beta, beta, true);
    return s;
  }
  if (id === "cat-pupil") {
    const s = new THREE.Shape();
    s.absellipse(0, 0, 0.075, 0.31, 0, Math.PI * 2, false, 0);
    return s;
  }
  // Five round petals: a plum blossom, not a star with soft corners.
  return radialShape(160, (_i, a) => 0.17 + 0.12 * Math.pow(Math.abs(Math.cos((a - Math.PI / 2) * 2.5)), 0.7));
}


function muranoTexture() {
  return paint(256, 256, 131, (ctx, _rand, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const R = w / 2;
    const g = ctx.createRadialGradient(cx, cy, R * 0.3, cx, cy, R);
    g.addColorStop(0, "#0f2c66");
    g.addColorStop(1, "#1d4fa8");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Millefiori: two rings of glass flowers, the way a Murano cane is cut.
    const rings: Array<[number, number, string[]]> = [
      [0.62, 9, ["#c2483a", "#f4f1ea", "#e9c24a"]],
      [0.86, 13, ["#f4f1ea", "#3fa37a", "#e98aa8"]],
    ];
    for (const [rr, count, colours] of rings) {
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2;
        const x = cx + Math.cos(a) * R * rr;
        const y = cy + Math.sin(a) * R * rr;
        const size = R * (rr > 0.7 ? 0.1 : 0.12);
        ctx.fillStyle = colours[i % colours.length];
        for (let k = 0; k < 6; k += 1) {
          const b = (k / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(b) * size * 0.55, y + Math.sin(b) * size * 0.55, size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#fff8e0";
        ctx.beginPath();
        ctx.arc(x, y, size * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

const IRISES: Record<string, () => THREE.Texture> = {
  "lake-iris": () => irisTexture(137, "#3a8fb7", "#123f58", "#bfe6f5"),
  "amber-iris": () => irisTexture(139, "#c98a2a", "#5e3408", "#f5d58a"),
  "violet-iris": () => irisTexture(149, "#8a5cc4", "#36205e", "#dcc6f4"),
  "jade-iris": () => irisTexture(151, "#3f8f5f", "#143f25", "#bfe6c9"),
  "murano-iris": muranoTexture,
};

function buildIris(id: string): THREE.Object3D {
  return group(named("iris", irisCap(IRISES[id]())));
}

function star4Shape(outer: number, inner: number) {
  return radialShape(8, i => (i % 2 ? inner : outer));
}

function buildPupil(id: string): THREE.Object3D {
  const ink = std(id === "plum-pupil" ? 0x1e0f17 : 0x050505, 0.15, 0.08, { envMapIntensity: 0.6 });
  const g = group();

  if (id === "spiral-pupil") {
    // A spiral of ink laid on the curve of the eye: hypnotic, not flat.
    const points: THREE.Vector3[] = [];
    for (let t = 0; t <= Math.PI * 6; t += 0.08) {
      const r = 0.015 + 0.0145 * t;
      const x = Math.cos(t) * r;
      const y = Math.sin(t) * r;
      points.push(new THREE.Vector3(x, y, Math.sqrt(EYE_RADIUS * EYE_RADIUS - r * r) + 0.012));
    }
    // Living (2026-12-08): it turns, slowly drawing the eye in.
    g.add(life(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 360, 0.024, 8), ink), { kind: "spin", axis: "z", speed: -1.1 }));
    return g;
  }

  if (id === "diamond-pupil") {
    // A sapphire-blue brilliant on a dark setting: a clear stone on a white eye disappears.
    const backing = mesh(shapes.circle(0.3, 48), std(0x0b1630, 0.2, 0.3), 0, 0, EYE_RADIUS * 0.985);
    const gem = phys(0x5fb4ea, {
      metalness: 0.2, roughness: 0.02, clearcoat: 1, flatShading: true, envMapIntensity: 2.6,
      emissive: 0x15406b, emissiveIntensity: 0.45,
    });
    const crown = shapes.cylinder(0.13, 0.25, 0.08, 8);
    crown.rotateX(Math.PI / 2);
    const pavilion = shapes.cone(0.25, 0.14, 8);
    pavilion.rotateX(-Math.PI / 2);
    const top = mesh(crown, gem, 0, 0, EYE_RADIUS * 1.06);
    const bottom = mesh(pavilion, gem, 0, 0, EYE_RADIUS * 0.98);
    top.rotation.z = bottom.rotation.z = Math.PI / 8;
    g.add(backing, named("gem", group(top, bottom)));
    return g;
  }

  if (id === "clover-pupil") {
    const leaf = glaze(0x1f5a2c, 0.12);
    for (let k = 0; k < 4; k += 1) {
      // Each leaf a heart, tip at the centre.
      const heart = heartPath(new THREE.Shape(), 0.52, 0, 0.27 * 0.52) as THREE.Shape;
      const m = mesh(extrude(heart, 0.05, 0.012, 24), leaf, 0, 0, EYE_RADIUS * 0.98);
      m.rotation.z = (k / 4) * Math.PI * 2 + Math.PI / 4;
      g.add(named(`leaf${k}`, m));
    }
    g.add(mesh(shapes.sphere(0.035, 12, 10), leaf, 0, 0, EYE_RADIUS * 1.04));
    return g;
  }

  if (id === "sparkle-pupil") {
    const disc = new THREE.Shape();
    disc.absarc(0, 0, 0.3, 0, Math.PI * 2, false);
    g.add(mesh(extrude(disc, 0.05, 0.015, 48), std(0x0c1430, 0.2, 0.08, { envMapIntensity: 0.7 }), 0, 0, EYE_RADIUS * 0.97));
    const shine = std(0xffffff, 0, 0.2, { emissive: 0xffffff, emissiveIntensity: 0.8 });
    for (const [x, y, size] of [[-0.11, 0.1, 0.13], [0.12, -0.12, 0.07]] as const) {
      // Living (2026-12-09): the two stars twinkle, out of step.
      g.add(life(mesh(extrude(star4Shape(size, size * 0.28), 0.01, 0.004, 8), shine, x, y, EYE_RADIUS * 1.04),
        { kind: "breathe", amp: 0.3, speed: 0.7, phase: x * 20 }, { kind: "rock", axis: "z", amp: 0.3, speed: 0.35, phase: x * 20 }));
    }
    const dot = mesh(shapes.circle(0.03, 16), shine, 0.1, 0.13, EYE_RADIUS * 1.04);
    g.add(dot);
    return g;
  }

  const geometry = extrude(pupilShape(id), 0.07, 0.018, 32);
  g.add(named("pupil", mesh(geometry, ink, 0, 0, EYE_RADIUS * 0.97)));
  if (id === "plum-pupil") {
    // The stamen: a bead of brass in the middle of the blossom.
    g.add(named("stamen", mesh(shapes.sphere(0.05, 16, 12), brass(), 0, 0, EYE_RADIUS * 1.04)));
  }
  if (id === "cat-pupil") {
    // A cat's eye brings its own yellow-green iris, laid just above any other.
    g.add(named("iris", irisCap(irisTexture(157, "#b6c43a", "#4d5a10", "#eef3a0"), 1.009)));
  }
  return g;
}

// ----------------------------------------------------------------- eyewear

function buildMonocle(): THREE.Object3D {
  const metal = brass();
  const rim = mesh(shapes.torus(0.5, 0.045, 14, 72), metal, 0, 0, 0.72);
  const lens = mesh(
    shapes.circle(0.48, 48),
    phys(0xffffff, { roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.12, depthWrite: false }),
    0, 0, 0.74,
  );
  const hinge = mesh(shapes.sphere(0.06, 14, 10), metal, -0.34, -0.36, 0.72);
  const links = chain([
    new THREE.Vector3(-0.36, -0.38, 0.72),
    new THREE.Vector3(-0.55, -0.75, 0.6),
    new THREE.Vector3(-0.62, -1.05, 0.42),
    new THREE.Vector3(-0.78, -1.2, 0.3),
  ], metal, 0.03);
  return group(named("glass", group(rim, lens)), hinge, links);
}

function buildVenetianMask(): THREE.Object3D {
  const outline = new THREE.Shape();
  outline.moveTo(-0.9, 0.1);
  outline.bezierCurveTo(-0.85, 0.5, -0.35, 0.62, 0, 0.5);
  outline.bezierCurveTo(0.35, 0.62, 0.85, 0.5, 0.9, 0.1);
  outline.bezierCurveTo(0.8, -0.35, 0.35, -0.55, 0, -0.42);
  outline.bezierCurveTo(-0.35, -0.55, -0.8, -0.35, -0.9, 0.1);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, 0.43, 0.42, 0, Math.PI * 2, false, 0);
  outline.holes.push(hole);

  const geometry = extrude(outline, 0.04, 0.012, 48);
  // Curve it round the eye, so it reads as a mask and not a sign.
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    position.setZ(i, position.getZ(i) - 0.32 * (x * x) - 0.12 * (y * y));
  }
  geometry.computeVertexNormals();

  const face = mesh(geometry, std(0xd4b062, 0.85, 0.3, { envMapIntensity: 1.2 }), 0, 0, 0.7);

  const trimPoints = outline.getSpacedPoints(80).map(p =>
    new THREE.Vector3(p.x, p.y, 0.72 - 0.32 * p.x * p.x - 0.12 * p.y * p.y));
  const trim = mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPoints, true), 160, 0.022, 6, true),
    std(0x7d1f33, 0.3, 0.35),
  );

  const jewel = mesh(shapes.sphere(0.07, 18, 12), glaze(0xb3122d, 0.05), 0, 0.5, 0.66);

  const featherShape = new THREE.Shape();
  featherShape.moveTo(0, 0);
  featherShape.bezierCurveTo(0.14, 0.2, 0.16, 0.55, 0.02, 0.85);
  featherShape.bezierCurveTo(-0.1, 0.55, -0.1, 0.2, 0, 0);
  const featherMaterial = std(0x6b2c6e, 0, 0.7, { side: THREE.DoubleSide });
  const feathers = group();
  for (const [x, rot, scale, color] of [[0.62, -0.5, 1, 0x6b2c6e], [0.72, -0.85, 0.8, 0x2d2a54]] as const) {
    const m = mesh(extrude(featherShape, 0.01, 0.004), color === 0x6b2c6e ? featherMaterial : std(color, 0, 0.7), x, 0.38, 0.55);
    m.rotation.z = rot;
    m.scale.setScalar(scale);
    // Living (2026-12-09): the plumes stir.
    feathers.add(life(m, { kind: "rock", axis: "z", amp: 0.12, speed: 0.6, phase: x * 9 }));
  }
  return group(face, trim, jewel, feathers);
}


function buildRoundGlasses(): THREE.Object3D {
  const acetate = glaze(0x2a2522, 0.18);
  const rim = mesh(shapes.torus(0.5, 0.055, 16, 72), acetate, 0, 0, 0.74);
  const lens = mesh(shapes.circle(0.48, 48), tintedLens(0xffffff, 0.1), 0, 0, 0.76);
  const hinge = mesh(shapes.box(0.1, 0.07, 0.06), acetate, -0.53, 0.06, 0.72);
  const temple = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.56, 0.06, 0.7), new THREE.Vector3(-0.8, 0.08, 0.45), new THREE.Vector3(-0.92, 0.04, 0.1),
  ]), 24, 0.025, 8), acetate);
  const pins = [-0.38, 0.38].map(x => mesh(shapes.sphere(0.022, 10, 8), brass(), x, 0.3, 0.77));
  return named("glasses", group(rim, lens, hinge, temple, ...pins));
}

function buildCatEyeGlasses(): THREE.Object3D {
  const outline = new THREE.Shape();
  outline.moveTo(-0.62, 0.02);
  outline.bezierCurveTo(-0.62, -0.38, -0.2, -0.56, 0.12, -0.5);
  outline.bezierCurveTo(0.5, -0.44, 0.66, -0.2, 0.68, 0.06);
  outline.bezierCurveTo(0.74, 0.22, 0.86, 0.38, 0.92, 0.52);
  outline.bezierCurveTo(0.6, 0.5, 0.3, 0.5, 0, 0.47);
  outline.bezierCurveTo(-0.36, 0.45, -0.62, 0.36, -0.62, 0.02);
  const hole = new THREE.Path();
  hole.absellipse(0.02, 0, 0.45, 0.42, 0, Math.PI * 2, false, 0);
  outline.holes.push(hole);
  const frame = mesh(bendToEye(extrude(outline, 0.05, 0.014, 48), 0.22, 0.08), glaze(0x1c1a1b, 0.12), 0, 0, 0.75);
  const lens = mesh(shapes.circle(0.44, 48), tintedLens(0xf3d6dc, 0.14), 0.02, 0, 0.76);
  const stones = group();
  for (const [x, y] of [[0.84, 0.44], [0.74, 0.36], [0.64, 0.3]] as const) {
    stones.add(mesh(shapes.sphere(0.03, 12, 8), brass(), x, y, 0.75 - 0.22 * x * x + 0.04));
  }
  return named("glasses", group(named("frame", frame), lens, named("stones", stones)));
}

function buildAviatorShades(): THREE.Object3D {
  const outline = new THREE.Shape();
  outline.moveTo(-0.5, 0.3);
  outline.bezierCurveTo(-0.2, 0.36, 0.25, 0.36, 0.52, 0.28);
  outline.bezierCurveTo(0.62, 0.05, 0.5, -0.36, 0.18, -0.5);
  outline.bezierCurveTo(-0.08, -0.6, -0.48, -0.42, -0.56, -0.08);
  outline.bezierCurveTo(-0.6, 0.1, -0.56, 0.24, -0.5, 0.3);
  const lens = mesh(new THREE.ShapeGeometry(outline, 32), tintedLens(0x1f2a24, 0.74), 0, 0, 0.78);
  const gold = brass();
  const wire = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    outline.getSpacedPoints(80).map(p => new THREE.Vector3(p.x, p.y, 0.78)), true), 160, 0.018, 6, true), gold);
  const bar = mesh(shapes.cylinder(0.014, 0.014, 0.7, 8), gold, -0.12, 0.42, 0.77);
  bar.rotation.z = Math.PI / 2;
  const temple = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.56, 0.28, 0.76), new THREE.Vector3(-0.82, 0.3, 0.5), new THREE.Vector3(-0.92, 0.22, 0.12),
  ]), 24, 0.016, 6), gold);
  return named("glasses", group(lens, wire, bar, temple));
}

function buildHeartShades(): THREE.Object3D {
  const outline = heartPath(new THREE.Shape(), 2.35, 0, 0.05) as THREE.Shape;
  const hole = heartPath(new THREE.Path(), 1.85, 0, 0.06);
  outline.holes.push(hole as THREE.Path);
  const frame = mesh(bendToEye(extrude(outline, 0.05, 0.014, 48), 0.2, 0.08), glaze(0xc1272d, 0.15), 0, 0, 0.76);
  const lensShape = heartPath(new THREE.Shape(), 1.9, 0, 0.06) as THREE.Shape;
  const lens = mesh(new THREE.ShapeGeometry(lensShape, 32), tintedLens(0xe2627a, 0.42), 0, 0, 0.78);
  return named("glasses", group(named("frame", frame), named("lens", lens)));
}

function buildPiratePatch(): THREE.Object3D {
  const outline = new THREE.Shape();
  outline.absellipse(0, -0.02, 0.5, 0.43, 0, Math.PI * 2, false, 0.15);
  const leather = std(0x151515, 0.1, 0.62);
  const patch = mesh(bendToEye(extrude(outline, 0.04, 0.014, 48), 0.5, 0.4), leather, 0, 0, 0.78);
  const stitch = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    outline.getSpacedPoints(64).map(p => new THREE.Vector3(p.x * 0.88, p.y * 0.88 - 0.002, 0.81 - 0.5 * (p.x * 0.88) ** 2 - 0.4 * (p.y * 0.88) ** 2)), true),
    128, 0.008, 4, true), std(0x5a5550, 0, 0.7));
  const straps = group();
  for (const [x0, y0, x1, y1] of [[-0.36, 0.28, -0.98, 0.72], [0.4, 0.26, 0.98, 0.62]] as const) {
    const a = new THREE.Vector3(x0, y0, 0.72);
    const b = new THREE.Vector3(x1, y1, 0.28);
    const strap = mesh(shapes.box(0.06, a.distanceTo(b), 0.015), leather);
    strap.position.copy(a).add(b).multiplyScalar(0.5);
    strap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    straps.add(strap);
  }
  return group(named("patch", group(patch, stitch)), straps);
}

function buildLongLashes(): THREE.Object3D {
  const ink = std(0x111111, 0.1, 0.4);
  const g = group();
  const count = 7;
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const a = THREE.MathUtils.degToRad(35 + 110 * t);
    const length = 0.2 + 0.08 * Math.sin(Math.PI * t);
    const root = new THREE.Vector3(Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0);
    root.z = Math.sqrt(EYE_RADIUS * EYE_RADIUS - root.x * root.x - root.y * root.y);
    const out = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    const curve = new THREE.QuadraticBezierCurve3(
      root,
      root.clone().addScaledVector(out, length * 0.6).add(new THREE.Vector3(0, 0, 0.12)),
      root.clone().addScaledVector(out, length).add(new THREE.Vector3(0, length * 0.45, 0.08)),
    );
    g.add(named(`lash${i}`, mesh(taperedTube(curve, u => 0.02 * (1 - u * 0.75), 16, 8), ink)));
  }
  return g;
}

// -------------------------------------------------------------------- head


function buildBeret(): THREE.Object3D {
  const felt = yarn(std(0xffffff, 0, 0.96, { map: feltTexture(5, "#3c3a3b", "#8a8789") }), { kind: "felt" });
  const crown = mesh(shapes.sphere(0.8, 48, 24), felt, 0, 0.1, 0);
  crown.scale.set(1, 0.36, 1);
  const band = mesh(shapes.torus(0.5, 0.07, 12, 56), std(0x2b2a2b, 0, 0.9), 0, -0.02, 0);
  band.rotation.x = Math.PI / 2;
  const stalk = mesh(shapes.cylinder(0.025, 0.04, 0.13, 12), felt, 0, 0.43, 0);
  const g = named("hat", group(crown, band, named("stalk", stalk)));
  g.rotation.set(0.06, 0, -0.2);
  return g;
}

function buildBaseballCap(): THREE.Object3D {
  const cloth = std(0x26344f, 0, 0.85);
  const crown = mesh(shapes.sphere(0.55, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
  crown.scale.set(1.08, 0.9, 1.12);
  // Six panels, by their seams.
  const seams = group();
  for (let i = 0; i < 3; i += 1) {
    const seam = mesh(shapes.torus(0.552, 0.007, 6, 48, Math.PI), std(0x1b253a, 0, 0.8));
    seam.rotation.y = (i / 3) * Math.PI;
    seam.scale.set(1.08, 0.9, 1.12);
    seams.add(seam);
  }
  const button = mesh(shapes.sphere(0.05, 14, 10), cloth, 0, 0.5, 0);
  const brimShape = new THREE.Shape();
  brimShape.absellipse(0, 0, 0.56, 0.46, 0, Math.PI, false, 0);
  const brim = mesh(extrude(brimShape, 0.03, 0.012), std(0x1f2b42, 0, 0.8), 0, 0.03, 0.46);
  brim.rotation.x = Math.PI / 2 + 0.12;
  brim.scale.set(1, 1, 1);
  const g = named("hat", group(crown, seams, named("button", button), brim));
  g.rotation.y = 0.25;
  return g;
}

function buildSteamerHat(): THREE.Object3D {
  const slats = paint(512, 64, 7, (ctx, rand, w, h) => {
    ctx.fillStyle = "#d9b77c";
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6) {
      ctx.fillStyle = `rgba(150,110,52,${0.25 + rand() * 0.2})`;
      ctx.fillRect(x, 0, 1.4, h);
    }
  }, [2, 1]);
  const weave = paint(256, 256, 9, (ctx, _rand, w, h) => {
    ctx.fillStyle = "#e0c086";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(140,98,44,0.55)";
    ctx.lineWidth = 2;
    for (let i = -h; i < w; i += 12) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke();
    }
  });
  const bamboo = std(0xffffff, 0, 0.7, { map: slats, side: THREE.DoubleSide });
  const walls = mesh(shapes.cylinder(0.6, 0.62, 0.3, 56, 1, true), bamboo, 0, 0.15, 0);
  const lid = mesh(shapes.cylinder(0.63, 0.63, 0.05, 56), [
    std(0xc9a46a, 0, 0.7), std(0xffffff, 0, 0.75, { map: weave }), std(0xc9a46a, 0, 0.7),
  ], 0, 0.32, 0);
  const rimMaterial = std(0xb8925a, 0, 0.6);
  const rimTop = mesh(shapes.torus(0.63, 0.035, 10, 64), rimMaterial, 0, 0.3, 0);
  rimTop.rotation.x = Math.PI / 2;
  const rimBottom = mesh(shapes.torus(0.62, 0.035, 10, 64), rimMaterial, 0, 0.02, 0);
  rimBottom.rotation.x = Math.PI / 2;
  const red = glaze(0xc0262d, 0.3);
  const knot = mesh(shapes.sphere(0.06, 14, 10), red, 0.42, 0.14, 0.46);
  const tassel = mesh(shapes.cone(0.05, 0.22, 12), std(0xc0262d, 0, 0.8), 0.42, -0.02, 0.46);
  tassel.rotation.z = Math.PI;
  // Living (2026-12-09): a steamer still steaming: it rises through the lid's weave.
  life(lid,
    { kind: "emit", what: "steam", at: [0.12, 0.05, 0.05], size: 0.09, colour: 0xffffff, rate: 2.2 },
    { kind: "emit", what: "steam", at: [-0.2, 0.05, -0.1], size: 0.08, colour: 0xffffff, rate: 1.6 },
    { kind: "voice", sound: "wood" });
  return group(walls, lid, rimTop, rimBottom, knot, life(tassel, { kind: "rock", axis: "x", amp: 0.12, speed: 0.8 }));
}

function buildHeadphones(): THREE.Object3D {
  const metal = chrome();
  const band = mesh(shapes.torus(0.64, 0.045, 12, 64, Math.PI), metal, 0, -0.08, 0);
  band.rotation.y = Math.PI / 2;
  const pad = mesh(shapes.torus(0.66, 0.06, 12, 40, Math.PI * 0.5), std(0x2b2b2e, 0, 0.6), 0, -0.08, 0);
  pad.rotation.set(0, Math.PI / 2, Math.PI * 0.25);
  const cups = group();
  for (const side of [1, -1]) {
    const shellMat = std(0x2f3033, 0.3, 0.45);
    const cup = mesh(shapes.cylinder(0.27, 0.27, 0.14, 40), shellMat, 0, -0.32, 0.68 * side);
    cup.rotation.x = Math.PI / 2;
    const rim = mesh(shapes.torus(0.27, 0.025, 10, 48), metal, 0, -0.32, 0.75 * side);
    const cushion = mesh(shapes.torus(0.2, 0.075, 14, 40), std(0x1c1c1e, 0, 0.75), 0, -0.32, 0.58 * side);
    const yoke = mesh(shapes.torus(0.3, 0.02, 8, 32, Math.PI), metal, 0, -0.32, 0.68 * side);
    yoke.rotation.set(0, Math.PI / 2, 0);
    cups.add(cup, rim, cushion, yoke);
    // Living (2026-12-08): a level meter on each cup, jumping to the music.
    const lit = std(0x7fe9ff, 0, 0.3, { emissive: 0x3fd8ff, emissiveIntensity: 1.4 });
    for (let i = 0; i < 5; i += 1) {
      const bar = mesh(shapes.box(0.032, 0.16, 0.012), lit, -0.1 + i * 0.05, -0.32, 0.758 * side);
      bar.geometry.translate(0, 0.08, 0);
      bar.position.y -= 0.08;
      cups.add(life(bar, { kind: "level", speed: 2.2 + i * 0.37, phase: i * 1.3 + (side > 0 ? 0 : 0.6) }));
    }
  }
  return group(band, pad, cups);
}

/*
 * Earmuffs (Chi, 2026-11-27): what she wears while the page has no
 * microphone, so the reader can see why she is not listening. Not a shop
 * piece and never sold: the scene puts them on over her head slot
 * (setEarmuffs) and takes them off when a microphone opens. Two fluffy
 * muffs, their surface pushed out by a little seeded noise, on a soft band.
 */
function fluff(radius: number, seed: number, material: THREE.Material) {
  const ball = shapes.icosahedron(radius, 6).getAttribute("position");
  const rand = seeded(seed);
  const point = new THREE.Vector3();
  /* Each corner once, so that it is round: with three to a triangle every one of them showed through its fur. */
  const known = new Map<string, number>(), points: number[] = [], index: number[] = [];
  for (let i = 0; i < ball.count; i += 1) {
    point.fromBufferAttribute(ball, i);
    const key = `${point.x.toFixed(4)},${point.y.toFixed(4)},${point.z.toFixed(4)}`;
    let corner = known.get(key);
    if (corner === undefined) {
      corner = known.size;
      known.set(key, corner);
      point.multiplyScalar(1 + (rand() - 0.5) * 0.05);
      points.push(point.x, point.y, point.z);
    }
    index.push(corner);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function buildEarmuffs(): THREE.Object3D {
  const plush = yarn(phys(0xf0b6ca, { roughness: 0.92, sheen: 1, sheenRoughness: 0.55, sheenColor: 0xffffff }), { kind: "pile" });
  /* Facing the reader, as she is mostly seen: a muff either side of the top
     of her shell and the band arched between them, so it reads as earmuffs
     from the front rather than one pompom (a pair worn front and back). */
  const band = mesh(shapes.torus(0.62, 0.055, 12, 56, Math.PI), std(0xe9a9bf, 0, 0.6), 0, 0.04, 0.1);
  const muffs = group();
  for (const side of [1, -1]) {
    const muff = fluff(0.36, side > 0 ? 71 : 72, plush);
    muff.position.set(0.62 * side, 0.04, 0.1);
    muff.scale.set(0.78, 1, 1);
    muffs.add(muff);
  }
  return group(band, muffs);
}

/** The earmuffs on their mount, ready to add to her model. */
export function buildEarmuffsPiece(): THREE.Object3D {
  const anchor = headAnchor();
  anchor.add(buildEarmuffs());
  anchor.scale.setScalar(1.2);
  anchor.userData.yumiEarmuffs = true;
  return anchor;
}

function buildHairComb(): THREE.Object3D {
  const s = new THREE.Shape();
  s.moveTo(-0.46, 0);
  s.bezierCurveTo(-0.5, 0.35, -0.3, 0.72, 0, 0.8);
  s.bezierCurveTo(0.3, 0.72, 0.5, 0.35, 0.46, 0);
  s.lineTo(-0.46, 0);
  // Pierced work: a rosette and a ring of drops.
  const holes: Array<[number, number, number]> = [
    [0, 0.42, 0.11], [-0.24, 0.3, 0.06], [0.24, 0.3, 0.06], [-0.13, 0.6, 0.05], [0.13, 0.6, 0.05],
    [-0.32, 0.12, 0.045], [0.32, 0.12, 0.045], [0, 0.17, 0.05],
  ];
  for (const [x, y, r] of holes) {
    const h = new THREE.Path();
    h.absarc(x, y, r, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  const shell = paint(256, 256, 13, (ctx, rand, w, h) => {
    ctx.fillStyle = "#3b2418";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 8 + rand() * 30;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(201,128,52,0.55)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  shell.repeat.set(1.2, 1.2);
  const tortoise = phys(0xffffff, { map: shell, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  const plate = mesh(extrude(s, 0.035, 0.01, 32), tortoise);
  const teeth = group();
  for (let i = 0; i < 9; i += 1) {
    teeth.add(mesh(shapes.box(0.035, 0.26, 0.03), tortoise, -0.4 + i * 0.1, -0.12, 0));
  }
  const g = named("hat", group(plate, teeth));
  g.position.set(0.05, 0, -0.18);
  g.rotation.x = -0.18;
  return g;
}

// -------------------------------------------------------------------- neck


function buildSilkScarf(): NeckPiece {
  const silk = phys(0xffffff, {
    map: stripes(17, "#7d1f33", "#efe3cf", 34, 8, 1), roughness: 0.42, sheen: 1, sheenColor: 0xffd9e0, sheenRoughness: 0.5,
    side: THREE.DoubleSide,
  });
  const band = clothBand(silk, 0.34, 0.05);
  const knot = mesh(shapes.sphere(0.14, 20, 14), silk);
  knot.scale.set(1.2, 0.9, 0.7);
  const left = tail(0.62, 0.22, silk);
  left.rotation.set(-0.35, 0, 0.42);
  const right = tail(0.5, 0.2, silk);
  right.rotation.set(-0.3, 0, -0.32);
  right.position.x = 0.04;
  return { band, front: group(knot, left, right) };
}

function buildLeatherStrap(): NeckPiece {
  const leather = phys(0x7a4a2a, { roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const band = clothBand(leather, 0.2, 0.035);
  const thread = std(0xe8dcc0, 0, 0.8);
  const stitches = group();
  for (const z of [-0.075, 0.075]) {
    const s = ellipseRing(TUBE_RADIUS + 0.06, TUBE_FRONT + 0.06, 0.006, thread);
    s.position.z = z;
    stitches.add(s);
  }
  const frameShape = roundedRect(0.28, 0.32, 0.05);
  const inner = roundedRect(0.18, 0.22, 0.03);
  frameShape.holes.push(new THREE.Path(inner.getPoints()));
  const metal = brass();
  const buckle = mesh(extrude(frameShape, 0.03, 0.01), metal, 0, 0, 0.02);
  const prong = mesh(shapes.cylinder(0.014, 0.014, 0.24, 8), metal, 0, 0, 0.05);
  prong.rotation.z = Math.PI / 2;
  const bandGroup = group(band, stitches);
  return { band: bandGroup, front: group(buckle, named("prong", prong)) };
}

function buildSilkKnot(): NeckPiece {
  const silk = phys(0xffffff, {
    map: stripes(19, "#5f7046", "#7b8c5c", 18, 4, 0.4), roughness: 0.4, sheen: 1, sheenColor: 0xe6f0c8, sheenRoughness: 0.45,
    side: THREE.DoubleSide,
  });
  const band = clothBand(silk, 0.24, 0.045);
  const loops = group();
  for (const side of [-1, 1]) {
    const loop = mesh(shapes.torus(0.12, 0.045, 10, 28), silk, 0.14 * side, 0.02, 0);
    loop.scale.set(1.25, 0.75, 0.5);
    loop.rotation.z = 0.35 * side;
    loops.add(named(`loop${side < 0 ? 0 : 1}`, loop));
  }
  const centre = mesh(shapes.sphere(0.075, 16, 12), silk, 0, 0, 0.03);
  const left = tail(0.34, 0.12, silk);
  left.rotation.set(-0.2, 0, 0.25);
  const right = tail(0.3, 0.12, silk);
  right.rotation.set(-0.2, 0, -0.3);
  return { band, front: group(loops, centre, left, right) };
}

// --------------------------------------------------------------------- pins

function buildOrchidClip(): THREE.Object3D {
  const petal = phys(0xe2b2e6, { roughness: 0.35, sheen: 1, sheenColor: 0xffffff, clearcoat: 0.3 });
  const sepal = phys(0xcf94d8, { roughness: 0.4, sheen: 0.8, sheenColor: 0xffffff });
  const parts: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const p = mesh(shapes.sphere(0.16, 24, 16), petal, 0.15 * side, 0.03, 0.02);
    p.scale.set(1, 0.92, 0.18);
    parts.push(named(side < 0 ? "petal0" : "petal1", p));
    const s = mesh(shapes.sphere(0.12, 20, 14), sepal, 0.1 * side, -0.14, 0);
    s.scale.set(0.55, 1.1, 0.16);
    s.rotation.z = 0.7 * side;
    parts.push(named(side < 0 ? "sepal0" : "sepal1", s));
  }
  const top = mesh(shapes.sphere(0.12, 20, 14), sepal, 0, 0.17, 0);
  top.scale.set(0.6, 1.1, 0.16);
  const lip = mesh(shapes.sphere(0.075, 18, 12), glaze(0xa0306f, 0.3), 0, -0.06, 0.06);
  lip.scale.set(1, 0.85, 0.6);
  const column = mesh(shapes.sphere(0.035, 12, 10), std(0xf6eed8, 0, 0.4), 0, 0.03, 0.07);
  const pollen = mesh(shapes.sphere(0.02, 10, 8), std(0xf2c230, 0, 0.4), 0, 0.0, 0.09);
  const clip = mesh(shapes.box(0.42, 0.06, 0.03), brass(), 0, 0, -0.04);
  return group(...parts, named("top", top), named("lip", lip), named("column", column), named("pollen", pollen), clip);
}

function buildLavenderBrooch(): THREE.Object3D {
  const stem = std(0x6f8a52, 0, 0.7);
  const buds = [std(0x8f7bc0, 0, 0.6), std(0x7461ab, 0, 0.6), std(0xa894d4, 0, 0.6)];
  const budGeometry = shapes.sphere(0.03, 10, 8);
  const g = group();
  for (const [angle, length] of [[-0.32, 0.5], [0, 0.58], [0.3, 0.52]] as const) {
    // Living (2026-12-09): the sprigs sway in a breeze, each a little behind the last.
    const sprig = life(group(), { kind: "rock", axis: "z", amp: 0.08, speed: 0.45, phase: angle * 6 }, { kind: "voice", sound: "rustle" });
    sprig.rotation.z = angle;
    sprig.add(mesh(shapes.cylinder(0.01, 0.012, length, 6), stem, 0, length / 2, 0));
    for (let i = 0; i < 11; i += 1) {
      const y = length * 0.55 + i * (length * 0.045);
      const side = i % 2 ? 1 : -1;
      const b = mesh(budGeometry, buds[i % 3], 0.022 * side, y, 0.01 * (i % 3));
      b.scale.set(1, 1.5, 1);
      sprig.add(b);
    }
    g.add(sprig);
  }
  const ribbon = std(0xf1e6cf, 0, 0.6);
  for (const side of [-1, 1]) {
    const loop = mesh(shapes.sphere(0.06, 16, 10), ribbon, 0.06 * side, 0.1, 0.03);
    loop.scale.set(1.2, 0.6, 0.35);
    loop.rotation.z = 0.5 * side;
    const end = mesh(shapes.sphere(0.04, 12, 8), ribbon, 0.035 * side, 0.03, 0.03);
    end.scale.set(0.5, 1.4, 0.3);
    end.rotation.z = -0.4 * side;
    g.add(loop, end);
  }
  g.add(mesh(shapes.sphere(0.03, 10, 8), ribbon, 0, 0.08, 0.04));
  g.position.y = -0.28;
  return group(g);
}

function buildLemonBrooch(): THREE.Object3D {
  const peel = glaze(0xf0d241, 0.25);
  const lemon = mesh(shapes.sphere(0.17, 32, 20), peel);
  lemon.scale.set(1.25, 0.9, 0.7);
  const tips = [-1, 1].map(side => mesh(shapes.sphere(0.045, 12, 10), peel, 0.21 * side, 0, 0));
  const leaf = mesh(shapes.sphere(0.1, 20, 12), glaze(0x4f8a3c, 0.3), -0.1, 0.16, 0.03);
  leaf.scale.set(1.5, 0.5, 0.18);
  leaf.rotation.z = 0.5;
  const blossom = group();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const p = mesh(shapes.sphere(0.03, 10, 8), std(0xfbf7ee, 0, 0.5), Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0);
    p.scale.z = 0.4;
    blossom.add(p);
  }
  blossom.add(mesh(shapes.sphere(0.015, 8, 6), std(0xe8b923, 0, 0.5), 0, 0, 0.012));
  blossom.position.set(0.06, 0.17, 0.06);
  return group(named("lemon", lemon), named("tip0", tips[0]), named("tip1", tips[1]), named("leaf", leaf), named("blossom", blossom));
}

function buildSunBrooch(): THREE.Object3D {
  const gold = brass();
  const disc = mesh(shapes.cylinder(0.16, 0.16, 0.05, 48), glaze(0xe7a531, 0.2));
  disc.rotation.x = Math.PI / 2;
  const ring = mesh(shapes.torus(0.165, 0.022, 10, 48), gold);
  const centre = mesh(shapes.sphere(0.08, 20, 14), glaze(0xd2491f, 0.2), 0, 0, 0.03);
  centre.scale.z = 0.5;
  const rays = group();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const long = i % 2 === 0;
    const ray = mesh(shapes.cone(0.045, long ? 0.17 : 0.11, 8), gold);
    const r = 0.18 + (long ? 0.085 : 0.055);
    ray.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    ray.rotation.z = a - Math.PI / 2;
    ray.scale.z = 0.4;
    rays.add(ray);
  }
  // Living (2026-12-09): the rays turn slowly round the sun.
  return group(disc, ring, centre, life(rays, { kind: "spin", axis: "z", speed: 0.3 }));
}

// ------------------------------------------------------------------- mouth

/* Baked things crunch under a finger (livingPieces.ts, voice). */
const CRUNCH: LifeMark = { kind: "voice", sound: "crunch" };

/* Mouth pieces and charms hang: their origin is where they are held, and
   they fall away below it. */

function buildBubbleTea(): THREE.Object3D {
  const plastic = phys(0xffffff, { roughness: 0.05, transparent: true, opacity: 0.26, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  const cup = mesh(shapes.cylinder(0.22, 0.17, 0.6, 40, 1, true), plastic, 0, -0.42, 0);
  const tea = mesh(shapes.cylinder(0.205, 0.18, 0.4, 40), std(0xcfa47c, 0, 0.35), 0, -0.36, 0);
  // The pearls sit in the bottom of the cup, against the plastic, where they can be seen.
  const syrup = mesh(shapes.cylinder(0.15, 0.14, 0.15, 32), std(0x7a4a2a, 0, 0.3), 0, -0.64, 0);
  const pearls = group();
  const pearl = glaze(0x231612, 0.15);
  const pearlGeometry = shapes.sphere(0.042, 12, 10);
  for (const [y, count, offset] of [[-0.68, 12, 0], [-0.6, 12, 0.26]] as const) {
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + offset;
      pearls.add(mesh(pearlGeometry, pearl, Math.cos(a) * 0.135, y, Math.sin(a) * 0.135));
    }
  }
  const rim = mesh(shapes.torus(0.22, 0.015, 8, 48), plastic, 0, -0.12, 0);
  rim.rotation.x = Math.PI / 2;
  const lid = mesh(shapes.sphere(0.22, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), plastic, 0, -0.12, 0);
  lid.scale.y = 0.4;
  const straw = mesh(shapes.cylinder(0.028, 0.028, 0.7, 12), std(0x161616, 0, 0.3), 0.06, -0.1, 0);
  straw.rotation.z = -0.18;
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), -0.2, -0.16, 0);
  // Living (2026-12-08): the pearls drift round and bob; bubbles rise in the tea.
  life(pearls, { kind: "spin", axis: "y", speed: 0.7 }, { kind: "bob", amp: 0.012, speed: 0.55 });
  life(tea, { kind: "emit", what: "bubbles", at: [0.05, -0.12, 0.12], size: 0.028, colour: 0xfff3e0, rate: 0.8 });
  const g = group(cup, tea, syrup, pearls, rim, lid, straw, loop);
  g.position.x = 0.2;
  return group(g);
}

function buildPineappleCake(): THREE.Object3D {
  const top = paint(256, 256, 29, (ctx, _rand, w, h) => {
    ctx.fillStyle = "#e0ad5c";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(150,90,30,0.65)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.58, w * 0.18, h * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i += 1) {
      ctx.beginPath(); ctx.moveTo(w / 2 + i * 18 - 40, h * 0.36); ctx.lineTo(w / 2 + i * 18 + 40, h * 0.82); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w / 2 + i * 18 + 40, h * 0.36); ctx.lineTo(w / 2 + i * 18 - 40, h * 0.82); ctx.stroke();
    }
    ctx.lineWidth = 5;
    for (const dx of [-24, 0, 24]) {
      ctx.beginPath(); ctx.moveTo(w / 2, h * 0.34); ctx.lineTo(w / 2 + dx, h * 0.14); ctx.stroke();
    }
  });
  top.repeat.set(2.2, 2.2);
  top.offset.set(0.5, 0.5);
  const crust = std(0xd59a49, 0, 0.6);
  const face = std(0xffffff, 0, 0.55, { map: top });
  const cake = mesh(extrude(roundedRect(0.44, 0.44, 0.07), 0.16, 0.035, 12), [face, crust], 0.08, -0.36, 0);
  cake.rotation.set(0.25, -0.35, 0.12);
  const loop = mesh(shapes.torus(0.07, 0.018, 8, 20), brass(), -0.14, -0.12, 0);
  return life(group(named("cake", cake), loop), CRUNCH);
}

function buildSoupDumpling(): THREE.Object3D {
  const geometry = shapes.sphere(0.22, 64, 32);
  const p = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    const t = Math.max(0, v.y / 0.22);
    const a = Math.atan2(v.z, v.x);
    const pleat = 1 + 0.08 * Math.sin(a * 16) * t;
    const pinch = 1 - 0.55 * t * t;
    v.x *= pleat * pinch;
    v.z *= pleat * pinch;
    v.y = v.y < -0.12 ? -0.12 : v.y * (1 + 0.25 * t);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  const dough = phys(0xf1dfc0, { roughness: 0.5, sheen: 0.6, sheenColor: 0xffffff });
  const dumpling = mesh(geometry, dough, 0.12, -0.32, 0.04);
  const porcelain = glaze(0x9fc2b3, 0.15);
  const bowl = mesh(shapes.sphere(0.26, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), porcelain, 0.12, -0.4, 0);
  bowl.scale.set(1.15, 0.45, 0.9);
  (bowl.material as THREE.Material).side = THREE.DoubleSide;
  const handle = mesh(shapes.box(0.34, 0.045, 0.07), porcelain, -0.18, -0.3, 0);
  handle.rotation.z = -0.5;
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), -0.32, -0.18, 0);
  // Living (2026-12-08): the dumpling breathes, its steam curls up.
  life(dumpling, { kind: "breathe", amp: 0.035, speed: 0.35 });
  return life(group(dumpling, bowl, handle, loop), { kind: "emit", what: "steam", at: [0.12, -0.08, 0.06], size: 0.05, colour: 0xffffff });
}

function sesame(target: THREE.Object3D, count: number, place: (rand: Rand) => THREE.Vector3, seed: number) {
  const hull = std(0xf5ecd2, 0, 0.6);
  const geometry = shapes.sphere(0.012, 6, 4);
  const rand = seeded(seed);
  const seeds = new THREE.Group();
  for (let i = 0; i < count; i += 1) {
    const m = mesh(geometry, hull);
    m.position.copy(place(rand));
    m.scale.set(1, 1.8, 0.6);
    m.rotation.z = rand() * Math.PI;
    seeds.add(m);
  }
  target.add(bake(seeds));
}

function buildBagel(): THREE.Object3D {
  const crust = glaze(0xc98d4a, 0.45);
  const ring = mesh(shapes.torus(0.21, 0.11, 24, 48), crust, 0.12, -0.32, 0);
  ring.scale.z = 0.8;
  sesame(ring, 46, rand => {
    const a = rand() * Math.PI * 2;
    const b = (rand() - 0.5) * 1.6;
    return new THREE.Vector3(
      Math.cos(a) * (0.21 + Math.sin(b) * 0.11),
      Math.sin(a) * (0.21 + Math.sin(b) * 0.11),
      Math.cos(b) * 0.11 + 0.003,
    );
  }, 5);
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), 0.12, -0.04, 0);
  return life(group(named("bagel", ring), loop), CRUNCH);
}

function buildPretzel(): THREE.Object3D {
  const pts = [
    [-0.24, -0.02, 0], [-0.3, 0.12, 0.02], [-0.2, 0.24, 0.03], [-0.05, 0.16, 0.05],
    [0.05, 0.0, 0.07], [0.14, -0.16, 0.03], [0.24, -0.16, 0], [0.26, -0.02, -0.02],
    [0.18, 0.14, 0.0], [0.05, 0.18, 0.03], [-0.04, 0.02, 0.06], [-0.12, -0.16, 0.03],
    [-0.22, -0.18, 0], [-0.26, -0.08, 0], [-0.24, -0.02, 0],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal");
  const dough = glaze(0x7e4520, 0.35);
  const pretzel = mesh(new THREE.TubeGeometry(curve, 200, 0.055, 12, true), dough, 0.12, -0.34, 0);
  const salt = std(0xffffff, 0, 0.3);
  const rand = seeded(17);
  const saltGeometry = shapes.box(0.018, 0.018, 0.018);
  for (let i = 0; i < 26; i += 1) {
    const point = curve.getPointAt(rand());
    const grain = mesh(saltGeometry, salt, point.x, point.y + 0.03, point.z + 0.045);
    grain.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    pretzel.add(grain);
  }
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), 0.06, -0.06, 0);
  return life(group(named("dough", pretzel), loop), CRUNCH);
}

function buildPancakes(): THREE.Object3D {
  const g = group();
  const cake = std(0xd59a52, 0, 0.6);
  const edge = std(0xecc98c, 0, 0.7);
  for (let i = 0; i < 3; i += 1) {
    const c = mesh(shapes.cylinder(0.25, 0.25, 0.065, 40), [edge, cake, cake], 0, i * 0.07, 0);
    g.add(c);
  }
  const syrup = mesh(shapes.sphere(0.2, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    phys(0x9a4f12, { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.8 }), 0, 0.17, 0);
  syrup.scale.y = 0.12;
  const butter = mesh(shapes.box(0.09, 0.05, 0.09), std(0xf5dd8a, 0, 0.4), 0.02, 0.21, 0.02);
  butter.rotation.y = 0.4;
  // Living (2026-12-09): fresh off the griddle: steam rises and the butter slumps as it melts.
  life(butter, { kind: "breathe", amp: 0.08, speed: 0.35 }, { kind: "emit", what: "steam", at: [0, 0.06, 0], size: 0.06, colour: 0xfbf3e6, rate: 1.4 });
  const plate = mesh(shapes.cylinder(0.32, 0.28, 0.025, 48), glaze(0xf7f4ee, 0.15), 0, -0.045, 0);
  g.add(syrup, butter, plate);
  g.position.set(0.18, -0.42, 0);
  g.rotation.set(0.55, 0, 0.1);
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), -0.06, -0.12, 0);
  return group(g, loop);
}

function buildCroissant(): THREE.Object3D {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, -0.1, 0), new THREE.Vector3(-0.2, 0.06, 0.02), new THREE.Vector3(0, 0.12, 0.04),
    new THREE.Vector3(0.2, 0.06, 0.02), new THREE.Vector3(0.32, -0.1, 0),
  ]);
  // Fat in the middle, horns at the ends, and the rolled layers as ridges.
  const geometry = taperedTube(curve, t => {
    const body = 0.03 + 0.14 * Math.pow(Math.sin(Math.PI * t), 0.85);
    const ridge = 1 - 0.13 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2 * 5));
    return body * ridge;
  }, 96, 28);
  geometry.scale(1, 1, 0.82);
  const croissant = mesh(geometry, glaze(0xc77f36, 0.42), 0.2, -0.36, 0);
  croissant.rotation.z = 0.25;
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), 0.0, -0.06, 0);
  return life(group(named("croissant", croissant), loop), CRUNCH);
}

function buildBaguette(): THREE.Object3D {
  const crust = glaze(0xc98b45, 0.5);
  const bread = mesh(shapes.capsule(0.075, 0.72, 8, 20), crust);
  const scores = group();
  for (let i = 0; i < 4; i += 1) {
    const s = mesh(shapes.sphere(0.05, 12, 8), std(0xe9c48c, 0, 0.7), 0.045, -0.24 + i * 0.16, 0.05);
    s.scale.set(0.45, 1.5, 0.4);
    s.rotation.z = 0.5;
    scores.add(s);
  }
  const sleeveTex = paint(256, 128, 31, (ctx, _rand, w, h) => {
    ctx.fillStyle = "#efe4cf";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#284a8c"; ctx.fillRect(0, h * 0.55, w, 6);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, h * 0.55 + 6, w, 6);
    ctx.fillStyle = "#c2263a"; ctx.fillRect(0, h * 0.55 + 12, w, 6);
  });
  const sleeve = mesh(shapes.cylinder(0.1, 0.11, 0.36, 24, 1, true), std(0xffffff, 0, 0.85, { map: sleeveTex, side: THREE.DoubleSide }), 0, -0.2, 0);
  const g = group(named("bread", group(bread, scores)), sleeve);
  g.position.set(0.22, -0.42, 0.02);
  g.rotation.z = 0.5;
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), 0.0, -0.06, 0);
  return group(g, loop);
}

function buildMacarons(): THREE.Object3D {
  const g = group();
  const colours = [0xe9a7b8, 0xb7d38a, 0xb8a3dc];
  colours.forEach((colour, i) => {
    const shell = phys(colour, { roughness: 0.55, sheen: 0.4, sheenColor: 0xffffff });
    const m = group();
    for (const side of [-1, 1]) {
      const half = mesh(shapes.sphere(0.14, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), shell, 0, 0.035 * side, 0);
      half.scale.y = 0.5 * side;
      m.add(half);
      // The ruffled foot at each shell's rim.
      const foot = mesh(shapes.torus(0.135, 0.016, 8, 32), shell, 0, 0.03 * side, 0);
      foot.rotation.x = Math.PI / 2;
      m.add(foot);
    }
    m.add(mesh(shapes.cylinder(0.12, 0.12, 0.05, 28), std(0xfaf3e6, 0, 0.6)));
    named(`macaron${i}`, m).position.set(0.06 * i, -0.17 * i, 0.03 * i);
    m.rotation.set(0.38, 0, 0.12 - i * 0.12);
    g.add(m);
  });
  g.position.set(0.16, -0.24, 0);
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), -0.04, -0.06, 0);
  return group(g, loop);
}

function cupAndSaucer(cupColour: THREE.ColorRepresentation, coffee: THREE.ColorRepresentation, small: boolean) {
  const porcelain = glaze(0xf7f4ee, 0.12);
  const outer = small ? glaze(cupColour, 0.18) : porcelain;
  const k = small ? 0.78 : 1;
  const cup = mesh(lathe([[0.001, 0], [0.11 * k, 0], [0.15 * k, 0.04], [0.18 * k, 0.16 * k], [0.19 * k, 0.24 * k], [0.18 * k, 0.24 * k], [0.17 * k, 0.16 * k], [0.14 * k, 0.05], [0.001, 0.05]]), outer);
  (cup.material as THREE.Material).side = THREE.DoubleSide;
  const surface = mesh(shapes.circle(0.168 * k, 32), std(coffee, 0, 0.2), 0, 0.2 * k, 0);
  surface.rotation.x = -Math.PI / 2;
  const rim = mesh(shapes.torus(0.188 * k, 0.008, 6, 48), brass(), 0, 0.24 * k, 0);
  rim.rotation.x = Math.PI / 2;
  const handle = mesh(shapes.torus(0.07 * k, 0.018, 8, 20, Math.PI * 1.3), outer, 0.2 * k, 0.12 * k, 0);
  handle.rotation.z = -Math.PI * 0.65;
  const saucer = mesh(lathe([[0.001, -0.02], [0.18, -0.02], [0.3, 0.02], [0.31, 0.03], [0.001, 0.0]]), porcelain);
  const saucerRim = mesh(shapes.torus(0.305, 0.007, 6, 64), brass(), 0, 0.028, 0);
  saucerRim.rotation.x = Math.PI / 2;
  return group(cup, surface, rim, handle, saucer, saucerRim);
}

function buildCafeCup(): THREE.Object3D {
  const g = cupAndSaucer(0xffffff, 0x3a2215, false);
  g.position.set(0.2, -0.4, 0);
  g.rotation.set(0.45, -0.3, 0.08);
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), -0.08, -0.12, 0);
  // Living (2026-12-08): steam spiralling off the coffee.
  return life(group(g, loop), { kind: "emit", what: "steam", at: [0.2, -0.17, 0.1], size: 0.05, colour: 0xffffff });
}

function buildEspresso(): THREE.Object3D {
  const g = cupAndSaucer(0x5a3522, 0xb98552, true);
  const spoon = mesh(shapes.box(0.22, 0.01, 0.03), chrome(), 0.12, 0.035, 0.16);
  spoon.rotation.y = -0.5;
  g.add(spoon);
  g.position.set(0.2, -0.38, 0);
  g.rotation.set(0.45, -0.3, 0.08);
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), -0.08, -0.12, 0);
  // Living (2026-12-08): the spoon stirs, the espresso steams.
  life(spoon, { kind: "rock", axis: "y", amp: 0.35, speed: 0.5 });
  return life(group(g, loop), { kind: "emit", what: "steam", at: [0.2, -0.22, 0.08], size: 0.042, colour: 0xffffff, rate: 1.2 });
}

function buildGelato(): THREE.Object3D {
  const waffle = paint(128, 128, 43, (ctx, _rand, w, h) => {
    ctx.fillStyle = "#d9a65d";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(140,90,40,0.7)";
    ctx.lineWidth = 3;
    for (let i = -h; i < w + h; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke();
    }
  });
  waffle.repeat.set(3, 2);
  const cone = mesh(shapes.cone(0.16, 0.46, 32, 1, true), std(0xffffff, 0, 0.7, { map: waffle, side: THREE.DoubleSide }), 0, -0.55, 0);
  cone.rotation.z = Math.PI;
  const scoop = mesh(shapes.sphere(0.19, 32, 20), phys(0xb2cb86, { roughness: 0.6, sheen: 0.5, sheenColor: 0xffffff }), 0, -0.26, 0);
  scoop.scale.y = 0.9;
  const lip = mesh(shapes.torus(0.16, 0.04, 10, 32), scoop.material as THREE.Material, 0, -0.33, 0);
  lip.rotation.x = Math.PI / 2;
  const nuts = group();
  const rand = seeded(47);
  for (let i = 0; i < 10; i += 1) {
    const a = rand() * Math.PI * 2;
    const b = rand() * 1.1;
    nuts.add(mesh(shapes.box(0.025, 0.02, 0.02), std(0x6f9a3c, 0, 0.6),
      Math.cos(a) * Math.sin(b) * 0.18, -0.26 + Math.cos(b) * 0.17, Math.sin(a) * Math.sin(b) * 0.18));
  }
  const wafer = mesh(shapes.box(0.05, 0.22, 0.02), std(0xe8c27c, 0, 0.6), 0.09, -0.08, 0.05);
  wafer.rotation.z = -0.35;
  // Living (2026-12-08): the scoop slumps a little as it melts; a drip runs off the lip.
  life(scoop, { kind: "breathe", amp: 0.018, speed: 0.22 });
  life(lip, { kind: "emit", what: "drip", at: [0.15, -0.02, 0.06], size: 0.034, colour: 0xc4d99a });
  const g = group(cone, scoop, lip, nuts, wafer);
  g.position.x = 0.16;
  g.rotation.z = 0.12;
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), 0.0, -0.06, 0);
  return group(g, loop);
}

function buildPastaTwirl(): THREE.Object3D {
  const steel = chrome();
  const fork = group();
  fork.add(mesh(shapes.box(0.05, 0.42, 0.015), steel, 0, 0.21, 0));
  for (let i = 0; i < 4; i += 1) {
    fork.add(mesh(shapes.cylinder(0.008, 0.008, 0.2, 6), steel, -0.03 + i * 0.02, -0.08, 0));
  }
  const noodle = std(0xead07a, 0, 0.45);
  const rand = seeded(53);
  const nest = group();
  for (let i = 0; i < 9; i += 1) {
    const r = mesh(shapes.torus(0.09 + rand() * 0.05, 0.016, 8, 40), noodle, 0, -0.1 + (rand() - 0.5) * 0.06, 0);
    r.rotation.set(Math.PI / 2 + (rand() - 0.5) * 0.7, rand(), (rand() - 0.5) * 0.7);
    nest.add(r);
  }
  for (let i = 0; i < 3; i += 1) {
    const x = (rand() - 0.5) * 0.16;
    const strand = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, -0.14, 0.05),
      new THREE.Vector3(x + 0.04, -0.24, 0.07),
      new THREE.Vector3(x - 0.02, -0.34, 0.05),
      new THREE.Vector3(x + 0.03, -0.42, 0.03),
    ]);
    nest.add(mesh(new THREE.TubeGeometry(strand, 20, 0.014, 6), noodle));
  }
  const sauce = mesh(shapes.sphere(0.07, 16, 10), glaze(0xb3261e, 0.3), 0.03, -0.04, 0.08);
  sauce.scale.set(1, 0.5, 0.6);
  const basil = mesh(shapes.sphere(0.05, 12, 8), glaze(0x3f7a32, 0.4), -0.05, -0.02, 0.1);
  basil.scale.set(1.4, 0.4, 0.8);
  // Living (2026-12-08): the fork keeps winding the nest, which steams.
  life(nest, { kind: "spin", axis: "y", speed: 1.1 });
  fork.add(nest, sauce, basil);
  life(fork, { kind: "emit", what: "steam", at: [0, -0.02, 0.1], size: 0.04, colour: 0xffffff, rate: 0.7 });
  fork.position.set(0.18, -0.42, 0);
  fork.rotation.z = 0.25;
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), 0.0, -0.06, 0);
  return group(fork, loop);
}

function buildFlamencoFan(): THREE.Object3D {
  const g = group();
  const red = std(0xc1272d, 0, 0.55, { side: THREE.DoubleSide });
  const dark = std(0x8e1a20, 0, 0.6, { side: THREE.DoubleSide });
  const pleats = 14;
  const spread = Math.PI * 0.95;
  for (let i = 0; i < pleats; i += 1) {
    const a0 = Math.PI / 2 - spread / 2 + (i / pleats) * spread;
    const s = new THREE.Shape();
    s.moveTo(Math.cos(a0) * 0.1, Math.sin(a0) * 0.1);
    s.absarc(0, 0, 0.55, a0, a0 + spread / pleats, false);
    s.lineTo(Math.cos(a0 + spread / pleats) * 0.1, Math.sin(a0 + spread / pleats) * 0.1);
    s.closePath();
    const pleat = mesh(new THREE.ShapeGeometry(s, 4), i % 2 ? red : dark);
    pleat.rotation.y = (i % 2 ? 1 : -1) * 0.08;
    g.add(pleat);
  }
  const lace = mesh(shapes.torus(0.55, 0.018, 6, 64, spread), std(0x151515, 0, 0.7));
  lace.rotation.z = Math.PI / 2 - spread / 2;
  const guards = group();
  for (const a of [Math.PI / 2 - spread / 2, Math.PI / 2 + spread / 2]) {
    const stick = mesh(shapes.box(0.03, 0.56, 0.02), std(0x5a3520, 0, 0.5), Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0.01);
    stick.rotation.z = a - Math.PI / 2;
    guards.add(stick);
  }
  const rivet = mesh(shapes.sphere(0.035, 12, 8), brass(), 0, 0, 0.02);
  g.add(lace, guards, rivet);
  g.scale.setScalar(0.85);
  g.position.set(0.18, -0.52, 0.02);
  g.rotation.z = 0.25;
  // Living (2026-12-09): the fan waves on its rivet, a flamenco flourish.
  life(g, { kind: "rock", axis: "z", amp: 0.26, speed: 0.55 }, { kind: "voice", sound: "rustle" });
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), 0.05, -0.08, 0);
  return group(g, loop);
}

function buildChurros(): THREE.Object3D {
  const dough = glaze(0xb9772f, 0.5);
  const sugar = std(0xfbf6ea, 0, 0.4);
  const sugarGeometry = shapes.box(0.012, 0.012, 0.012);
  const rand = seeded(29);
  const g = group();
  [-0.07, 0.02, 0.11].forEach((x, i) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, -0.66, 0),
      new THREE.Vector3(x + 0.02, -0.42, 0.02),
      new THREE.Vector3(x + 0.05 + i * 0.03, -0.14, 0),
    ]);
    // A star nozzle's ridges, and a rounded end.
    const geometry = taperedTube(curve, (t, a) =>
      0.046 * (0.78 + 0.22 * Math.cos(a * 6)) * Math.min(1, (1 - t) * 14 + 0.02), 48, 36);
    const churro = named(`churro${i}`, group(mesh(geometry, dough)));
    g.add(churro);
    const grains = new THREE.Group();
    for (let k = 0; k < 14; k += 1) {
      const p = curve.getPointAt(0.35 + rand() * 0.6);
      const grain = mesh(sugarGeometry, sugar, p.x + (rand() - 0.5) * 0.06, p.y, p.z + 0.04);
      grain.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      grains.add(grain);
    }
    churro.add(bake(grains));
  });
  const cup = mesh(lathe([[0.001, 0], [0.12, 0], [0.15, 0.2], [0.14, 0.2], [0.11, 0.02], [0.001, 0.02]]), glaze(0x6b3b22, 0.2), 0.02, -0.75, 0);
  (cup.material as THREE.Material).side = THREE.DoubleSide;
  const chocolate = mesh(shapes.circle(0.14, 24), glaze(0x2e140a, 0.1), 0.02, -0.57, 0);
  chocolate.rotation.x = -Math.PI / 2;
  g.add(named("cup", cup), named("chocolate", chocolate));
  g.position.x = 0.16;
  g.scale.setScalar(0.9);
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), 0.14, -0.08, 0);
  return group(g, loop);
}

function buildOliveTapas(): THREE.Object3D {
  const dish = mesh(lathe([[0.001, 0], [0.2, 0], [0.27, 0.06], [0.28, 0.08], [0.26, 0.08], [0.2, 0.025], [0.001, 0.025]]), glaze(0xb8673f, 0.35));
  (dish.material as THREE.Material).side = THREE.DoubleSide;
  const olive = glaze(0x6b7a34, 0.2);
  const pimento = glaze(0xc4281f, 0.3);
  const g = group(dish);
  const spots: Array<[number, number]> = [[0, 0], [0.11, 0.04], [-0.1, 0.06], [0.05, -0.11], [-0.07, -0.1], [0.14, -0.07], [-0.14, -0.03]];
  spots.forEach(([x, z], i) => {
    const o = mesh(shapes.sphere(0.06, 16, 12), olive, x, 0.07 + (i === 0 ? 0.04 : 0), z);
    o.scale.set(1, 0.8, 0.8);
    o.rotation.y = i;
    const whole = named(`olive${i}`, group(o));
    if (i % 3 === 0) whole.add(mesh(shapes.sphere(0.022, 10, 8), pimento, x + 0.05, 0.08 + (i === 0 ? 0.04 : 0), z));
    g.add(whole);
  });
  const pick = mesh(shapes.cylinder(0.006, 0.006, 0.26, 6), std(0xe8d3a8, 0, 0.7), 0, 0.2, 0);
  pick.rotation.z = 0.3;
  g.add(named("pick", pick));
  g.position.set(0.2, -0.4, 0);
  g.rotation.set(0.85, 0, 0.12);
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), -0.04, -0.1, 0);
  return group(g, loop);
}

function buildPaellaPan(): THREE.Object3D {
  const steel = std(0x2e2d2b, 0.7, 0.4);
  const pan = mesh(lathe([[0.001, 0], [0.26, 0], [0.32, 0.05], [0.33, 0.06], [0.31, 0.06], [0.25, 0.012], [0.001, 0.012]]), steel);
  (pan.material as THREE.Material).side = THREE.DoubleSide;
  const riceTex = paint(256, 256, 59, (ctx, rand, w, h) => {
    ctx.fillStyle = "#e4b440";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i += 1) {
      ctx.fillStyle = rand() > 0.5 ? "rgba(255,226,140,0.7)" : "rgba(196,128,32,0.5)";
      ctx.save();
      ctx.translate(rand() * w, rand() * h);
      ctx.rotate(rand() * Math.PI);
      ctx.fillRect(-3, -1, 6, 2.5);
      ctx.restore();
    }
  });
  const rice = mesh(shapes.circle(0.3, 40), std(0xffffff, 0, 0.8, { map: riceTex }), 0, 0.045, 0);
  rice.rotation.x = -Math.PI / 2;
  // Living (2026-12-08): the rice sizzles and steams.
  const g = life(group(pan, rice),
    { kind: "emit", what: "bubbles", at: [0.06, 0.06, 0.08], size: 0.022, colour: 0xfff0b8, rate: 1.4 },
    { kind: "emit", what: "steam", at: [-0.04, 0.08, 0.02], size: 0.06, colour: 0xffffff, rate: 0.8 });
  const shrimp = glaze(0xe8754a, 0.3);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const s = mesh(shapes.torus(0.05, 0.022, 8, 16, Math.PI * 1.3), shrimp, Math.cos(a) * 0.17, 0.07, Math.sin(a) * 0.17);
    s.rotation.set(-Math.PI / 2, 0, a);
    g.add(s);
  }
  for (let i = 0; i < 2; i += 1) {
    const a = (i / 2) * Math.PI * 2 + 1.4;
    const m = mesh(shapes.sphere(0.05, 14, 10), std(0x1d1f2b, 0.3, 0.3), Math.cos(a) * 0.12, 0.06, Math.sin(a) * 0.12);
    m.scale.set(1.5, 0.45, 0.8);
    m.rotation.y = a;
    g.add(m);
  }
  const lemon = mesh(shapes.sphere(0.06, 14, 10, 0, Math.PI), glaze(0xf2d440, 0.3), 0, 0.07, 0);
  lemon.scale.set(1.3, 0.6, 1);
  g.add(lemon);
  const peas = std(0x5d9a3a, 0, 0.5);
  const rand = seeded(61);
  for (let i = 0; i < 12; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = rand() * 0.25;
    g.add(mesh(shapes.sphere(0.016, 8, 6), peas, Math.cos(a) * r, 0.055, Math.sin(a) * r));
  }
  for (const side of [-1, 1]) {
    const handle = mesh(shapes.torus(0.06, 0.014, 8, 20, Math.PI), steel, 0.35 * side, 0.05, 0);
    handle.rotation.set(Math.PI / 2, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2);
    g.add(handle);
  }
  g.position.set(0.22, -0.4, 0);
  g.rotation.set(0.95, 0, 0.12);
  g.scale.setScalar(0.92);
  const loop = mesh(shapes.torus(0.06, 0.016, 8, 20), brass(), -0.08, -0.1, 0);
  return group(g, loop);
}

// ------------------------------------------------------------------ charms

function buildMarketBag(): THREE.Object3D {
  const pattern = paint(256, 256, 67, (ctx, _rand, w, h) => {
    const colours = ["#c8473f", "#f4f1ea", "#2f6fb0", "#f4f1ea", "#3b8a4f", "#f4f1ea"];
    for (let i = 0; i < 16; i += 1) {
      ctx.fillStyle = colours[i % colours.length];
      ctx.fillRect(0, (i * h) / 16, w, h / 16 + 1);
    }
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    for (let x = 0; x < w; x += 4) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  });
  const bag = mesh(shapes.box(0.5, 0.4, 0.16), std(0xffffff, 0, 0.85, { map: pattern }), 0, -0.38, 0);
  const red = std(0xc8473f, 0, 0.6);
  const handles = group();
  for (const z of [-0.06, 0.06]) {
    const h = mesh(shapes.torus(0.16, 0.018, 8, 32, Math.PI), red, 0, -0.18, z);
    handles.add(h);
  }
  return group(named("bag", bag), named("handles", handles));
}

function buildTeapotCharm(): THREE.Object3D {
  const celadon = glaze(0x9fc2b3, 0.15);
  const body = mesh(shapes.sphere(0.2, 32, 20), celadon, 0, -0.34, 0);
  body.scale.set(1.15, 0.85, 1.15);
  const lid = mesh(shapes.sphere(0.11, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), celadon, 0, -0.19, 0);
  lid.scale.y = 0.5;
  const knob = mesh(shapes.sphere(0.035, 12, 10), celadon, 0, -0.13, 0);
  const spout = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.18, -0.38, 0), new THREE.Vector3(0.28, -0.32, 0), new THREE.Vector3(0.34, -0.22, 0),
  ]), 12, 0.03, 10), celadon);
  const handle = mesh(shapes.torus(0.09, 0.022, 8, 20, Math.PI * 1.2), celadon, -0.22, -0.33, 0);
  handle.rotation.z = Math.PI * 0.4;
  const flower = mesh(shapes.circle(0.05, 5), std(0xf4f1ea, 0, 0.5), 0, -0.34, 0.235);
  // Living (2026-12-08): the lid rattles, steam leaves the spout.
  const rattle = life(group(lid, knob), { kind: "rock", axis: "z", amp: 0.05, speed: 1.6, phase: 0 });
  return life(group(body, rattle, spout, handle, flower), { kind: "emit", what: "steam", at: [0.35, -0.2, 0], size: 0.045, colour: 0xffffff });
}

function buildSkyLantern(): THREE.Object3D {
  const paperTexture = paint(256, 256, 113, (ctx, rand, w, h) => {
    const glow = ctx.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, "#a8281c");
    glow.addColorStop(0.55, "#e0583e");
    glow.addColorStop(1, "#ffc46b");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    // Ribs of bamboo at the panel edges, and a wish brushed on in ink.
    ctx.fillStyle = "rgba(70,30,10,0.55)";
    for (const x of [0, w / 4, w / 2, (3 * w) / 4]) ctx.fillRect(x - 2, 0, 4, h);
    ctx.strokeStyle = "rgba(30,12,6,0.6)";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (let panel = 0; panel < 4; panel += 1) {
      const cx = panel * (w / 4) + w / 8;
      for (let k = 0; k < 3; k += 1) {
        const y = h * (0.3 + k * 0.14);
        ctx.beginPath();
        ctx.moveTo(cx - 12 + rand() * 4, y);
        ctx.lineTo(cx + 10 + rand() * 4, y + (rand() - 0.5) * 8);
        ctx.stroke();
      }
    }
  });
  const paper = std(0xffffff, 0, 0.8, {
    map: paperTexture, emissive: 0xffffff, emissiveMap: paperTexture, emissiveIntensity: 0.55, side: THREE.DoubleSide,
  });
  const lantern = mesh(shapes.cylinder(0.23, 0.16, 0.52, 4, 1, true), paper, 0, -0.38, 0);
  lantern.rotation.y = Math.PI / 4;
  const top = mesh(shapes.cone(0.23, 0.07, 4), std(0xa8281c, 0, 0.8, { emissive: 0x5a120a, emissiveIntensity: 0.4 }), 0, -0.085, 0);
  top.rotation.y = Math.PI / 4;
  const ring = mesh(shapes.torus(0.16, 0.012, 6, 4), std(0x6b4a2a, 0.2, 0.6), 0, -0.64, 0);
  ring.rotation.set(Math.PI / 2, 0, Math.PI / 4);
  const flame = mesh(shapes.sphere(0.045, 12, 10), std(0xffd27a, 0, 0.4, { emissive: 0xffc04a, emissiveIntensity: 1.6 }), 0, -0.62, 0);
  flame.scale.y = 1.5;
  // Living (2026-12-08): the flame flickers and throws sparks; the lantern rises and sinks.
  life(flame, { kind: "flicker", amp: 0.28 }, { kind: "emit", what: "sparkles", at: [0, 0.02, 0], size: 0.03, colour: 0xffc04a, rate: 0.5 });
  return life(group(lantern, top, ring, flame), { kind: "bob", amp: 0.025, speed: 0.3 });
}

function buildJazzMic(): THREE.Object3D {
  const metal = chrome();
  const grille = paint(128, 128, 71, (ctx, _rand, w, h) => {
    ctx.fillStyle = "#c5cacf";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#3a3d41";
    for (let y = 4; y < h; y += 8) ctx.fillRect(0, y, w, 3);
  });
  const body = mesh(shapes.capsule(0.12, 0.16, 8, 24), std(0xffffff, 0.85, 0.25, { map: grille }), 0, -0.36, 0);
  const holder = mesh(shapes.torus(0.15, 0.022, 10, 40), metal, 0, -0.36, 0);
  holder.rotation.y = Math.PI / 2;
  const stem = mesh(shapes.cylinder(0.025, 0.03, 0.18, 12), metal, 0, -0.6, 0);
  const base = mesh(shapes.sphere(0.05, 12, 10), metal, 0, -0.7, 0);
  const top = mesh(shapes.cylinder(0.02, 0.02, 0.1, 8), metal, 0, -0.14, 0);
  // Living (2026-12-08): rings of sound spread from the grille.
  return life(group(body, holder, stem, base, top), { kind: "emit", what: "rings", at: [0, -0.36, 0.14], size: 0.1, colour: 0x9fd8ff, rate: 0.8 });
}

function buildSkateboard(): THREE.Object3D {
  const art = paint(128, 256, 73, (ctx, _rand, w, h) => {
    ctx.fillStyle = "#c97b3f";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#f1e3c6";
    ctx.fillRect(0, h * 0.35, w, h * 0.08);
    ctx.fillStyle = "#26344f";
    ctx.fillRect(0, h * 0.47, w, h * 0.08);
    ctx.fillStyle = "#c1272d";
    ctx.fillRect(0, h * 0.59, w, h * 0.08);
  });
  art.repeat.set(4, 1.6);
  art.offset.set(0.5, 0.5);
  const deck = mesh(extrude(roundedRect(0.22, 0.64, 0.1), 0.025, 0.008, 16), [std(0xffffff, 0, 0.6, { map: art }), std(0xd8b98a, 0, 0.7)], 0, -0.42, 0);
  const truckMaterial = chrome();
  const wheelMaterial = std(0xf1ead6, 0, 0.5);
  const parts = group(deck);
  for (const y of [-0.22, -0.62]) {
    parts.add(mesh(shapes.box(0.18, 0.04, 0.04), truckMaterial, 0, y, -0.04));
    for (const x of [-0.1, 0.1]) {
      const wheel = mesh(shapes.cylinder(0.035, 0.035, 0.035, 16), wheelMaterial, x, y, -0.07);
      wheel.rotation.z = Math.PI / 2;
      parts.add(wheel);
    }
  }
  parts.rotation.y = 0.5;
  // Living (2026-12-09): now and then it kickflips about its long axis.
  return life(parts, { kind: "tick", axis: "y", step: Math.PI * 2, every: 3.6 }, { kind: "voice", sound: "wood" });
}

function buildRoadSign(): THREE.Object3D {
  const s = new THREE.Shape();
  s.moveTo(0, -0.26);
  s.bezierCurveTo(0.16, -0.2, 0.23, -0.06, 0.22, 0.12);
  s.lineTo(0.22, 0.2);
  s.bezierCurveTo(0.12, 0.17, 0.05, 0.2, 0, 0.24);
  s.bezierCurveTo(-0.05, 0.2, -0.12, 0.17, -0.22, 0.2);
  s.lineTo(-0.22, 0.12);
  s.bezierCurveTo(-0.23, -0.06, -0.16, -0.2, 0, -0.26);
  const face = paint(256, 256, 79, (ctx, _rand, w, h) => {
    ctx.fillStyle = "#f4f2ea";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#151515";
    ctx.font = "bold 92px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("66", w / 2, h * 0.56);
    ctx.fillRect(w * 0.18, h * 0.3, w * 0.64, 6);
  });
  face.repeat.set(2, 2);
  face.offset.set(0.5, 0.5);
  const shield = mesh(extrude(s, 0.03, 0.012), [std(0xffffff, 0, 0.5, { map: face }), std(0x151515, 0, 0.5)], 0, -0.38, 0);
  const border = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s.getSpacedPoints(60).map(p => new THREE.Vector3(p.x, p.y, 0.028)), true), 120, 0.012, 6, true),
    std(0x151515, 0, 0.5), 0, -0.38, 0);
  return group(named("shield", shield), named("border", border));
}

function buildPerfume(): THREE.Object3D {
  const glass = phys(0xe07f9c, { roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.84, flatShading: true });
  const bottle = mesh(shapes.cylinder(0.15, 0.2, 0.26, 8), glass, 0, -0.46, 0);
  const shoulder = mesh(shapes.cone(0.15, 0.1, 8), glass, 0, -0.28, 0);
  const base = mesh(shapes.cone(0.2, 0.08, 8), glass, 0, -0.63, 0);
  base.rotation.x = Math.PI;
  const gold = brass();
  const collar = mesh(shapes.cylinder(0.045, 0.05, 0.08, 16), gold, 0, -0.2, 0);
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.17, 0), new THREE.Vector3(0.1, -0.12, 0), new THREE.Vector3(0.18, -0.15, 0),
  ]), 12, 0.012, 6), gold);
  const bulb = mesh(shapes.sphere(0.07, 20, 14), phys(0x7d1f33, { roughness: 0.7, sheen: 1, sheenColor: 0xffc0cc }), 0.24, -0.17, 0);
  bulb.scale.y = 1.2;
  // Living (2026-12-08): the bulb is squeezed and a mist puffs out.
  life(bulb, { kind: "breathe", amp: 0.1, speed: 0.45 });
  return life(group(bottle, shoulder, base, collar, tube, bulb), { kind: "emit", what: "mist", at: [0.3, -0.17, 0], size: 0.04, colour: 0xffd6e2 });
}

function buildMokaCharm(): THREE.Object3D {
  const aluminium = std(0xa7acb1, 0.85, 0.35, { flatShading: true });
  const lower = mesh(shapes.cylinder(0.13, 0.16, 0.22, 8), aluminium, 0, -0.6, 0);
  const waist = mesh(shapes.cylinder(0.1, 0.13, 0.04, 8), aluminium, 0, -0.47, 0);
  const upper = mesh(shapes.cylinder(0.16, 0.1, 0.22, 8), aluminium, 0, -0.34, 0);
  const lid = mesh(shapes.cone(0.16, 0.07, 8), aluminium, 0, -0.2, 0);
  const knob = mesh(shapes.sphere(0.03, 10, 8), std(0x151515, 0, 0.5), 0, -0.15, 0);
  const handle = mesh(shapes.box(0.05, 0.2, 0.04), std(0x151515, 0, 0.5), -0.21, -0.34, 0);
  handle.rotation.z = 0.15;
  const spout = mesh(shapes.cone(0.04, 0.08, 4), aluminium, 0.16, -0.25, 0);
  spout.rotation.z = -Math.PI / 2.5;
  // Living (2026-12-09): coffee's up: steam from the spout, the lid bubbling.
  const top = life(group(lid, knob), { kind: "bob", amp: 0.006, speed: 2.8 });
  return life(group(lower, waist, upper, top, handle, spout),
    { kind: "emit", what: "steam", at: [0.21, -0.22, 0], size: 0.05, colour: 0xf2ede6, rate: 1.5 },
    { kind: "voice", sound: "clink" });
}

function buildArtBook(): THREE.Object3D {
  const painting = paint(256, 128, 83, (ctx, _rand, w, h) => {
    ctx.fillStyle = "#f6f1e4";
    ctx.fillRect(0, 0, w, h);
    // The spread: a landscape on the right, a cypress and its caption on the left.
    ctx.fillStyle = "#8fb3d1"; ctx.fillRect(w * 0.55, h * 0.12, w * 0.38, h * 0.4);
    ctx.fillStyle = "#e3b55a"; ctx.fillRect(w * 0.55, h * 0.52, w * 0.38, h * 0.18);
    ctx.fillStyle = "#4f7a3c"; ctx.fillRect(w * 0.55, h * 0.7, w * 0.38, h * 0.16);
    ctx.fillStyle = "#c2483a"; ctx.beginPath(); ctx.arc(w * 0.82, h * 0.26, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2f4a2a"; ctx.beginPath(); ctx.ellipse(w * 0.24, h * 0.48, 10, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(60,60,60,0.5)";
    for (let i = 0; i < 4; i += 1) ctx.fillRect(w * 0.08, h * (0.72 + i * 0.05), w * 0.32, 2);
  });
  const pages = std(0xffffff, 0, 0.8, { map: painting, side: THREE.DoubleSide });
  const cover = std(0x2f5d7c, 0, 0.6);
  const g = group();
  const spread = mesh(shapes.plane(0.56, 0.36, 8, 1), pages, 0, 0, 0.012);
  const p = spread.geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) p.setZ(i, -Math.abs(p.getX(i)) * 0.25);
  spread.geometry.computeVertexNormals();
  for (const side of [-1, 1]) {
    const board = mesh(shapes.box(0.29, 0.38, 0.015), cover, 0.145 * side, 0, -0.035 * 1 - 0.03);
    board.rotation.y = 0.25 * side;
    const block = mesh(shapes.box(0.27, 0.35, 0.03), std(0xf3ecdc, 0, 0.9), 0.135 * side, 0, -0.04);
    block.rotation.y = 0.25 * side;
    g.add(board, block);
  }
  g.add(named("spread", spread));
  g.position.set(0, -0.36, 0);
  g.rotation.x = 0.2;
  return group(named("book", g));
}

function buildGuitarCharm(): THREE.Object3D {
  const s = new THREE.Shape();
  s.moveTo(0, -0.24);
  s.bezierCurveTo(0.2, -0.24, 0.2, -0.04, 0.11, 0.0);
  s.bezierCurveTo(0.16, 0.06, 0.15, 0.18, 0, 0.18);
  s.bezierCurveTo(-0.15, 0.18, -0.16, 0.06, -0.11, 0.0);
  s.bezierCurveTo(-0.2, -0.04, -0.2, -0.24, 0, -0.24);
  const wood = glaze(0xc9894a, 0.25);
  const body = mesh(extrude(s, 0.07, 0.012, 32), [wood, std(0x7a4a26, 0, 0.5)], 0, -0.6, 0);
  const hole = mesh(shapes.circle(0.05, 24), std(0x1d120a, 0, 0.9), 0, -0.56, 0.047);
  const rosette = mesh(shapes.torus(0.058, 0.007, 6, 32), std(0x3a2414, 0, 0.6), 0, -0.56, 0.047);
  const neck = mesh(shapes.box(0.055, 0.34, 0.03), std(0x5a3520, 0, 0.5), 0, -0.25, 0.01);
  const head = mesh(shapes.box(0.08, 0.1, 0.03), std(0x3a2414, 0, 0.5), 0, -0.04, 0.01);
  const bridge = mesh(shapes.box(0.1, 0.02, 0.02), std(0x2a1a10, 0, 0.5), 0, -0.72, 0.045);
  const strings = group();
  for (let i = 0; i < 4; i += 1) {
    strings.add(mesh(shapes.cylinder(0.0025, 0.0025, 0.66, 4), chrome(), -0.015 + i * 0.01, -0.4, 0.04));
  }
  // Living (2026-12-08): the strings shiver; notes glint out of the sound hole.
  life(strings, { kind: "rock", axis: "y", amp: 0.06, speed: 6 });
  life(hole, { kind: "emit", what: "sparkles", at: [0, 0, 0.02], size: 0.026, colour: 0xffe7a8, rate: 0.5 });
  const g = group(body, hole, rosette, neck, head, bridge, strings);
  g.rotation.z = 0.15;
  return g;
}

function buildEspadrille(): THREE.Object3D {
  const footprint = new THREE.Shape();
  footprint.moveTo(0, -0.26);
  footprint.bezierCurveTo(0.12, -0.26, 0.12, -0.08, 0.1, 0.02);
  footprint.bezierCurveTo(0.12, 0.16, 0.1, 0.26, 0, 0.26);
  footprint.bezierCurveTo(-0.1, 0.26, -0.12, 0.16, -0.1, 0.02);
  footprint.bezierCurveTo(-0.12, -0.08, -0.12, -0.26, 0, -0.26);
  const jute = paint(128, 64, 89, (ctx, _rand, w, h) => {
    ctx.fillStyle = "#cdb487";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(120,90,50,0.6)";
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 6) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 4, h); ctx.stroke();
    }
  });
  jute.repeat.set(6, 1);
  const sole = mesh(extrude(footprint, 0.06, 0.012), [std(0xd9c79f, 0, 0.9), std(0xffffff, 0, 0.9, { map: jute })]);
  sole.rotation.x = Math.PI / 2;
  const canvas = std(0xe9e1cf, 0, 0.85);
  const toe = mesh(shapes.sphere(0.11, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), canvas, 0, 0.03, 0.12);
  toe.scale.set(0.95, 0.8, 1.2);
  const heel = mesh(shapes.cylinder(0.1, 0.1, 0.08, 24, 1, true, Math.PI * 0.5, Math.PI), canvas, 0, 0.07, -0.16);
  (heel.material as THREE.Material).side = THREE.DoubleSide;
  const ribbon = mesh(shapes.torus(0.11, 0.008, 6, 32), std(0x26344f, 0, 0.6), 0, 0.1, -0.12);
  ribbon.rotation.x = Math.PI / 2;
  const shoe = group(sole, named("toe", toe), heel, named("ribbon", ribbon));
  shoe.position.set(0, -0.36, 0);
  shoe.rotation.set(0.45, 1.2, 0.1);
  return group(named("shoe", shoe));
}

// ------------------------------------------------------------- registry

type Builder = () => THREE.Object3D;

const PUPILS = new Set([
  "plum-pupil", "star-pupil", "heart-pupil", "moon-pupil", "cat-pupil", "spiral-pupil",
  "diamond-pupil", "clover-pupil", "sparkle-pupil",
]);

const EYEWEAR: Record<string, Builder> = {
  monocle: buildMonocle,
  "venetian-mask": buildVenetianMask,
  "round-glasses": buildRoundGlasses,
  "cat-eye-glasses": buildCatEyeGlasses,
  "aviator-shades": buildAviatorShades,
  "heart-shades": buildHeartShades,
  "pirate-patch": buildPiratePatch,
  "long-lashes": buildLongLashes,
  ...STATION33_EYEWEAR,
};

/* Lashes are part of the eye: they close with the blink, so they go in the
   look frame rather than the eyewear frame that skips it. */
const BLINKS_WITH_EYE = new Set(["long-lashes"]);

const HEAD: Record<string, Builder> = {
  beret: buildBeret,
  "baseball-cap": buildBaseballCap,
  "steamer-hat": buildSteamerHat,
  headphones: buildHeadphones,
  "hair-comb": buildHairComb,
};

const NECK: Record<string, () => NeckPiece> = {
  "silk-scarf": buildSilkScarf,
  "leather-strap": buildLeatherStrap,
  "silk-knot": buildSilkKnot,
};

const PIN: Record<string, Builder> = {
  "orchid-clip": buildOrchidClip,
  "lavender-brooch": buildLavenderBrooch,
  "lemon-brooch": buildLemonBrooch,
  "sun-brooch": buildSunBrooch,
};

const MOUTH: Record<string, Builder> = {
  "bubble-tea": buildBubbleTea,
  "pineapple-cake": buildPineappleCake,
  "soup-dumpling": buildSoupDumpling,
  bagel: buildBagel,
  pretzel: buildPretzel,
  pancakes: buildPancakes,
  croissant: buildCroissant,
  baguette: buildBaguette,
  macarons: buildMacarons,
  "cafe-cup": buildCafeCup,
  espresso: buildEspresso,
  gelato: buildGelato,
  "pasta-twirl": buildPastaTwirl,
  "flamenco-fan": buildFlamencoFan,
  churros: buildChurros,
  "olive-tapas": buildOliveTapas,
  "paella-pan": buildPaellaPan,
};

const CHARM: Record<string, Builder> = {
  "market-bag": buildMarketBag,
  "teapot-charm": buildTeapotCharm,
  "sky-lantern": buildSkyLantern,
  "jazz-mic": buildJazzMic,
  skateboard: buildSkateboard,
  "road-sign": buildRoadSign,
  perfume: buildPerfume,
  "moka-charm": buildMokaCharm,
  "art-book": buildArtBook,
  "guitar-charm": buildGuitarCharm,
  espadrille: buildEspadrille,
};

/** Ids this module can build, for the catalogue test. */
export function buildableIds(): string[] {
  return [
    ...CULTURAL_ITEMS.map(item => item.id),
    ...STATION33_BUILDABLE,
    ...MYTHIC_BUILDABLE,
    ...STARWEAVER_BUILDABLE,
    ...NIGHTSCALE_BUILDABLE,
    ...COMPANION_BUILDABLE, ...HATCH_BUILDABLE, ...Object.keys(LOCKET_NECKLACE), ...Object.keys(JOURNEY_NECKLACE),
    ...[ COLLECTION03_BROW, COLLECTION03_CHARM, COLLECTION03_EARRINGS, COLLECTION03_EYEWEAR, COLLECTION03_HEAD, COLLECTION03_IRISES, COLLECTION03_MOUTH, COLLECTION03_NECK, COLLECTION03_NECKLACE, COLLECTION03_PIN, COLLECTION03_PUPILS].flatMap(record => Object.keys(record)),
    ...[ COLLECTION04_BROW, COLLECTION04_CHARM, COLLECTION04_EARRINGS, COLLECTION04_EYEWEAR, COLLECTION04_HEAD, COLLECTION04_IRISES, COLLECTION04_MOUTH, COLLECTION04_NECK, COLLECTION04_NECKLACE, COLLECTION04_PIN, COLLECTION04_PUPILS].flatMap(record => Object.keys(record)),
    ...Object.keys(SHELL_FINISHES), ...LIVING_SKIN_IDS, ...PUPILS, ...Object.keys(IRISES), ...Object.keys(EYEWEAR), ...Object.keys(HEAD),
    ...Object.keys(NECK), ...Object.keys(PIN), ...Object.keys(MOUTH), ...Object.keys(CHARM),
  ];
}

// ---------------------------------------------------------------- anchors

/* Where each slot sits on her, in the model's frame. Measured against the
   shell: the head a little left of the top, the neck band at the lower left,
   the pin on the front face upper left, the mouth collar at the tip of the
   lower jaw, the charm band under the shell. */
const HEAD_ANGLE = THREE.MathUtils.degToRad(100);
const NECK_ANGLE = THREE.MathUtils.degToRad(208);
const PIN_ANGLE = THREE.MathUtils.degToRad(148);
const CHARM_ANGLE = THREE.MathUtils.degToRad(246);
const JAW_ANGLE = -GAP_HALF;

function headAnchor() {
  const a = new THREE.Group();
  const r = SHELL_RADIUS + TUBE_RADIUS * 0.82;
  a.position.set(Math.cos(HEAD_ANGLE) * r, Math.sin(HEAD_ANGLE) * r, 0);
  a.rotation.z = HEAD_ANGLE - Math.PI / 2;
  /* A hat sits loose on her and tips back a little as she turns
     (livingPieces.ts; Chi, 2026-12-09: 跟著 Yumi 的動作). */
  a.userData.lifeHang = { hz: 2.4, damp: 7, limit: 0.07, gain: 0.22, above: true } satisfies HangSpec;
  return a;
}

function pinAnchor() {
  const a = new THREE.Group();
  a.position.copy(tubeCentre(PIN_ANGLE));
  a.position.z = TUBE_FRONT * 0.96;
  return a;
}

/** A brass band round the tube and a short chain down to where a piece hangs. */
function hangingAnchor(angle: number, along: number, collarRadius: number, drop: number) {
  const metal = brass();
  const frame = ringFrame(angle, along);
  const collar = ellipseRing(collarRadius + 0.02, collarRadius * SHELL_DEPTH + 0.02, 0.028, metal);
  frame.add(collar);

  const anchor = new THREE.Group();
  // A living piece swings from here (livingPieces.ts).
  anchor.userData.lifeHang = true;
  const radial = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0);
  const top = frame.position.clone().addScaledVector(radial, collarRadius + 0.04);
  const hang = top.clone().add(new THREE.Vector3(0, -drop, 0.02));
  const links = chain([top, top.clone().lerp(hang, 0.5).add(new THREE.Vector3(0.01, 0, 0.01)), hang], metal, 0.03);
  anchor.position.copy(hang);

  const parts = group(frame, links);
  return { parts, anchor };
}

const buildCulturalScarfId = (id: string) => CULTURAL_ITEMS.some(item => item.id === id && item.slot === "neck");

// -------------------------------------------------------------------- rig

export type OutfitRigParts = {
  model: THREE.Group;
  eyeGroup: THREE.Group;
  lookGroup: THREE.Group;
  pupil: THREE.Mesh;
  shellMaterial: THREE.MeshPhysicalMaterial;
  /**
   * A piece's shaders may still be compiling when it comes off (the reader
   * tapped the next one quickly). three.js polls its materials until they
   * are ready, and a material disposed under it throws from that poll. So
   * a piece that is still compiling is taken off at once but disposed only
   * once its compile has settled.
   */
  settling?: (object: THREE.Object3D) => Promise<unknown> | undefined;
  /**
   * Whoever has her gives the souls out (`takeSouls`) once she is dressed.
   * What one brings, a beret's mouse with its fur, is out of sight until it
   * comes out: it is no reason for the beret to wait (2026-12-28).
   */
  soulsAfter?: boolean;
  /**
   * The shop's scan (dressScan.ts): a piece taken off stays where it is
   * until this settles (the ring has passed it), then goes.
   */
  leaving?: (object: THREE.Object3D) => Promise<unknown> | undefined;
  /**
   * The shell's look is about to change. `before`, given when the shell is
   * showing, makes a copy of the look it has now; the copy keeps the old
   * textures and is the caller's to dispose.
   */
  shellChanging?: (shell: THREE.Mesh | null, before: (() => THREE.MeshPhysicalMaterial) | null) => void;
  /** A finger has come onto a piece: its sound (livingPieces.ts; the shop's stand plays it). */
  onPieceTouch?: (sound: PieceSound) => void;
  /**
   * Two pieces that know each other (souls/friends.ts) have begun what they
   * do together. Given, they do; a small Yumi on a key has no room for it.
   */
  onFriends?: (id: string) => void;
};

export type OutfitRig = {
  /** Puts the outfit on; returns the pieces it had to build. */
  apply(outfit: YumiOutfit): THREE.Object3D[];
  /**
   * The same, a piece at a time, for a caller that has frames to draw in
   * between (scene.ts): it stops before each piece it builds and gives what
   * it has built after. Left off part way, `apply` or another `dress` goes
   * on from what she has on. `behind`: nothing of hers changes until all of it
   * is made (ALL_AT_ONCE).
   */
  dress(outfit: YumiOutfit, behind?: boolean): Generator<Step, void>;
  /** True while a shop material is on the shell. */
  hasShellFinish(): boolean;
  /**
   * Whether a little one is doing something to be watched (Chi, 2026-12-20:
   * 寵物沒在表演時): two friends playing, one touched, spoken to, waiting for
   * an answer, hopping, greeting, walking over or home, or a piece going. The homes draw at sixty
   * a second while it is, and at thirty when nothing at all is going on.
   */
  performing?(): boolean;
  /** Per frame: keep eyewear in front of the eye, minus the blink; `shellPx` is her C's outer radius in device pixels. */
  sync(dt?: number, reducedMotion?: boolean, shellPx?: number): void;
  setVisible(visible: boolean): void;
  /** Her own pupil stands in until the one she has on can be drawn: an eye is never blank. */
  lendPupil(): void;
  /**
   * A piece standing beside her on the floor rather than worn: the egg, once
   * it has had its words (Chi, 2026-12-11: 3D 蛋站在 Yumi 旁). Built whole, as
   * on a card, into `holder`, which the scene stands on her floor; alive as a
   * worn piece is (its soul, its sound), and the one she wears of the same id,
   * if any, is not shown meanwhile. Returns what it built; null takes it away.
   */
  setBeside(id: string | null, holder: THREE.Object3D): THREE.Object3D[];
  /** A finger on the piece beside her: it wakes, is glad of it, and is heard. */
  pressBeside(strength?: number): void;
  /** Hide what she wears on her head (the earmuffs go on over it). */
  setHeadHidden(hidden: boolean): void;
  /** Her pupil, opened wider than it rests: 1 is at rest. */
  setDilation(scale: number): void;
  /** A finger on her, a ray in world space (null: let go): a furred skin parts under it (livingSkins.ts). */
  touch(ray: THREE.Ray | null): void;
  /** The piece a ray lands on first, and how far off; her eye's own are not asked. */
  pieceAt(raycaster: THREE.Raycaster): { id: string; distance: number } | null;
  /** One piece she wears, for a camera coming up to it: how big it is, and its middle in her frame as it is now. */
  closeOn(id: string): { half: number; read(out: THREE.Vector3): void } | null;
  wears(id: string): boolean;
  /** Someone she wears has grown since they were put on: `apply` puts them on again. */
  outgrown(): boolean;
  /** One piece touched, and only that one. */
  stir(id: string, strength: number): void;
  /** She was tapped: everyone she wears hops, the nearest first (crowd.ts). */
  cheer?(): void;
  /** A syllable said by a piece she wears (or the one beside her): its body bounces, quietly, and its mouth says it (null: the voice stopped). */
  speak(id: string, strength: number, mouth?: MouthBeat | null): void;
  /** The one piece waiting for the reader's answer, awake meanwhile; null for none. */
  attend(id: string | null): void;
  /** A piece she wears (or the one beside her) greets the reader: its own gesture. */
  greet(id: string): void;
  /** Does a move now, `after` so many seconds (souls/moves.ts); false if she does not wear it. */
  perform(id: string, move: PetMove, after?: number): boolean;
  /** One of the bond's seven, played out in front of her (souls/shows.ts); false if she does not wear it or it is at one. */
  play(id: string, show: Show): boolean;
  /** The reader's hand in a show that waits for it, or the end of it (souls/soul.ts, guide). */
  guide(id: string, what: { lift?: number | null; end?: boolean }): void;
  /** What it is playing, and where in her frame; null for nothing. */
  sight(id: string): Sight | null;
  /** What each has until it is helped, by what it is; whoever is not named has nothing. */
  setMoods(moods: Readonly<Record<string, Mood>>): void;
  /** A hand on it: how much it likes the place (0: the hand is gone), and where that is from the middle of its head, in its radius. */
  stroke(id: string, k: number, u?: number, v?: number): void;
  /** In the middle of a move: the camera in front of it waits. */
  moving(id: string): boolean;
  /** Those waiting to evolve (ripe.ts): they tremble, and their element's light gathers at their feet. What is new, to compile. */
  setRipe(ripe: readonly Ripe[]): THREE.Object3D[];
  /**
   * Where a little one's words come from, in her frame (Chi, 2026-12-13:
   * 對話泡泡從嘴巴出來): its mouth into `mouth`, the middle of its head into
   * `head`, and the head's radius returned; for one without a mouth, its top,
   * its middle and half its size. -1 if she is not wearing it.
   */
  mouthOf(id: string, mouth: THREE.Vector3, head: THREE.Vector3): number;
  /** On her and drawn: a piece just put on is there, unseen, until it has been made ready. */
  drawn(id: string): boolean;
  /** Those with a place of their own by her (crowd.ts), as they are this frame: each one's middle in her frame, and half its size there. */
  littleOnes(): Array<{ middle: THREE.Vector3; half: { x: number; y: number } }>;
  /** How she is seen as she rests: those beside her are arranged for it (crowd.ts); null from the front, with all the room there is. */
  setStage(stage: Stage | null): void;
  /** How far into Yumi Cosmic the scene is, 0..1: a piece's lights glow at night. */
  setNight(level: number): void;
  /** True while she wears a pupil or an iris: her gaze may follow the pointer (scene.ts, lookAt). */
  wantsLook(): boolean;
  /** Where the reader's pointer is, in the world: what is awake looks at it (souls/). */
  setLook(point: THREE.Vector3 | null): void;
  /** Pieces whose souls are still to be fetched (souls/registry.ts). */
  soulless(): string[];
  /** Gives those their souls, or so many of them. What each brought, to compile, and its start. */
  takeSouls(most?: number): Array<{ brought: readonly THREE.Object3D[]; begin(): void }>;
  /** True while two friends are on whose performance is still to be fetched (souls/together.ts). */
  friendless(): boolean;
  /** Gives them it: what each brought, to compile, and its start. */
  takeFriends(made: typeof import("./souls/together"), most?: number): Array<{ brought: readonly THREE.Object3D[]; begin(): void }>;
  /** Who will go between them (souls/friends.ts), of the pairs still to come: their skins are made ahead (skin/baked.ts). */
  travellers(): string[];
  dispose(): void;
};

function disposeObject(object: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  object.traverse(child => {
    const m = child as THREE.Mesh;
    if (m.geometry) geometries.add(m.geometry);
    if ((child as THREE.SkinnedMesh).isSkinnedMesh) (child as THREE.SkinnedMesh).skeleton.dispose();
    const mat = m.material;
    if (Array.isArray(mat)) mat.forEach(x => materials.add(x));
    else if (mat) materials.add(mat);
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) {
    for (const value of Object.values(m)) {
      if (value instanceof THREE.Texture) value.dispose();
    }
    m.dispose();
  }
}

/* Yumi has no ears: her single earring has a cuff around her shell, with a
   real chain running from the cuff to the earring's top loop. */
const EARRING_ANGLE = THREE.MathUtils.degToRad(164);

function earringMount() {
  const cuff = ringFrame(EARRING_ANGLE);
  const metal = brass();
  cuff.add(ellipseRing(TUBE_RADIUS + .018, TUBE_FRONT + .018, .024, metal));
  // The clasp emerges from the front of the cuff. A centre-plane hanger
  // would bury the upper drop inside the curved shell.
  const top = tubeCentre(EARRING_ANGLE);
  top.z = TUBE_FRONT + .035;
  const hang = top.clone().add(new THREE.Vector3(-.16, -.12, .075));
  const links = chain([top, top.clone().lerp(hang, .5), hang], metal, .022);
  return { parts: group(cuff, links), hang };
}

/* A necklace hangs across the front of the lower tube from two studs. */
const NECKLACE_CENTRE = new THREE.Vector3(0, -SHELL_RADIUS + .05, TUBE_FRONT + .035);
const NECKLACE_STUDS = new THREE.Vector3(0, -SHELL_RADIUS + .30, TUBE_FRONT - .015);

/* Hung from the line through its two studs, so it can swing out from her as
   she turns and moves, never into her (livingPieces.ts; Chi, 2026-12-09). */
function necklaceSwing(piece: THREE.Object3D) {
  const pivot = new THREE.Group();
  pivot.position.copy(NECKLACE_STUDS);
  pivot.userData.lifeHang = { axes: "x", hz: 0.95, limit: 0.32, gain: 0.45, xRange: [-0.32, 0.015] } satisfies HangSpec;
  piece.position.copy(NECKLACE_CENTRE).sub(NECKLACE_STUDS);
  pivot.add(piece);
  return pivot;
}

function necklaceStuds() {
  const fasteners = group();
  for (const side of [-1, 1]) {
    const stud = mesh(shapes.cylinder(.048, .048, .15, 12), brass(), side * .65, -SHELL_RADIUS + .30, TUBE_FRONT - .015);
    stud.rotation.x = Math.PI / 2;
    fasteners.add(stud);
  }
  return fasteners;
}

/* A brow piece clamps round the upper right of the tube, clear of the eye. */
const BROW_ANGLE = THREE.MathUtils.degToRad(68);

function browCuff(material: THREE.Material) {
  return ellipseRing(TUBE_RADIUS + .018, TUBE_FRONT + .018, .025, material);
}

/**
 * The Station 33 collection (station33Outfit.ts). Hats, pins, scarves,
 * eyes, brows and necklaces are made at the size they are worn; the small
 * hanging things are made at the design book's size and brought up here to
 * match the first collection's on the same chains (compared side by side
 * on the stand, 2026-10-17).
 */
const STATION33_HANGING_SCALE = { mouth: 1.25, charm: 1.35, earrings: 1.15 } as const;

/** A little one grown into a form worn somewhere else on her (forms/crystal.ts): its slot's mount goes with it. */
function wornElsewhere(piece: FormPiece) {
  piece.front.position.set(...piece.at!);
  piece.front.name = "front";
  return { model: group(piece.front), formed: true };
}

function buildStation33(slot: ShopSlot, id: string, stage = 0): { model?: THREE.Object3D; eye?: THREE.Object3D; look?: THREE.Object3D; formed?: boolean } | null {
  // A companion or a hatchling grown into a form of its own (forms/), in any slot.
  const made = formFor(id, stage);
  const form = made ? made() : null;
  if (form?.at && slot !== "neck") return wornElsewhere(form);
  const formed = form !== null;
  if (slot === "pupil" && STATION33_PUPILS[id]) return { look: STATION33_PUPILS[id]() };
  if (slot === "iris" && STATION33_IRISES[id]) return { look: STATION33_IRISES[id]() };
  if (slot === "head" && STATION33_HEAD[id]) {
    const anchor = headAnchor();
    anchor.add(form ? form.front : STATION33_HEAD[id]());
    return { model: anchor, formed };
  }
  if (slot === "neck" && STATION33_NECK[id]) {
    // A companion grown into another form is that form (forms/).
    const piece: FormPiece = form ?? STATION33_NECK[id]();
    const frame = ringFrame(NECK_ANGLE);
    frame.add(piece.band);
    // A form worn somewhere else on her says where (forms/crystal.ts).
    if (piece.at) piece.front.position.set(...piece.at);
    else {
      piece.front.position.copy(tubeCentre(NECK_ANGLE));
      piece.front.position.z = TUBE_FRONT + 0.07;
    }
    hangs(piece.front, piece);
    piece.front.name = "front";
    return { model: group(frame, piece.front), formed };
  }
  if (slot === "pin" && STATION33_PIN[id]) {
    // The plate's back just clear of the tube; its pins go into the shell.
    const anchor = pinAnchor();
    anchor.position.z = TUBE_FRONT + 0.014;
    anchor.add(form ? form.front : STATION33_PIN[id]());
    return { model: anchor, formed };
  }
  if (slot === "mouth" && STATION33_MOUTH[id]) {
    const { parts, anchor } = hangingAnchor(JAW_ANGLE, -0.24, 0.32, 0.12);
    anchor.add(form ? form.front : STATION33_MOUTH[id]());
    anchor.scale.setScalar(STATION33_HANGING_SCALE.mouth);
    return { model: group(parts, anchor), formed };
  }
  if (slot === "charm" && STATION33_CHARM[id]) {
    const { parts, anchor } = hangingAnchor(CHARM_ANGLE, 0, TUBE_RADIUS, 0.16);
    anchor.add(form ? form.front : STATION33_CHARM[id]());
    anchor.scale.setScalar(STATION33_HANGING_SCALE.charm);
    return { model: group(parts, anchor), formed };
  }
  if (slot === "earrings" && STATION33_EARRINGS[id]) {
    const { parts, hang } = earringMount();
    const drop = form ? form.front : STATION33_EARRINGS[id]();
    drop.userData.lifeHang = true;
    drop.position.copy(hang);
    drop.scale.multiplyScalar(STATION33_HANGING_SCALE.earrings);
    return { model: group(parts, drop), formed };
  }
  if (slot === "brow" && STATION33_BROW[id]) {
    const frame = ringFrame(BROW_ANGLE);
    frame.add(browCuff(brass()), form ? form.front : STATION33_BROW[id]());
    return { model: frame, formed };
  }
  if (slot === "necklace" && STATION33_NECKLACE[id]) {
    return { model: group(necklaceSwing(form ? form.front : STATION33_NECKLACE[id]()), necklaceStuds()), formed };
  }
  return null;
}

/** How a scarf's front hangs: its ends trail and flutter (livingPieces.ts, Cloth), but a weight of wool swings as one, out from her, and an animal moves itself. */
function hangs(front: THREE.Object3D, piece: NeckPiece) {
  if (piece.heavy) front.userData.lifeHang = { hz: 0.9, damp: 2.8, limit: 0.32, gain: 0.35, xRange: [-0.4, 0.02] } satisfies HangSpec;
  else if (!piece.alive) front.userData.lifeCloth = true;
}

/** Builds the piece for one slot, already placed in the model's frame. */
/**
 * `stage` is how far a companion or a hatchling has grown (lib/shop/growth.ts);
 * `formed` says the piece came as a form of its own (forms/), which is not
 * grown the old way after.
 */
function buildForSlot(slot: ShopSlot, id: string, stage = 0): { model?: THREE.Object3D; eye?: THREE.Object3D; look?: THREE.Object3D; formed?: boolean } | null {
  const station = buildStation33(slot, id, stage);
  if (station) return station;
  const culturalItem = CULTURAL_ITEMS.find(item => item.id === id);
  if (culturalItem?.slot === "earrings") {
    const { parts, hang } = earringMount();
    const drop = buildCulturalPiece(id)!;
    drop.userData.lifeHang = true;
    drop.scale.setScalar(1.3);
    drop.position.copy(hang).add(new THREE.Vector3(0, -.319, 0));
    return { model: group(parts, drop) };
  }
  if (culturalItem?.slot === "brow") {
    // A piercing-sized ornament on a structural cuff, following the upper
    // shell instead of floating in front of the eyeball or blinking flat.
    const frame = ringFrame(BROW_ANGLE);
    frame.add(browCuff(chrome()));
    const ornament = buildCulturalPiece(id)!;
    ornament.position.copy(tubeCentre(BROW_ANGLE));
    ornament.position.z = TUBE_FRONT;
    ornament.rotation.z = -.45;
    return { model: group(frame, ornament) };
  }
  const cultural = buildCulturalPiece(id);
  if (cultural) {
    if (slot === "head") { const a = headAnchor(); a.add(cultural); return { model: a }; }
    if (slot === "pin") { const a = pinAnchor(); a.add(cultural); return { model: a }; }
    if (slot === "charm") { const {parts, anchor} = hangingAnchor(CHARM_ANGLE, 0, TUBE_RADIUS, .16); anchor.add(cultural); return {model: group(parts,anchor)}; }
    if (slot === "necklace") return { model: group(necklaceSwing(cultural), necklaceStuds()) };
    return { model: cultural };
  }
  if (slot === "pupil" && PUPILS.has(id)) return { look: buildPupil(id) };
  if (slot === "iris" && IRISES[id]) return { look: buildIris(id) };
  if (slot === "eyewear" && EYEWEAR[id]) {
    return BLINKS_WITH_EYE.has(id) ? { look: EYEWEAR[id]() } : { eye: EYEWEAR[id]() };
  }
  if (slot === "head" && HEAD[id]) {
    const anchor = headAnchor();
    anchor.add(HEAD[id]());
    anchor.scale.setScalar(1.1);
    return { model: anchor };
  }
  if (slot === "neck" && (NECK[id] || buildCulturalScarfId(id))) {
    const piece = NECK[id] ? NECK[id]() : buildCulturalScarf(id)!;
    const frame = ringFrame(NECK_ANGLE);
    frame.add(piece.band);
    const front = piece.front;
    front.position.copy(tubeCentre(NECK_ANGLE));
    front.position.z = TUBE_FRONT + 0.07;
    front.userData.lifeCloth = true;
    front.name = "front";
    return { model: group(frame, front) };
  }
  if (slot === "pin" && PIN[id]) {
    const anchor = pinAnchor();
    anchor.add(PIN[id]());
    anchor.scale.setScalar(1.3);
    return { model: anchor };
  }
  if (slot === "mouth" && MOUTH[id]) {
    /* The collar sits on the rounded tip of the lower jaw: 0.24 past the end
       of the tube, where the cap's section has narrowed to 0.32. */
    const { parts, anchor } = hangingAnchor(JAW_ANGLE, -0.24, 0.32, 0.12);
    anchor.add(MOUTH[id]());
    anchor.scale.setScalar(1.35);
    return { model: group(parts, anchor) };
  }
  if (slot === "charm" && CHARM[id]) {
    const { parts, anchor } = hangingAnchor(CHARM_ANGLE, 0, TUBE_RADIUS, 0.16);
    anchor.add(CHARM[id]());
    anchor.scale.setScalar(1.2);
    return { model: group(parts, anchor) };
  }
  return null;
}

/** Whether any part of it was built with its own soul (companions.ts, alive). */
function isAlive(object: THREE.Object3D) {
  let found = false;
  object.traverse(child => { if (child.userData.soul) found = true; });
  return found;
}

/** What a finger may land on: what a piece is made of, not its light, its sparks or what drifts off it. */
function solids(objects: readonly THREE.Object3D[], into: THREE.Object3D[]) {
  const take = (object: THREE.Object3D) => {
    if (!object.visible) return;
    const material = (object as THREE.Mesh).material;
    const one = Array.isArray(material) ? material[0] : material;
    if ((object as THREE.Mesh).isMesh && one && one.blending !== THREE.AdditiveBlending && one.opacity > 0.15) into.push(object);
    for (const child of object.children) take(child);
  };
  for (const object of objects) take(object);
}

export function createOutfitRig(parts: OutfitRigParts): OutfitRig {
  const { model, eyeGroup, lookGroup, pupil, shellMaterial } = parts;

  /* Eyewear turns with the gaze (lookGroup) but sits outside the blink: a
     monocle squashed flat every few seconds reads as broken. */
  const eyewear = new THREE.Group();
  eyeGroup.add(eyewear);

  /* `life`: a living piece's handle (livingPieces.ts); `scanSide`, which side
     of the scan ring's cut its middle was on last frame, so the ring's
     passing nudges it once; `near`, whether a finger is already on it. */
  type Worn = {
    id: string; objects: THREE.Object3D[]; motion: ReturnType<typeof collectCollection03Motion>;
    life: PieceLife | null; scanSide: number; near: boolean;
    /** When a piece beside it was touched and this one hears of it. */
    rouseAt: number;
    /** Where it is in her frame, for a piece that has a friend. */
    end: End | null;
    /** How far it had grown when it was put on (keepsakes.ts). */
    grown: number;
    /** A grown form worn somewhere of its own: where it sits among the others (crowd.ts). */
    seat?: Seat | null;
  };
  const worn = new Map<ShopSlot, Worn>();
  /* The piece standing beside her (setBeside), and whether she is shown. */
  let beside: Worn | null = null;
  let shownNow = true;
  /* Pieces worn together know each other (Chi, 2026-12-10: 彼此認識). */
  const lookPoint = new THREE.Vector3();
  const company: { look: THREE.Vector3 | null; friend(id: string): THREE.Vector3 | null; friendOf(ids: readonly string[]): string | null; eye: { pupil: number }; tones: THREE.Color[]; glance(id: string, n: number): THREE.Vector3 | null } = {
    look: null,
    // A living iris opens and narrows her own pupil (souls/eyes.ts).
    eye: { pupil: 1 },
    tones: [],
    friend(id) {
      for (const piece of worn.values()) if (piece.id === id) return piece.life?.centre ?? null;
      return null;
    },
    friendOf(ids) {
      for (const piece of worn.values()) if (ids.includes(piece.id)) return piece.id;
      return null;
    },
    glance(id, n) {
      let others = 0;
      for (const piece of worn.values()) if (piece.id !== id && piece.life) others += 1;
      // One turn in so many is for her: they look up at who is wearing them.
      const pick = n % (others + 1);
      if (pick === others) return eyeGroup.getWorldPosition(herEye);
      let k = 0;
      for (const piece of worn.values()) if (piece.id !== id && piece.life && k++ === pick) return piece.life.centre;
      return null;
    },
  };
  /* Sixty pairs have something to do together (souls/friends.ts). One at a
     time, a moment after both are on, again when either is touched, and then
     every so often. */
  type Tie = {
    friendship: Friendship; a: Worn; b: Worn;
    bond: import("./souls/together").Bond | null;
    live: boolean; next: number;
  };
  let ties: Tie[] = [];
  const herInverse = new THREE.Matrix4();
  /* Where each little one's words come from (mouthOf): found once a wearing. */
  const mouths = new WeakMap<Worn, THREE.Object3D | End>();
  const mouthScratch = new THREE.Vector3();
  const mouthMatrix = new THREE.Matrix4();
  const ends = { a: new THREE.Vector3(), b: new THREE.Vector3(), aTop: new THREE.Vector3(), bTop: new THREE.Vector3(), aMiddle: new THREE.Vector3(), bMiddle: new THREE.Vector3() };
  const pieceOf = (id: string) => [...worn.values()].find(piece => piece.id === id)!;
  const untie = (tie: Tie) => {
    tie.a.life?.out(false);
    if (!tie.bond) return;
    const root = tie.bond.root;
    tie.bond.stop();
    root.parent?.remove(root);
    // Like a piece: nothing is disposed under a compile (remove(), below).
    const pending = parts.settling?.(root);
    if (pending) void pending.then(() => disposeObject(root), () => disposeObject(root));
    else disposeObject(root);
  };
  const tieFriends = () => {
    if (!parts.onFriends) return;
    const ids = [...worn.values()].map(piece => piece.id);
    const now = friendsAmong(ids);
    ties = ties.filter(tie => {
      const still = now.includes(tie.friendship) && worn.get(shopItem(tie.a.id)!.slot) === tie.a && worn.get(shopItem(tie.b.id)!.slot) === tie.b;
      if (!still) untie(tie);
      return still;
    });
    for (const friendship of now) {
      if (ties.some(tie => tie.friendship === friendship)) continue;
      ties.push({ friendship, a: pieceOf(friendship.a), b: pieceOf(friendship.b), bond: null, live: false, next: 0 });
    }
  };
  /* Being cut by the shop's scan, or waiting for it: not yet really on. */
  const beingScanned = (piece: Worn) => Math.abs(piece.life?.probe?.clippingPlanes?.[0]?.constant ?? 1e5) < 1e3 || (piece.life?.probe?.clippingPlanes?.[0]?.constant ?? 0) < -1e3;
  const syncFriends = (dt: number, reducedMotion: boolean) => {
    if (!ties.length) return;
    let playing = ties.find(tie => tie.bond?.playing) ?? null;
    const fit = (tie: Tie) => !reducedMotion && tie.live && [tie.a, tie.b].every(piece => piece.objects[0]?.visible && !beingScanned(piece));
    if (playing && !fit(playing)) { playing.bond!.stop(); playing.a.life?.out(false); playing = null; }
    if (!playing) {
      for (const tie of ties) {
        if (!fit(tie)) { tie.next = Math.max(tie.next, motionTime + 1.6); continue; }
        if (motionTime < tie.next || playing) continue;
        playing = tie;
        tie.bond!.begin(motionTime);
        if ((tie.friendship.does === "visit" || tie.friendship.does === "orbit") && tie.friendship.itself) tie.a.life?.out(true);
        tie.a.life?.rouse(0.3);
        parts.onFriends?.(tie.friendship.id);
      }
    }
    if (!playing) return;
    herInverse.copy(model.matrixWorld).invert();
    playing.a.end!.read(herInverse, ends.a, ends.aTop, ends.aMiddle);
    playing.b.end!.read(herInverse, ends.b, ends.bTop, ends.bMiddle);
    if (!playing.bond!.update(motionTime, dt, night, ends)) {
      playing.a.life?.out(false);
      // Others first; then these two again, in their own time.
      playing.next = motionTime + 15 + Math.random() * 11;
      for (const tie of ties) if (tie !== playing) tie.next = Math.max(tie.next, motionTime + 2.5);
    }
  };
  const herEye = new THREE.Vector3();
  const touchRay = new THREE.Ray();
  let touchHeld = false;
  let motionTime = 0;
  let night = 0;

  /* ---------------------------------------------------------------- the crowd
     Grown forms worn somewhere of their own each find a place (crowd.ts),
     and get on with each other there (Chi, 2026-12-13): they look at whoever
     talks or is touched, talk one at a time, edge apart when they come too
     close and drift back, now and then touch noses or nod off together, hop
     when she is tapped, and one carried on another keeps its balance. */
  const CROWD_SLOTS = ["head", "neck", "pin", "mouth", "charm", "earrings", "brow", "necklace"] as const;
  let seats: Seat[] = [];
  /** Those walking home (`remove`), each gone once it is there. */
  const goingHome: Array<{ seat: Seat; until: number; go: () => void }> = [];
  /**
   * A little one worn on her rather than standing beside her (its first
   * form: a pin, a charm, an earring) has no walk to take: brought over it
   * hops on, springing up from nothing where it is worn, and sent home it
   * hops off, up and away to nothing (Chi, 2026-12-20: 換的時候看牠走過來／回家).
   */
  const hopping: Array<{ objects: readonly THREE.Object3D[]; scales: THREE.Vector3[]; heights: number[]; since: number; way: "on" | "off"; go?: () => void }> = [];
  const HOP_ON = 0.55, HOP_OFF = 0.42;
  const hop = (objects: readonly THREE.Object3D[], way: "on" | "off", go?: () => void) => {
    hopping.push({ objects, scales: objects.map(object => object.scale.clone()), heights: objects.map(object => object.position.y), since: motionTime, way, go });
    if (way === "on") for (const object of objects) object.scale.setScalar(1e-3);
  };
  const stepHops = (still: boolean) => {
    for (let i = hopping.length - 1; i >= 0; i -= 1) {
      const one = hopping[i];
      const k = still ? 1 : Math.min(1, (motionTime - one.since) / (one.way === "on" ? HOP_ON : HOP_OFF));
      // On: a spring past its size and back. Off: a little jump, shrinking as it goes.
      const size = one.way === "on" ? 1 - Math.cos(k * 10.7) * Math.exp(-k * 5) : (1 - k) ** 1.6;
      const lift = one.way === "off" ? Math.sin(Math.min(1, k * 1.4) * Math.PI) * 0.35 : 0;
      one.objects.forEach((object, j) => {
        object.scale.copy(one.scales[j]).multiplyScalar(Math.max(1e-3, size));
        object.position.y = one.heights[j] + lift;
      });
      if (k < 1) continue;
      hopping.splice(i, 1);
      one.objects.forEach((object, j) => { object.scale.copy(one.scales[j]); object.position.y = one.heights[j]; });
      one.go?.();
    }
  };
  let focus: { piece: Worn; until: number } | null = null;
  let speaking: { piece: Worn; until: number } | null = null;
  /** Until when, on her clock, something was last set going that is worth every frame. */
  let livelyUntil = 0;
  let attending = false;
  const lively = (seconds: number) => { livelyUntil = Math.max(livelyUntil, motionTime + seconds); };
  const hops: Array<{ seat: Seat; at: number; height: number }> = [];
  /* Looked after (souls/moves.ts): what each has until it is helped, and moves asked for a moment from now. */
  let moods: Readonly<Record<string, Mood>> = {};
  const asked: Array<{ id: string; move: PetMove; at: number }> = [];
  let nextNuzzle = 14 + Math.random() * 10;
  let nextNap = 70 + Math.random() * 50;
  const crowdScratch = { a: new THREE.Vector3(), b: new THREE.Vector3(), d: new THREE.Vector3(), her: new THREE.Matrix4() };

  const seatFor = (id: string, built: THREE.Object3D): Seat | null => {
    const front = built.getObjectByName("front");
    const place = front?.userData.place as Place | undefined;
    return front && place ? new Seat(id, front, place) : null;
  };

  /** How she is seen as she rests, for those beside her (setStage). */
  let stage: Stage | undefined;
  const arrangeCrowd = () => {
    const placed = CROWD_SLOTS.map(slot => worn.get(slot)).filter((piece): piece is Worn => !!piece?.seat);
    // What she wears on the top of her ring in its own slot is in the way there.
    const taken: Taken[] = [];
    const head = worn.get("head"), brow = worn.get("brow");
    if (head && !head.seat) taken.push({ degrees: 100, half: 15 });
    if (brow && !brow.seat) taken.push({ degrees: 68, half: 10 });
    const byId = new Map(placed.map(piece => [piece.id, piece.seat!]));
    for (const spot of arrange(placed.map(piece => ({ key: piece.id, place: piece.seat!.place })), taken, stage)) {
      byId.get(spot.key)?.want(spot, spot.host ? byId.get(spot.host) ?? null : null);
    }
    // Hosts before their riders, each frame.
    const depth = (seat: Seat): number => (seat.host ? 1 + depth(seat.host) : 0);
    seats = [...byId.values()].sort((a, b) => depth(a) - depth(b));
  };

  /** How far round a form keeps the others off, in her frame. */
  const reach = (seat: Seat) => {
    const { min, max } = seat.place;
    return Math.max(max[0] - min[0], max[1] - min[1]) * 0.42 * seat.now.scale;
  };

  const stepCrowd = (dt: number, still: boolean) => {
    for (let i = goingHome.length - 1; i >= 0; i -= 1) {
      const one = goingHome[i];
      one.seat.step(dt, still);
      if (one.seat.walking && motionTime < one.until) continue;
      goingHome.splice(i, 1);
      one.go();
    }
    if (!seats.length) return;
    const shown = seats.filter(seat => seat.group.parent);
    if (!still && dt > 0) {
      // A hop when she is tapped.
      for (let i = hops.length - 1; i >= 0; i -= 1) {
        if (motionTime < hops[i].at) continue;
        if (!hops[i].seat.host) hops[i].seat.velocity.y += hops[i].height;
        hops.splice(i, 1);
      }
      const { a, b, d, her } = crowdScratch;
      her.copy(model.matrixWorld).invert();
      const pieces = [...worn.values()];
      const seated = pieces.filter(piece => piece.seat && piece.life && piece.seat.kind !== "behind" && !piece.seat.host);
      // Too close: they edge apart, and the offset's spring brings them back as it eases.
      for (let i = 0; i < seated.length; i += 1) {
        const one = seated[i];
        a.copy(one.life!.centre).applyMatrix4(her);
        for (const other of pieces) {
          if (other === one || !other.life || other.seat?.kind === "behind" || other.seat?.host === one.seat || one.seat!.host === other.seat) continue;
          b.copy(other.life.centre).applyMatrix4(her);
          const room = reach(one.seat!) + (other.seat ? reach(other.seat) : 0.3);
          d.subVectors(a, b);
          d.z *= 0.5;
          const apart = d.length();
          if (apart >= room || apart < 1e-4) continue;
          d.multiplyScalar(((room - apart) / apart) * 38 * dt);
          one.seat!.velocity.add(d);
        }
      }
      const awake = seated.filter(piece => piece.objects[0]?.visible);
      // Now and then two neighbours touch noses.
      if (motionTime > nextNuzzle) {
        nextNuzzle = motionTime + 20 + Math.random() * 14;
        let best: [Worn, Worn] | null = null, nearest = 3.4;
        for (let i = 0; i < awake.length; i += 1) for (let j = i + 1; j < awake.length; j += 1) {
          const gap = awake[i].life!.centre.distanceTo(awake[j].life!.centre) / Math.max(1e-3, model.getWorldScale(d).x);
          if (gap < nearest) { nearest = gap; best = [awake[i], awake[j]]; }
        }
        if (best) {
          const [x, y] = best;
          a.copy(x.life!.centre).applyMatrix4(her);
          b.copy(y.life!.centre).applyMatrix4(her);
          d.subVectors(b, a).setZ(0).normalize().multiplyScalar(Math.min(0.22, nearest * 0.18) * 9);
          x.seat!.velocity.add(d);
          y.seat!.velocity.sub(d);
          x.rouseAt = y.rouseAt = motionTime + 0.22;
          focus = null;
        }
      }
      // And now and then they nod off together.
      if (motionTime > nextNap) {
        nextNap = motionTime + 90 + Math.random() * 60;
        const lives = pieces.filter(piece => piece.life);
        if (lives.length >= 2 && !(speaking && motionTime < speaking.until)) {
          const seconds = 6 + Math.random() * 3;
          for (const piece of lives) piece.life!.hush(seconds);
        }
      }
    }
    // One of them performs: the others are out of its way for as long as that takes.
    let performing: Worn | null = null;
    for (const piece of worn.values()) if (piece.life?.sight) performing = piece;
    const on = performing?.life?.sight?.standing.on ?? 0;
    for (const seat of shown) { seat.away = performing && performing.seat !== seat ? Math.min(1, on * 1.25) : 0; seat.step(dt, still); }
  };
  /* Those ready to evolve (ripe.ts), by what they are: trembling where they
     are, their element's light at their feet. */
  const ripe = new Map<string, { light: Gathering; piece: Worn | null; half: number; tall: number; middle: End | null }>();
  const ripeScratch = { front: new THREE.Vector3(), top: new THREE.Vector3(), at: new THREE.Vector3() };
  const zAxis = new THREE.Vector3(0, 0, 1);
  const shaken: Array<{ object: THREE.Object3D; position: THREE.Vector3; quaternion: THREE.Quaternion }> = [];
  /** Each back where its own life left it, before that moves it again. */
  const settleRipe = () => {
    for (const { object, position, quaternion } of shaken) { object.position.copy(position); object.quaternion.copy(quaternion); }
    shaken.length = 0;
  };
  const stepRipe = (still: boolean) => {
    if (!ripe.size) return;
    herInverse.copy(model.matrixWorld).invert();
    let i = 0;
    for (const [id, one] of ripe) {
      const piece = [...worn.values()].find(worn => worn.id === id) ?? null;
      const { light } = one;
      light.group.visible = !!piece && shownNow && !!piece.objects[0]?.visible;
      if (!piece || !light.group.visible) continue;
      const t = motionTime + i * 0.8, k = still ? 0 : tremor(t);
      i += 1;
      const { at, front, top } = ripeScratch;
      const { seat } = piece;
      if (seat) {
        // Where it stands or lies, and how big it is there, is the crowd's to say (crowd.ts).
        const { min, max } = seat.place, { scale, turnZ } = seat.now;
        one.half = ((max[0] - min[0]) / 2) * scale;
        one.tall = (max[1] - min[1]) * scale;
        at.set(((min[0] + max[0]) / 2) * scale, Math.max(0, min[1]) * scale, 0).applyAxisAngle(zAxis, turnZ).add(seat.now.at).add(seat.offset);
        light.place(at, one.half, one.tall, turnZ);
      } else {
        if (one.piece !== piece) {
          one.middle = new End(piece.objects, herInverse);
          one.half = one.middle.half;
          one.tall = one.half * 2;
        }
        one.middle!.read(herInverse, front, top, at);
        at.y -= one.half * 0.96;
        light.place(at, one.half, one.tall, 0);
      }
      one.piece = piece;
      light.update(t, k, night, still);
      if (k <= 0) continue;
      for (const object of seat ? [seat.group] : piece.objects) {
        shaken.push({ object, position: object.position.clone(), quaternion: object.quaternion.clone() });
        shake(object, t, k, one.half);
      }
    }
  };
  /* A living skin (livingSkins.ts) brings its own body: it stands beside the
     shell, in the shell's own group (YU, which moves on its own in the
     opening film), and the shell's material is hidden while it shows. While
     its shaders compile the scene keeps it hidden, and the shell shows. */
  let living: { skin: LivingSkin; since: number } | null = null;
  const shellMesh = (() => {
    let found: THREE.Mesh | null = null;
    model.traverse(child => {
      if (!found && child instanceof THREE.Mesh && child.material === shellMaterial) found = child;
    });
    return found as THREE.Mesh | null;
  })();
  /* Skins on their way off under the shop's scan, still moving until they go. */
  const going = new Set<{ skin: LivingSkin; since: number }>();
  const takeOffLiving = () => {
    if (!living) return;
    const leavingSkin = living;
    const object = leavingSkin.skin.object;
    const go = () => {
      going.delete(leavingSkin);
      object.parent?.remove(object);
      const skin = leavingSkin.skin;
      const pending = parts.settling?.(object);
      if (pending) void pending.then(() => skin.dispose(), () => skin.dispose());
      else skin.dispose();
    };
    const leave = parts.leaving?.(object);
    if (leave) {
      going.add(leavingSkin);
      void leave.then(go, go);
    } else go();
    living = null;
    shellMaterial.visible = true;
  };
  let finish: string | undefined;
  let headHidden = false;
  let dilation = 1;
  let restingPupil = 1;
  /* A worn pupil keeps its own scale; dilation multiplies it, across only. */
  const dilate = () => {
    pupil.scale.setScalar(restingPupil * dilation * company.eye.pupil);
    for (const object of worn.get("pupil")?.objects ?? []) {
      const base = (object.userData.restingScale as THREE.Vector3 | undefined) ?? object.scale.clone();
      object.userData.restingScale = base;
      object.scale.set(base.x * dilation, base.y * dilation, base.z);
    }
  };

  /** Takes it out of the scene, and lets go of all it is made of: not while a compile may still be asking after its materials (AGENTS.md, "Disposal while compiling"). */
  const letGo = (object: THREE.Object3D) => {
    object.removeFromParent();
    const pending = parts.settling?.(object);
    if (pending) void pending.then(() => disposeObject(object), () => disposeObject(object));
    else disposeObject(object);
  };

  function remove(slot: ShopSlot, walking = true) {
    const current = worn.get(slot);
    if (!current) return;
    const seatGroup = current.seat?.group;
    const goes: Array<() => void> = [];
    for (const object of current.objects) {
      const go = () => {
        letGo(object);
        // Its seat goes with it, once it has gone (after the scan, if one is passing).
        if (seatGroup && !seatGroup.children.length) seatGroup.removeFromParent();
      };
      goes.push(go);
    }
    // Sent home by the paw key: it walks back there first, or hops off, then goes (walks.ts).
    const sent = walking && isLittleOne(current.id) && takeWalk(current.id, "out");
    // One still hopping on comes off from where it got to.
    for (let i = hopping.length - 1; i >= 0; i -= 1) if (hopping[i].objects === current.objects) hopping.splice(i, 1);
    if (sent && current.seat && seatGroup?.parent) {
      current.seat.walkOut();
      goingHome.push({ seat: current.seat, until: motionTime + 4, go: () => { for (const go of goes) go(); } });
    } else if (sent && current.objects.some(object => object.parent)) {
      hop(current.objects, "off", () => { for (const go of goes) go(); });
    } else {
      for (let i = 0; i < goes.length; i += 1) {
        const leave = parts.leaving?.(current.objects[i]);
        if (leave) void leave.then(goes[i], goes[i]);
        else goes[i]();
      }
    }
    worn.delete(slot);
    if (slot === "pupil") pupil.visible = true;
  }

  /** Lets the page have a frame, or as many as it takes for something being worked out elsewhere (realism/elsewhere.ts), with these out of sight. */
  function* pause(objects: readonly THREE.Object3D[], until?: Promise<void>): Generator<Step, void> {
    for (const object of objects) object.visible = false;
    yield until ?? [];
    for (const object of objects) object.visible = true;
  }

  /** Goes through a making to its end, with a pause at each of its stops (`often`), or only at those where it has to wait. */
  function* resting(making: Making<void>, objects: readonly THREE.Object3D[], often = true): Generator<Step, void> {
    for (let step = making.next(); !step.done; step = making.next()) if (often || step.value) yield* pause(objects, step.value ?? undefined);
  }

  const discard = ({ objects, seat }: Pick<Worn, "objects" | "seat">) => {
    for (const object of objects) letGo(object);
    seat?.group.removeFromParent();
  };

  /** Makes a piece: on her and out of sight, whole, drawn together, lit and alive, and not worn yet. Left off part way, nothing of it is left. */
  function* make(slot: ShopSlot, id: string, grown: number): Generator<Step, Worn | null> {
    const built = buildForSlot(slot, id, grown);
    if (!built) return null;
    const objects: THREE.Object3D[] = [];
    // A grown form worn somewhere of its own sits in a seat among the others (crowd.ts).
    const seat = built.model ? seatFor(id, built.model) : null;
    if (built.model) {
      if (seat) { seat.group.add(built.model); model.add(seat.group); }
      else model.add(built.model);
      objects.push(built.model);
    }
    if (built.eye) { eyewear.add(built.eye); objects.push(built.eye); }
    if (built.look) { lookGroup.add(built.look); objects.push(built.look); }
    for (const object of objects) object.userData.shopSlot = slot;
    /* A little one is the most of what takes time: built, made real and
       brought to life in turns, the page's frames in between. Out of sight
       until it is whole, and gone again if she is dressed otherwise
       meanwhile. */
    const little = isLittleOne(id);
    let whole = false;
    let end: End | null = null;
    let life: PieceLife | null = null;
    try {
      if (little) yield* pause(objects);
      /* A form not made yet is its first, grown as it was before there were
         five (33 and 99 words, now its third and fourth). */
      if (!built.formed) growUp(objects, grown >= 3 ? 2 : grown === 2 ? 1 : 0);
      // Whole now: its fur and skin made real, before the scan's planes are given out (realism/).
      yield* resting(realising(objects, id), objects, little);
      if (little) yield* pause(objects);
      gather(objects);
      // What is knitted, woven or felted, drawn together first (realism/yarn.ts).
      yield* resting(spinning(objects), objects);
      if (parts.onFriends && hasFriend(id)) {
        model.updateWorldMatrix(true, false);
        end = new End(objects, herInverse.copy(model.matrixWorld).invert());
      }
      life = bringPieceToLife(id, objects, parts.soulsAfter);
      // The small animals its soul brought are given their coats before they move (realism/, `coating`).
      yield* resting(coating(life?.brought ?? []), objects);
      if (little) yield* pause(objects);
      // Alive as it is built (companions.ts), its soul already has its parts: drawn as a dozen meshes, not two hundred.
      if (objects.some(isAlive)) drawTogether(objects);
      // Whole, and drawn by the meshes it will be drawn by: lit as itself (realism/light.ts).
      const lit = lightPet(objects);
      // One with a place of its own beside or behind her has its shade on her floor there (realism/floorShade.ts).
      if (lit && seat) objects[0].add(floorShade(lit, () => seat.stands(model)));
      whole = true;
    } finally {
      if (!whole) discard({ objects, seat });
    }
    return { id, objects, motion: hasSoul(id) ? [] : collectCollection03Motion(objects), life, scanSide: 0, near: false, rouseAt: 0, end, grown, seat };
  }

  /** What was made is hers from now on. */
  const wear = (slot: ShopSlot, piece: Worn) => {
    if (slot === "pupil") pupil.visible = false;
    worn.set(slot, piece);
    piece.life?.feel(moods[piece.id] ?? null);
    // In its own place before it is seen, the others making room for it.
    if (piece.seat) arrangeCrowd();
    // Brought over from home by the paw key: it walks in from there, or hops on where it is worn (walks.ts).
    if (takeWalk(piece.id, "in")) {
      if (piece.seat) piece.seat.walkIn();
      else hop(piece.objects, "on");
    }
  };

  function* dress(next: YumiOutfit, behind = false): Generator<Step, void> {
    const outfit = cleanOutfit(next);

    function* shellLook(): Generator<Step, void> {
      if (outfit.material === finish) return;
      // Before any of it: left off here, the next one finds the old finish and starts over.
      if (!behind) yield [];
      finish = outfit.material && isShellMaterial(outfit.material) ? outfit.material : undefined;
      let handedOver = false;
      parts.shellChanging?.(shellMesh, living ? null : () => {
        handedOver = true;
        return shellMaterial.clone();
      });
      applyShellFinish(shellMaterial, finish, handedOver);
      takeOffLiving();
      const skin = finish && isLivingSkin(finish) ? buildLivingSkin(finish) : null;
      if (skin) {
        skin.object.userData.shopSlot = "material";
        (shellMesh?.parent ?? model).add(skin.object);
        living = { skin, since: motionTime };
        yield [skin.object];
      }
    }
    if (!behind) yield* shellLook();

    /* Her own pieces first, then her little ones (Chi, 2026-12-17: 好一隻就
       先出現一隻): what she wears is on her before the first of them is
       begun, and the scene may wait for their skins there (LITTLE_ONES_NEXT). */
    const slots = (["pupil", "iris", "eyewear", "head", "neck", "pin", "mouth", "charm", "earrings", "brow", "necklace"] as const)
      .map((slot, index) => ({ slot, later: outfit[slot] && isLittleOne(outfit[slot]!) ? 1 : 0, index }))
      .sort((a, b) => a.later - b.later || a.index - b.index)
      .map(one => one.slot);
    let toldLittle = false;
    /* Behind what she has on (2026-12-28), for the shop's ring, which needs
       what goes and what comes in one piece of work: all of it is made first,
       out of sight and with the page's frames in between, and only then
       changed for what she wore. Made and changed in one, it held the shop
       for a tenth of a second to four, and longer the finer they were. */
    const ready: Array<{ slot: ShopSlot; piece: Worn | null }> = [];
    let changing = !behind;
    try {
      for (const slot of slots) {
        const id = outfit[slot];
        const grown = (id && soulWorld().grown[id]) || 0;
        const now = worn.get(slot);
        if (now?.id === id && (now?.grown ?? 0) === grown) continue;
        if (!behind) remove(slot);
        let piece: Worn | null = null;
        if (id && shopItem(id)) {
          if (!toldLittle && isLittleOne(id)) { toldLittle = true; yield LITTLE_ONES_NEXT; }
          yield [];
          piece = yield* make(slot, id, grown);
        }
        if (behind) {
          for (const object of piece?.objects ?? []) object.visible = false;
          ready.push({ slot, piece });
        } else if (piece) {
          wear(slot, piece);
          yield piece.objects;
        }
      }
      if (behind) {
        yield ALL_AT_ONCE;
        changing = true;
        yield* shellLook();
        for (const { slot, piece } of ready) {
          remove(slot);
          if (!piece) continue;
          for (const object of piece.objects) object.visible = true;
          wear(slot, piece);
          yield piece.objects;
        }
      }
    } finally {
      if (!changing) for (const { piece } of ready) if (piece) discard(piece);
    }

    arrangeCrowd();

    /* A coloured iris needs room to be seen: her own round pupil narrows
       while one is on, the way a pupil does in light. */
    company.tones = [...worn].filter(([slot, piece]) => slot !== "pupil" && piece.id !== "pal-chameleon")
      .map(([, piece]) => new THREE.Color(shopItem(piece.id)!.tone));
    if (outfit.material) company.tones.push(new THREE.Color(shopItem(outfit.material)?.tone ?? "#ffffff"));
    restingPupil = worn.has("iris") && !worn.has("pupil") ? 0.72 : 1;
    dilate();
    tieFriends();
  }

  return {
    dress,
    apply(next) {
      const added: THREE.Object3D[] = [];
      for (const step of dress(next)) if (!(step instanceof Promise)) added.push(...step);
      return added;
    },

    hasShellFinish() {
      return finish !== undefined;
    },

    performing() {
      if (motionTime < livelyUntil || attending || touchHeld || hops.length > 0 || going.size > 0) return true;
      // Mid-swap (the paw key's fan): walking over or home, hopping on or off, still springing into its place.
      if (goingHome.length > 0 || hopping.length > 0) return true;
      for (const seat of seats) if (seat.walking || seat.velocity.lengthSq() > 1e-4) return true;
      for (const piece of worn.values()) if (piece.rouseAt > 0 || piece.life?.moving || piece.life?.stroked) return true;
      for (const tie of ties) if (tie.bond?.playing) return true;
      return false;
    },

    sync(dt = 0, reducedMotion = false, shellPx?: number) {
      motionTime += Math.max(0, Math.min(dt, 1 / 30));
      settleRipe();
      for (let i = asked.length - 1; i >= 0; i -= 1) {
        if (motionTime < asked[i].at) continue;
        const [{ id, move }] = asked.splice(i, 1);
        for (const piece of worn.values()) if (piece.id === id) piece.life?.perform(move);
      }
      const openBefore = company.eye.pupil;
      company.eye.pupil = 1;
      for (const piece of worn.values()) {
        updateCollection03Motion(piece.motion, motionTime, reducedMotion);
        const alive = piece.life;
        if (!alive) continue;
        // Whoever is talking or being touched is looked at by the others (Chi, 2026-12-13: 互相看).
        const ownLook = company.look;
        if (!ownLook && focus && focus.piece !== piece && motionTime < focus.until && focus.piece.life) company.look = focus.piece.life.centre;
        alive.update(motionTime, Math.max(0, Math.min(dt, 1 / 30)), reducedMotion, night, company);
        company.look = ownLook;
        if (piece.rouseAt && motionTime >= piece.rouseAt) {
          piece.rouseAt = 0;
          alive.rouse(0.4);
        }
        /* The shop's scan ring cuts a piece going on with one plane; the
           moment its middle comes onto the shown side, the ring is passing. */
        const plane = alive.probe?.clippingPlanes?.[0];
        // Waiting for the ring (cut away entirely) counts as not yet passed; parked, as no scan.
        const side = !plane ? 0 : plane.constant < -1e3 ? -1 : plane.constant > 1e3 ? 0 : Math.sign(plane.distanceToPoint(alive.centre));
        if (side > 0 && piece.scanSide < 0) alive.nudge(1);
        piece.scanSide = side;
        if (touchHeld) {
          const near = touchRay.distanceSqToPoint(alive.centre) < 0.5 * 0.5;
          if (near && !piece.near) {
            alive.nudge(0.8);
            focus = { piece, until: motionTime + 1.6 };
            lively(2.5);
            for (const tie of ties) if (tie.a === piece || tie.b === piece) tie.next = Math.min(tie.next, motionTime + 0.9);
            parts.onPieceTouch?.(alive.voice);
            // The others hear of it, the nearest first.
            for (const other of worn.values()) {
              if (other !== piece && other.life) other.rouseAt = motionTime + 0.18 + alive.centre.distanceTo(other.life.centre) * 0.22;
            }
          }
          piece.near = near;
        } else piece.near = false;
      }
      if (beside?.life) {
        beside.life.update(motionTime, Math.max(0, Math.min(dt, 1 / 30)), reducedMotion, night, company);
        if (beside.rouseAt && motionTime >= beside.rouseAt) { beside.rouseAt = 0; beside.life.rouse(0.4); }
      }
      stepCrowd(Math.max(0, Math.min(dt, 1 / 30)), reducedMotion);
      stepHops(reducedMotion);
      stepRipe(reducedMotion);
      syncFriends(Math.max(0, Math.min(dt, 1 / 30)), reducedMotion);
      if (Math.abs(company.eye.pupil - openBefore) > 1e-4) dilate();
      for (const leaving of going) leaving.skin.update(2.4 + motionTime - leaving.since, 1, shellPx);
      if (living) {
        /* Still under reduced motion, at a moment where every part shows. */
        living.skin.update(reducedMotion ? 2.4 : 2.4 + motionTime - living.since, shellMaterial.opacity, shellPx);
        shellMaterial.visible = !living.skin.object.visible;
      }
      eyewear.quaternion.copy(lookGroup.quaternion);
      eyewear.scale.copy(lookGroup.scale);
    },

    setVisible(visible) {
      /* The skin is her body, not something she wears: it shows whenever she does. */
      if (living) living.skin.object.visible = true;
      eyewear.visible = visible;
      shownNow = visible;
      for (const [slot, { id, objects }] of worn) {
        // The egg she wears has climbed down beside her: one egg, not two.
        const shown = visible && !(slot === "head" && headHidden) && id !== beside?.id;
        for (const o of objects) o.visible = shown;
      }
    },

    setBeside(id, holder) {
      if ((beside?.id ?? null) === id) return [];
      if (beside) {
        for (const object of beside.objects) {
          object.parent?.remove(object);
          const pending = parts.settling?.(object);
          if (pending) void pending.then(() => disposeObject(object), () => disposeObject(object));
          else disposeObject(object);
        }
        beside = null;
      }
      const built = id && shopItem(id) ? buildThumbnailObject(id) : null;
      if (built) {
        built.userData.shopSlot = shopItem(id!)!.slot;
        /* Standing, not hanging: the ring and cage that hang it from her go. */
        const hangs: THREE.Object3D[] = [];
        built.traverse(object => { if (object.userData.hangsOnly) hangs.push(object); });
        for (const object of hangs) { object.parent?.remove(object); disposeObject(object); }
        /* Its own size, measured before its life adds a halo and motes
           round it: what the scene stands on the floor (setBeside). */
        realise(built, id!);
        built.updateMatrixWorld(true);
        built.userData.besideBox = new THREE.Box3().setFromObject(built);
        built.userData.standing = true;
        holder.add(built);
        beside = { id: id!, objects: [built], motion: [], life: bringPieceToLife(id!, [built]), scanSide: 0, near: false, rouseAt: 0, end: null, grown: 0 };
        lightPet(built);
      }
      this.setVisible(shownNow);
      return built ? [built] : [];
    },

    pressBeside(strength = 1) {
      if (!beside?.life) return;
      beside.life.nudge(strength);
      beside.life.rouse(strength);
      parts.onPieceTouch?.(beside.life.voice);
      // What she wears hears of it, as it would of one of its own.
      for (const other of worn.values()) if (other.life) other.rouseAt = motionTime + 0.3;
    },

    lendPupil() {
      const on = worn.get("pupil");
      pupil.visible = !on || !on.objects.some(object => object.visible);
    },

    setHeadHidden(hidden) {
      headHidden = hidden;
    },

    setDilation(scale) {
      if (Math.abs(scale - dilation) < 0.0005) return;
      dilation = scale;
      dilate();
    },

    pieceAt(raycaster) {
      let nearest = Infinity, id: string | null = null;
      const body: THREE.Object3D[] = [];
      for (const [slot, piece] of worn) {
        // Her eye is hers: pulled and tapped for the ring, whatever it wears.
        if (slot === "pupil" || slot === "iris" || slot === "eyewear") continue;
        body.length = 0;
        solids(piece.objects, body);
        const hits = raycaster.intersectObjects(body, false);
        // Parts drawn together are on no camera's layer, and a finger still lands on them.
        for (const object of body) if (drawnTogether(object)) object.raycast(raycaster, hits);
        for (const hit of hits) if (hit.distance < nearest) { nearest = hit.distance; id = piece.id; }
      }
      return id ? { id, distance: nearest } : null;
    },

    closeOn(id) {
      const [slot, piece] = [...worn].find(([, one]) => one.id === id) ?? [];
      if (!piece) return null;
      model.updateMatrixWorld(true);
      const end = new End(piece.objects, herInverse.copy(model.matrixWorld).invert(), slot === "necklace");
      const front = new THREE.Vector3(), top = new THREE.Vector3();
      return {
        half: end.half,
        read(out) {
          herInverse.copy(model.matrixWorld).invert();
          end.read(herInverse, front, top, out);
        },
      };
    },

    outgrown() {
      const { grown } = soulWorld();
      for (const piece of worn.values()) if ((grown[piece.id] ?? 0) !== piece.grown) return true;
      return false;
    },

    wears(id) {
      for (const piece of worn.values()) if (piece.id === id) return true;
      return false;
    },

    speak(id, strength, mouth) {
      const piece = beside?.id === id ? beside : [...worn.values()].find(one => one.id === id);
      if (!piece) return;
      // Its voice stopped: its mouth shuts, and another may speak.
      if (mouth === null) {
        piece.life?.speak(0, null);
        if (speaking?.piece === piece) speaking = null;
        return;
      }
      // One at a time (Chi, 2026-12-13: 輪流說話): another's words wait till this one has finished.
      if (speaking && speaking.piece !== piece && motionTime < speaking.until) return;
      // A syllable held for the voice to end (petMouth.ts, `hold`) keeps it speaking meanwhile.
      const lasts = mouth ? mouth.ms / 1000 + (mouth.hold ? 1.5 : 0.3) : 0.7;
      speaking = { piece, until: motionTime + Math.max(0.7, lasts) };
      focus = { piece, until: motionTime + Math.max(1.2, lasts + 0.5) };
      lively(Math.max(1.5, lasts + 0.8));
      piece.life?.speak(strength, mouth);
    },

    cheer() {
      // Tapped on her: everyone she wears hops, the nearest first (Chi, 2026-12-13: 一起跳一下).
      lively(2.5);
      let i = 0;
      for (const piece of worn.values()) {
        if (!piece.life) continue;
        const at = motionTime + 0.04 + i * 0.07;
        i += 1;
        if (piece.seat) hops.push({ seat: piece.seat, at, height: piece.seat.kind === "behind" ? 1.1 : 2.4 });
        else piece.rouseAt = at;
        if (!piece.seat) piece.life.nudge(0.7);
      }
    },

    attend(id) {
      attending = id !== null;
      for (const piece of worn.values()) piece.life?.attend(piece.id === id);
    },

    greet(id) {
      const piece = beside?.id === id ? beside : [...worn.values()].find(one => one.id === id);
      if (piece?.life) lively(3);
      piece?.life?.greet();
    },

    perform(id, move, after = 0) {
      if (!this.wears(id)) return false;
      asked.push({ id, move, at: motionTime + after });
      lively(after + MOVE_SECONDS[move] + 0.4);
      return true;
    },

    play(id, show) {
      for (const piece of worn.values()) if (piece.id === id) return piece.life?.play(show, model) ?? false;
      return false;
    },

    guide(id, what) {
      for (const piece of worn.values()) if (piece.id === id) piece.life?.guide(what);
    },

    sight(id) {
      for (const piece of worn.values()) if (piece.id === id) return piece.life?.sight ?? null;
      return null;
    },

    setMoods(next) {
      moods = next;
      for (const piece of worn.values()) piece.life?.feel(next[piece.id] ?? null);
    },

    stroke(id, k, u, v) {
      for (const piece of worn.values()) if (piece.id === id) piece.life?.stroke(k, u, v);
    },

    moving(id) {
      for (const piece of worn.values()) if (piece.id === id) return piece.life?.moving ?? false;
      return false;
    },

    setRipe(next) {
      const added: THREE.Object3D[] = [];
      for (const [id, one] of ripe) if (!next.some(other => other.id === id)) { settleRipe(); one.light.dispose(); ripe.delete(id); }
      for (const one of next) {
        if (ripe.has(one.id)) continue;
        const light = new Gathering(one);
        model.add(light.group);
        ripe.set(one.id, { light, piece: null, half: 0.4, tall: 0.8, middle: null });
        added.push(light.group);
      }
      return added;
    },

    drawn(id) {
      const piece = [...worn.values()].find(one => one.id === id);
      return !!piece && piece.objects.some(object => object.visible);
    },

    mouthOf(id, mouth, head) {
      const piece = [...worn.values()].find(one => one.id === id);
      if (!piece) return -1;
      herInverse.copy(model.matrixWorld).invert();
      let speaks = mouths.get(piece);
      if (!speaks) {
        let found: THREE.Object3D | null = null;
        for (const object of piece.objects) object.traverse(child => { if (child.userData.speaksFrom) found ??= child; });
        speaks = found ?? new End(piece.objects, herInverse);
        mouths.set(piece, speaks);
      }
      if (speaks instanceof End) {
        speaks.read(herInverse, mouthScratch, mouth, head);
        return speaks.half;
      }
      mouth.setFromMatrixPosition(speaks.matrixWorld).applyMatrix4(herInverse);
      // A mouth sits on the front of its head: how far it is from the middle is about the head's radius.
      const skull = speaks.parent ?? speaks;
      mouthMatrix.multiplyMatrices(herInverse, skull.matrixWorld);
      head.setFromMatrixPosition(mouthMatrix);
      return speaks.position.length() * mouthMatrix.getMaxScaleOnAxis();
    },

    stir(id, strength) {
      const piece = [...worn.values()].find(one => one.id === id);
      if (!piece?.life) return;
      piece.life.nudge(strength);
      piece.life.rouse(strength);
      lively(2.5);
      parts.onPieceTouch?.(piece.life.voice);
      for (const tie of ties) if (tie.a === piece || tie.b === piece) tie.next = Math.min(tie.next, motionTime + 0.9);
    },

    touch(ray) {
      living?.skin.touch?.(ray);
      touchHeld = !!ray;
      if (ray) touchRay.copy(ray);
    },

    littleOnes() {
      const all = [];
      for (const piece of worn.values()) {
        if (!piece.seat || !piece.objects[0]?.visible) continue;
        const middle = new THREE.Vector3();
        all.push({ middle, half: piece.seat.extent(middle) });
      }
      return all;
    },
    setStage(next) {
      if ((next?.turn ?? 0) === (stage?.turn ?? 0) && (next?.room ?? Infinity) === (stage?.room ?? Infinity)) return;
      stage = next ?? undefined;
      arrangeCrowd();
    },
    setNight(level) {
      night = level;
    },

    wantsLook() {
      return worn.has("pupil") || worn.has("iris");
    },

    setLook(point) {
      company.look = point ? lookPoint.copy(point) : null;
    },

    soulless() {
      const ids: string[] = [];
      for (const piece of worn.values()) if (piece.life?.wantsSoul) ids.push(piece.id);
      if (beside?.life?.wantsSoul) ids.push(beside.id);
      return ids;
    },

    takeSouls(most = Infinity) {
      const taken: Array<{ brought: readonly THREE.Object3D[]; begin(): void }> = [];
      for (const piece of beside ? [...worn.values(), beside] : worn.values()) {
        if (taken.length >= most) break;
        const soul = piece.life?.takeSoul();
        if (soul) taken.push(soul);
      }
      return taken;
    },

    friendless() {
      return ties.some(tie => !tie.bond);
    },

    travellers() {
      return ties.flatMap(({ bond, friendship }) => (bond || !("who" in friendship) || !friendship.who ? [] : [friendship.who]));
    },

    takeFriends(made, most = Infinity) {
      const taken: Array<{ brought: readonly THREE.Object3D[]; begin(): void }> = [];
      for (const tie of ties) {
        if (taken.length >= most) break;
        if (tie.bond) continue;
        const tone = (id: string) => new THREE.Color(shopItem(id)?.tone ?? "#ffffff");
        const bond = new made.Bond(tie.friendship, [tone(tie.a.id), tone(tie.b.id)], {
          arrive: (end, strength) => (end === "a" ? tie.a : tie.b).life?.nudge(strength),
          hush: seconds => { tie.a.life?.hush(seconds); tie.b.life?.hush(seconds); },
        });
        model.add(bond.root);
        tie.bond = bond;
        taken.push({ brought: bond.brought, begin() { tie.live = true; tie.next = Math.max(tie.next, motionTime + 1.8); } });
      }
      return taken;
    },

    dispose() {
      for (const tie of ties) untie(tie);
      ties = [];
      for (const one of goingHome.splice(0)) one.go();
      for (const one of hopping.splice(0)) one.go?.();
      for (const slot of [...worn.keys()]) remove(slot, false);
      if (beside) for (const object of beside.objects) { object.parent?.remove(object); disposeObject(object); }
      beside = null;
      for (const { light } of ripe.values()) light.dispose();
      ripe.clear();
      takeOffLiving();
      eyeGroup.remove(eyewear);
      shellMaterial.map?.dispose();
      shellMaterial.roughnessMap?.dispose();
    },
  };
}

// ------------------------------------------------------------- thumbnails

/**
 * A little one on its own at a stage, as it looks on her but with nothing of
 * hers: no tube, no cuff, no studs, no scarf it is tied on with. For the
 * evolution studio (evolution/), which breaks one form into grains and
 * builds the next. Fresh each call; its fur and skin are real (realism/).
 */
export function buildCreature(id: string, stage: number): THREE.Object3D | null {
  return runOut(makeCreature(id, stage));
}

/** The same a step at a time, for somebody who has frames to draw in between, and can wait (`unhurried`, realism/making.ts). Left off part way, nothing of it is left. */
export function* makeCreature(id: string, stage: number): Making<THREE.Object3D | null> {
  const made = formFor(id, stage);
  let creature: THREE.Object3D | null = made ? made().front : null;
  if (!creature) {
    const item = shopItem(id);
    if (!item) return null;
    if (STATION33_NECK[id]) creature = STATION33_NECK[id]().front;
    else if (item.slot === "brow" && STATION33_BROW[id]) creature = STATION33_BROW[id]();
    else if (item.slot === "necklace" && STATION33_NECKLACE[id]) creature = STATION33_NECKLACE[id]();
    else {
      const builder = STATION33_HEAD[id] ?? STATION33_PIN[id] ?? STATION33_MOUTH[id] ?? STATION33_CHARM[id] ?? STATION33_EARRINGS[id];
      creature = builder ? builder() : null;
    }
  }
  if (!creature) return null;
  // As built (formShadow.ts): a ring form lies along +X, seen from the side; the others stand.
  creature.position.set(0, 0, 0);
  if (made) creature.rotation.set(0, 0, 0);
  standAlone(creature);
  return yield* madeReal(group(creature), id);
}

/** Its fur, its cloth and its light, once it is whole. */
function* madeReal(object: THREE.Object3D, id: string): Making<THREE.Object3D> {
  let whole = false;
  try {
    yield;
    yield* making(object, id);
    yield;
    lightPet(object);
    whole = true;
  } finally {
    if (!whole) disposeObject(object);
  }
  return object;
}

/**
 * One piece on its own, for the catalogue's cards: a shell material as a
 * small bare C, an eye piece on an eye, everything else as itself. Centred
 * on the origin; the caller frames it.
 */
export function buildThumbnailObject(id: string): THREE.Object3D | null {
  return runOut(makeThumbnailObject(id));
}

/** The same a step at a time, for somebody who has frames to draw in between, and can wait (realism/elsewhere.ts). Left off part way, nothing of it is left. */
export function* makeThumbnailObject(id: string): Making<THREE.Object3D | null> {
  const object = buildThumbnailPiece(id);
  // A little one's picture shows its fur as she wears it (realism/).
  return object && (yield* madeReal(object, id));
}

function buildThumbnailPiece(id: string): THREE.Object3D | null {
  const item = shopItem(id);
  if (!item) return null;

  if (item.slot === "material" && isLivingSkin(id)) return buildLivingSkin(id)!.object;
  if (item.slot === "material") {
    const material = new THREE.MeshPhysicalMaterial();
    applyShellFinish(material, id);
    material.transparent = material.opacity < 1;
    const shell = new THREE.Mesh(
      shapes.torus(SHELL_RADIUS, TUBE_RADIUS, 24, 96, Math.PI * 2 - GAP_HALF * 2),
      material,
    );
    shell.rotation.z = GAP_HALF;
    shell.scale.z = SHELL_DEPTH;
    const g = group(shell);
    for (const angle of [GAP_HALF, -GAP_HALF]) {
      const cap = mesh(shapes.sphere(TUBE_RADIUS, 24, 16), material,
        Math.cos(angle) * SHELL_RADIUS, Math.sin(angle) * SHELL_RADIUS, 0);
      cap.scale.z = SHELL_DEPTH;
      g.add(cap);
    }
    return g;
  }

  if (item.slot === "pupil" || item.slot === "iris" || item.slot === "eyewear") {
    const eye = group(
      mesh(shapes.sphere(EYE_RADIUS, 40, 28), std(0xf2f0e8, 0.03, 0.2)),
      mesh(shapes.torus(0.4, 0.05, 16, 64), std(0x030405, 0.5, 0.26), 0, 0, EYE_RADIUS * 0.7),
    );
    const arm = mesh(shapes.cylinder(ARM_RADIUS, ARM_RADIUS, 0.9, 24), std(0x8d9399, 0.95, 0.23), -0.9, 0, 0);
    arm.rotation.z = Math.PI / 2;
    eye.add(arm);
    // `shopSlot` marks the piece itself, for a card that brings it to life (liveCard.ts).
    const own = (piece: THREE.Object3D) => { piece.userData.shopSlot = item.slot; return piece; };
    if (item.slot === "pupil") eye.add(own(STATION33_PUPILS[id]?.() ?? buildPupil(id)));
    else {
      const round = mesh(shapes.sphere(0.3, 28, 18), std(0x000000, 0.15, 0.07), 0, 0, EYE_RADIUS * 0.74);
      if (item.slot === "iris") {
        round.scale.setScalar(0.72);
        eye.add(own(STATION33_IRISES[id]?.() ?? buildIris(id)));
      } else {
        eye.add(own(EYEWEAR[id]()));
      }
      eye.add(round);
    }
    return eye;
  }

  if (item.slot === "neck") {
    const piece = STATION33_NECK[id]?.() ?? (NECK[id] ? NECK[id]() : buildCulturalScarf(id)!);
    const tube = mesh(shapes.capsule(TUBE_RADIUS, 0.7, 10, 32), std(0x17181b, 0.5, 0.4));
    tube.scale.z = SHELL_DEPTH;
    const band = piece.band;
    band.rotation.x = Math.PI / 2;
    const front = piece.front;
    front.position.z = TUBE_FRONT + 0.07;
    // As on her, for a card that brings it to life (liveCard.ts).
    hangs(front, piece);
    front.name = "front";
    const g = group(tube, band, front);
    g.rotation.z = 0.9;
    if (piece.upright) front.rotation.z = -0.9;
    return g;
  }

  if (item.slot === "brow" && STATION33_BROW[id]) {
    // On a short length of tube, as the scarves are, turned so the piece
    // across its front faces the card: on its own, the cuff is all a
    // reader would see.
    const tube = mesh(shapes.capsule(TUBE_RADIUS, 0.6, 10, 32), std(0x17181b, 0.5, 0.4));
    tube.rotation.x = Math.PI / 2;
    tube.scale.set(1, 1, SHELL_DEPTH);
    const cuff = browCuff(brass());
    // Named so it can be left out where there is no Yumi to go round (lib/starweaver/hatching.ts).
    cuff.name = "hatch-band";
    const g = group(tube, cuff, STATION33_BROW[id]());
    // Front to the card, the tube lying across it like a brow.
    g.rotation.set(Math.PI / 2, Math.PI / 2, 0);
    return group(g);
  }
  if (item.slot === "necklace" && STATION33_NECKLACE[id]) {
    const studs = group(...[-1, 1].map(side => mesh(shapes.sphere(.045, 14, 10), brass(), side * .65, .25, -.05)));
    return group(STATION33_NECKLACE[id](), studs);
  }

  const cultural = buildCulturalPiece(id);
  if (cultural) return cultural;
  const builder = HEAD[id] ?? PIN[id] ?? MOUTH[id] ?? CHARM[id]
    ?? STATION33_HEAD[id] ?? STATION33_PIN[id] ?? STATION33_MOUTH[id] ?? STATION33_CHARM[id] ?? STATION33_EARRINGS[id];
  return builder ? builder() : null;
}

export { disposeObject };
