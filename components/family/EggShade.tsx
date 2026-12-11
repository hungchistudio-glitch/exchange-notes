import { eggShade } from "@/lib/shop/companionCollection";
import type { EggState } from "@/lib/shop/wallet";

/* The shell alone, cut from the egg's own picture (its pale pixels, without
   the gold wire, the freckles or the nest): make it again if that picture's
   pose ever changes. */
const SHELL = "url(/egg-shell.webp) center / 100% 100% no-repeat";

/**
 * The colour of whoever is inside, come through the shell in the egg's
 * shipped picture (public/shop-thumbs/egg-yumi.webp). Goes inside the box
 * the picture fills, and moves with it. The one Yumi wears is tinted in
 * lib/yumi3d/hatchlings.ts.
 */
export default function EggShade({ egg }: { egg: EggState | null }) {
  if (!egg?.tone) return null;
  return (
    <i
      aria-hidden="true"
      data-egg-tone={egg.tone}
      style={{
        position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: "multiply",
        opacity: 0.86 * eggShade(egg.words / egg.needed),
        background: egg.tone, mask: SHELL, WebkitMask: SHELL,
        transition: "opacity 900ms ease",
      }}
    />
  );
}
