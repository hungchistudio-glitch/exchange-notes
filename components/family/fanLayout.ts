/* =========================================================
   Where each one stands in the paw key's fan (BesideHerFan.tsx)

   Chi, 2026-12-20: 角落扇形展開. Two arcs open out of the paw in the
   screen's bottom left: the inner one, nearest the key, is home, where the
   others rest; the outer one, reaching toward Yumi, is her three seats.
   Both keep between straight up and a little above the key's own row, so
   the line beside the key (what the fan says) is never covered, and both
   are drawn about their middle, so two or three stand together rather than
   at the ends.

   Home can hold five (eight places on her, three beside her): the inner arc
   grows until they stand apart, and the outer one keeps its distance from
   it. Whatever does not fit the screen is drawn closer in (`scale`).

   Pixels from the key's centre, y up. No DOM: a test reads it.
   ========================================================= */

export const FAN = {
  /** The arcs' ends, in degrees from the key's row. */
  from: 86,
  to: 22,
  /** A seat beside her, and a place at home, across. */
  seat: 60,
  home: 46,
  /** Room between two at home, and between two seats. */
  homeGap: 10,
  seatGap: 30,
  /** The inner arc at its smallest, and how far out the outer one stands from it. */
  inner: 116,
  between: 86,
  /** Kept clear at the screen's edges. */
  margin: 12,
} as const;

export type FanPlace = { x: number; y: number };
export type FanLayout = {
  seats: FanPlace[];
  home: FanPlace[];
  /** The arcs' radii as drawn. */
  inner: number;
  outer: number;
  /** 1, or less where the screen is too small for the fan. */
  scale: number;
};

const rad = (deg: number) => (deg * Math.PI) / 180;
const SPAN = rad(FAN.from - FAN.to);
const MIDDLE = rad((FAN.from + FAN.to) / 2);

/** `count` along an arc of `radius`, `across` wide with `gap` between, about its middle. */
function along(count: number, radius: number, across: number, gap: number): FanPlace[] {
  if (count <= 0) return [];
  const step = count > 1 ? Math.min(SPAN / (count - 1), (across + gap * 2.4) / radius) : 0;
  const first = MIDDLE + (step * (count - 1)) / 2;
  return Array.from({ length: count }, (_, i) => {
    const angle = first - step * i;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
}

/**
 * The fan for `home` at home and `seats` seats beside her (three), on a
 * screen with `room` px above and to the right of the key's centre.
 */
export function fanLayout(home: number, seats: number, room: { up: number; right: number } = { up: Infinity, right: Infinity }): FanLayout {
  // Wide enough that those at home stand apart, end to end of the arc.
  const inner = Math.max(FAN.inner, home > 1 ? ((FAN.home + FAN.homeGap) * (home - 1)) / SPAN : 0);
  const outer = inner + FAN.between;
  // Only where they stand comes closer: each keeps its size, so a seat's half and the margin are kept out of the sum.
  const free = Math.min(room.up, room.right) - FAN.seat / 2 - FAN.margin;
  const scale = Math.min(1, Math.max(0.55, free / outer));
  const at = (places: FanPlace[]) => places.map(({ x, y }) => ({ x: Math.round(x * scale), y: Math.round(y * scale) }));
  return {
    seats: at(along(seats, outer, FAN.seat, FAN.seatGap)),
    home: at(along(home, inner, FAN.home, FAN.homeGap)),
    inner: Math.round(inner * scale),
    outer: Math.round(outer * scale),
    scale,
  };
}
