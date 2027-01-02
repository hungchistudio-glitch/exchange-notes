import type { Move } from "@/lib/shop/petCare";
import type { ShowRoom } from "@/lib/yumi3d/scene";

/**
 * Where on the screen it performs, and the most it may fill there (its middle
 * and half its size, px): all of it in view over the strip at the foot, and
 * room where that move needs it, for a song to go to the side, for Yumi in
 * the dome, for a sky over its head.
 */
export function roomFor(move: Move, W: number, H: number): ShowRoom {
  switch (move) {
    case "sing": return { x: W * 0.36, y: H * 0.55, w: W * 0.34, h: H * 0.235 };
    case "watch": return { x: W * 0.35, y: H * 0.5, w: W * 0.3, h: Math.min(H * 0.2, W * 0.36) };
    case "stars": return { x: W * 0.5, y: H * 0.63, w: W * 0.4, h: H * 0.19 };
    case "doze": return { x: W * 0.5, y: H * 0.47, w: W * 0.43, h: H * 0.27 };
    default: return { x: W * 0.47, y: H * 0.45, w: W * 0.42, h: H * 0.29 };
  }
}
