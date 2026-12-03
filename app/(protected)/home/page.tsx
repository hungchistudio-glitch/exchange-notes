"use client";

import CommandDeck from "@/components/cosmic/CommandDeck";
import StandardHome from "@/components/home/StandardHome";
import HomeModePortal from "@/components/home/HomeModePortal";
import HomeHangyumiKey from "@/components/home/HomeHangyumiKey";
import HomeShopKey from "@/components/home/HomeShopKey";
import HomeWordYumiKey from "@/components/home/HomeWordYumiKey";
import { useInterfaceMode } from "@/contexts/InterfaceModeContext";
import { lazy, Suspense, useSyncExternalStore } from "react";

const subscribeNothing = () => () => {};
/* lib/motion/canAnimate.ts hasWebAnimations, inline: Home's first load is at its ceiling. */
const hasWebAnimations = () => typeof document !== "undefined" && typeof document.body?.animate === "function";

/* Home's arrival after the opening: loaded beside Home, not in its static graph. */
const HomeOpening = lazy(() => import("@/components/home/HomeOpening"));

/**
 * The one place the two interface shells diverge.
 *
 * A Client Component rather than a Server one on purpose: the mode lives in a
 * context that app/(protected)/layout.tsx seeds from the request, so this
 * renders the right shell during the server pass too. Reading the cookie again
 * here would work for the common case and be wrong on a device that has not
 * seen the account before, where the profile is the authority.
 *
 * Only the shell changes. Both branches read the same vocabulary, the same
 * notes and the same progress from the same tables.
 */
export default function HomePage() {
  const { isCosmic } = useInterfaceMode();
  /* Its code is fetched only where it could play (not on the server's pass,
     not in a test runner). */
  const animates = useSyncExternalStore(subscribeNothing, hasWebAnimations, () => false);

  return <><HomeHangyumiKey /><HomeShopKey /><HomeModePortal /><HomeWordYumiKey />{animates ? <Suspense fallback={null}><HomeOpening /></Suspense> : null}{isCosmic ? <CommandDeck /> : <StandardHome />}</>;
}
