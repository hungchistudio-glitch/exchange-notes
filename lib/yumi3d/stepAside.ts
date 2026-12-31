/* =========================================================
   How the words round the chosen one make room for it

   One sum, written twice: the cards' vertex shader moves them by it
   (wordSculptureShaders.ts), and the scene asks it where a card is when a
   finger comes down (wordSculpture.ts). Until 2026-12-31 only the first
   did, and a tap on a word that had stepped aside chose the one past it.

   Shallow and wide on purpose, so the next word moves nearly as much as
   this one does. Pushed hard over a short way, as they were, each stood
   over the upper half of the next one's letters.
   ========================================================= */

/** The most a card moves, and how far from the chosen one cards still do: by the size of a card. */
const MOST = 0.12;
const REACH = 1.3;

export const STEP_ASIDE = /* glsl */ `
  vec3 stepAside(vec3 home, vec3 facing, vec3 chosen, float size) {
    vec3 away = home - chosen;
    float far = length(away);
    if (far < 0.0001) return vec3(0.0);
    away /= far;
    return (away - facing * dot(away, facing)) * (1.0 - smoothstep(0.0, ${REACH.toFixed(3)}, far / size)) * ${MOST.toFixed(3)} * size;
  }
`;

type Point = { x: number; y: number; z: number };

/** What is to be added to where a card stands, facing (`nx`, `ny`, `nz`), for the one chosen: along her surface, never off it. */
export function stepAside(x: number, y: number, z: number, nx: number, ny: number, nz: number, chosen: Point, size: number, into: Point): Point {
  into.x = into.y = into.z = 0;
  const dx = x - chosen.x, dy = y - chosen.y, dz = z - chosen.z;
  const far = Math.hypot(dx, dy, dz);
  const part = far / size / REACH;
  if (far < 0.0001 || part >= 1) return into;
  const by = (1 - part * part * (3 - 2 * part)) * MOST * size;
  const off = (dx * nx + dy * ny + dz * nz) / far;
  into.x = (dx / far - nx * off) * by;
  into.y = (dy / far - ny * off) * by;
  into.z = (dz / far - nz * off) * by;
  return into;
}
