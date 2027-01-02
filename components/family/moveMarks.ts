import { Handshake, Moon, Music2, RefreshCw, Rotate3d, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";

import type { Move } from "@/lib/shop/petCare";

/** Each of the bond's seven, as it is drawn on its key and on the strip it is played under. */
export const MOVE_MARK: Readonly<Record<Move, LucideIcon>> = { hand: Handshake, spin: RefreshCw, flip: Rotate3d, doze: Moon, sing: Music2, watch: ShieldCheck, stars: Sparkles };
